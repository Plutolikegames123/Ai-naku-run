import { ChatMessage, FrameworkId } from '../types/studio';

/**
 * Parses fenced file blocks in format:
 * ```file:src/App.tsx
 * ...
 * ```
 * Also gracefully accepts minor whitespace/formatter variants from local models.
 */
export function parseFileEdits(responseText: string): Record<string, string> {
  const edits: Record<string, string> = {};
  const fenceRegex = /```(?:file:\s*|[^\s`\n]*\s+file=)?([^\n`]+?)\r?\n([\s\S]*?)```/g;

  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(responseText)) !== null) {
    const header = match[1].trim();
    const rawBody = match[2];

    // Check if the opening fence explicitly targeted a file path
    const fullHeaderSlice = responseText.slice(match.index, match.index + 160);
    const hasFilePrefix =
      /^```file:\s*/i.test(fullHeaderSlice) ||
      /^```[^\n]*\s+file=/i.test(fullHeaderSlice) ||
      /^[a-zA-Z0-9_./-]+\.(tsx?|jsx?|css|html|json|md)$/i.test(header);

    if (!hasFilePrefix) continue;

    let cleanPath = header
      .replace(/^file:\s*/i, '')
      .replace(/^['"]|['"]$/g, '')
      .replace(/^\.?\//, '')
      .trim();

    if (!cleanPath || cleanPath.includes(' ')) continue;
    if (rawBody.trim().length === 0) continue;

    edits[cleanPath] = rawBody.replace(/\n$/, '');
  }

  return edits;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return `Ran for ${mins}m ${secs}s`;
  }
  return `Ran for ${secs}s`;
}

/**
 * Sliding context window builder so local 8k/32k models stay fast
 * while retaining full awareness of the virtual file tree and recent turns.
 */
export function buildSlidingMessages(
  messages: ChatMessage[],
  files: Record<string, string>,
  framework: FrameworkId,
  baseSystemInstruction: string
): { systemInstruction: string; promptMessages: { role: 'user' | 'assistant'; content: string }[] } {
  const fileEntries = Object.entries(files);
  let totalChars = 0;
  const serializedFiles: string[] = [];

  for (const [path, content] of fileEntries) {
    if (totalChars + content.length > 36000) {
      serializedFiles.push(`--- ${path} (${content.length} chars, truncated for context budget) ---\n${content.slice(0, 1200)}\n...`);
    } else {
      serializedFiles.push(`\`\`\`file:${path}\n${content}\n\`\`\``);
      totalChars += content.length;
    }
  }

  const systemInstruction = `${baseSystemInstruction}

Target Framework: ${framework}
Current Project Files (${fileEntries.length}):
${serializedFiles.length > 0 ? serializedFiles.join('\n\n') : '(No files yet — create a complete project from scratch.)'}`;

  const cleanHistory = messages.filter((m) => m.role === 'user' || m.role === 'assistant');
  const MAX_RECENT = 14;

  if (cleanHistory.length <= MAX_RECENT) {
    return {
      systemInstruction,
      promptMessages: cleanHistory.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    };
  }

  const older = cleanHistory.slice(0, cleanHistory.length - MAX_RECENT);
  const recent = cleanHistory.slice(cleanHistory.length - MAX_RECENT);

  const summaryLines = older.map((m) => {
    const snippet = m.content.replace(/```[\s\S]*?```/g, '[code blocks]').slice(0, 140).replace(/\s+/g, ' ');
    return `- ${m.role}: ${snippet}`;
  });

  const promptMessages: { role: 'user' | 'assistant'; content: string }[] = [
    {
      role: 'user',
      content: `[Earlier conversation summary (${older.length} messages)]\n${summaryLines.join('\n')}`,
    },
    ...recent.map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    })),
  ];

  return { systemInstruction, promptMessages };
}
