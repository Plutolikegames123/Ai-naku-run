import React, { useState } from 'react';
import { FileCode2, Copy, Check, ChevronDown, ChevronRight } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  onInspectFile?: (filePath: string) => void;
}

interface BlockPart {
  type: 'text' | 'file' | 'code';
  content: string;
  lang?: string;
  filePath?: string;
}

function splitContentBlocks(text: string): BlockPart[] {
  const parts: BlockPart[] = [];
  const regex = /```([^\n`]*)\r?\n([\s\S]*?)(?:```|$)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ type: 'text', content: text.slice(lastIdx, match.index) });
    }
    const header = match[1].trim();
    const body = match[2];

    if (header.toLowerCase().startsWith('file:')) {
      const filePath = header.slice(5).trim().replace(/^\.?\//, '');
      parts.push({ type: 'file', filePath, content: body });
    } else if (/^[a-zA-Z0-9_./-]+\.(tsx?|jsx?|css|html|json|md)$/i.test(header)) {
      parts.push({ type: 'file', filePath: header, content: body });
    } else {
      parts.push({ type: 'code', lang: header || 'text', content: body });
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push({ type: 'text', content: text.slice(lastIdx) });
  }

  return parts;
}

function renderInlineFormatting(line: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      nodes.push(
        <strong key={match.index} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      nodes.push(
        <code
          key={match.index}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-[#282a2c] border border-[#3c4043] text-[#8ab4f8] font-mono text-[12px]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

function FileEditCard({
  filePath,
  code,
  onInspectFile,
}: {
  filePath: string;
  code: string;
  onInspectFile?: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const lineCount = code.split('\n').length;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-2.5 rounded-xl bg-[#1e1f20] border border-[#3c4043] overflow-hidden">
      <div
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-[#282a2c]/70 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-4 h-4 text-[#8ab4f8] shrink-0" />
          <span className="font-mono text-xs text-[#e3e3e3] truncate">{filePath}</span>
          <span className="text-[11px] text-[#9aa0a6] shrink-0 tabular-nums">{lineCount} lines</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onInspectFile && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onInspectFile(filePath);
              }}
              className="px-2 py-0.5 text-[11px] text-[#8ab4f8] hover:bg-[#8ab4f8]/10 rounded cursor-pointer"
            >
              Open
            </button>
          )}
          <button
            onClick={handleCopy}
            className="p-1 text-[#9aa0a6] hover:text-white rounded cursor-pointer"
            title="Copy file"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-[#9aa0a6]" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#9aa0a6]" />
          )}
        </div>
      </div>
      {expanded && (
        <pre className="p-3 bg-[#131314] border-t border-[#3c4043] text-[12px] leading-relaxed font-mono text-[#c4c7c5] overflow-x-auto max-h-72">
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}

export function MarkdownRenderer({ content, onInspectFile }: MarkdownRendererProps) {
  const parts = splitContentBlocks(content);

  return (
    <div className="space-y-2.5 text-[14px] leading-relaxed text-[#e3e3e3]">
      {parts.map((part, idx) => {
        if (part.type === 'file' && part.filePath) {
          return (
            <FileEditCard
              key={idx}
              filePath={part.filePath}
              code={part.content}
              onInspectFile={onInspectFile}
            />
          );
        }

        if (part.type === 'code') {
          return (
            <pre
              key={idx}
              className="my-2 p-3 rounded-xl bg-[#131314] border border-[#3c4043] text-[12px] font-mono text-[#c4c7c5] overflow-x-auto"
            >
              <code>{part.content}</code>
            </pre>
          );
        }

        const lines = part.content.split('\n');
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((rawLine, lineIdx) => {
              const line = rawLine.trimEnd();
              if (!line.trim()) return <div key={lineIdx} className="h-1" />;

              if (line.startsWith('### ')) {
                return (
                  <h4 key={lineIdx} className="text-sm font-semibold text-white pt-1">
                    {renderInlineFormatting(line.slice(4))}
                  </h4>
                );
              }
              if (line.startsWith('## ')) {
                return (
                  <h3 key={lineIdx} className="text-base font-semibold text-white pt-1">
                    {renderInlineFormatting(line.slice(3))}
                  </h3>
                );
              }
              if (line.startsWith('- ') || line.startsWith('* ')) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-[#8ab4f8] mt-1.5 text-[8px]">●</span>
                    <div className="flex-1 text-[#d2d5d9]">{renderInlineFormatting(line.slice(2))}</div>
                  </div>
                );
              }

              return (
                <p key={lineIdx} className="text-[#e3e3e3]">
                  {renderInlineFormatting(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
