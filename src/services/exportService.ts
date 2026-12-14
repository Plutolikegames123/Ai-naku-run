import JSZip from 'jszip';
import { Project } from '../types/studio';
import { buildSandboxHtml } from './sandboxBuilder';

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'neon-studio-app'
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSingleHtml(project: Project): string {
  const html = buildSandboxHtml(project.files);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const filename = `${slugify(project.title)}.html`;
  triggerDownload(blob, filename);
  return html;
}

export async function exportProjectZip(project: Project): Promise<void> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(project.files)) {
    zip.file(path, content);
  }

  if (!project.files['package.json']) {
    zip.file(
      'package.json',
      JSON.stringify(
        {
          name: slugify(project.title),
          private: true,
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
          },
          dependencies: {
            react: '^19.0.0',
            'react-dom': '^19.0.0',
            'lucide-react': '^0.546.0',
            three: '^0.172.0',
          },
          devDependencies: {
            '@vitejs/plugin-react': '^4.3.4',
            typescript: '^5.7.0',
            vite: '^6.0.0',
          },
        },
        null,
        2
      )
    );
  }

  zip.file(
    'README.md',
    `# ${project.title}\n\nBuilt with NEON Studio (${project.framework}).\n\n## Run Locally\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `${slugify(project.title)}.zip`);
}
