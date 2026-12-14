export function buildSandboxHtml(files: Record<string, string>): string {
  const indexHtml = files['index.html'] || '';
  const hasReactEntry = Boolean(
    files['src/App.tsx'] ||
      files['src/App.jsx'] ||
      files['src/main.tsx'] ||
      files['App.tsx'] ||
      files['App.jsx']
  );

  // Extract body attributes or title from user's index.html if present
  const titleMatch = indexHtml.match(/<title>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1] : 'NEON Studio Preview';

  const cssBlocks = Object.entries(files)
    .filter(([path]) => path.endsWith('.css'))
    .map(([path, content]) => {
      const cleaned = content.replace(/@import\s+['"]tailwindcss['"];?/g, '');
      return `/* ${path} */\n${cleaned}`;
    })
    .join('\n\n');

  const errorBridgeScript = `
<script>
(function() {
  function sendErr(payload) {
    try {
      window.parent.postMessage({ type: 'NEON_SANDBOX_ERROR', payload: payload }, '*');
    } catch (e) {}
  }
  window.addEventListener('error', function(event) {
    sendErr({
      message: event.message || String(event.error || 'Runtime error'),
      source: event.filename || 'sandbox',
      line: event.lineno || 0,
      col: event.colno || 0,
      stack: event.error && event.error.stack ? event.error.stack : ''
    });
  });
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event.reason;
    sendErr({
      message: reason && reason.message ? reason.message : String(reason || 'Unhandled Promise Rejection'),
      source: 'promise',
      stack: reason && reason.stack ? reason.stack : ''
    });
  });
  var origConsoleError = console.error;
  console.error = function() {
    origConsoleError.apply(console, arguments);
    var msg = Array.prototype.slice.call(arguments).map(function(a) {
      if (a instanceof Error) return a.message;
      if (typeof a === 'object') { try { return JSON.stringify(a); } catch(e) { return String(a); } }
      return String(a);
    }).join(' ');
    if (msg && !msg.includes('cdn.tailwindcss.com')) {
      sendErr({ message: msg, source: 'console.error' });
    }
  };
})();
</script>`;

  // Vanilla HTML/JS/CSS fallback when there is no React/TS entry
  if (!hasReactEntry && indexHtml) {
    const jsBlocks = Object.entries(files)
      .filter(([path]) => path.endsWith('.js') && !path.includes('config'))
      .map(([, content]) => `<script>\n${content}\n</script>`)
      .join('\n');

    let doc = indexHtml;
    const headInject = `${errorBridgeScript}\n<script src="https://cdn.tailwindcss.com"></script>\n<style>\n${cssBlocks}\n</style>`;
    if (doc.includes('</head>')) {
      doc = doc.replace('</head>', `${headInject}\n</head>`);
    } else {
      doc = `<!doctype html><html><head>${headInject}</head><body>${doc}</body></html>`;
    }
    const readyScript = `\n${jsBlocks}\n<script>try{window.parent.postMessage({type:'NEON_SANDBOX_READY'},'*');}catch(e){}</script>`;
    if (doc.includes('</body>')) {
      doc = doc.replace('</body>', `${readyScript}\n</body>`);
    } else {
      doc += readyScript;
    }
    return doc;
  }

  // Filter JS/TS module files for virtual CommonJS runner
  const moduleFiles: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    if (/\.(tsx?|jsx?)$/i.test(path)) {
      const normalized = path.replace(/^\.?\//, '');
      moduleFiles[normalized] = content;
    }
  }

  const entryPath =
    ['src/main.tsx', 'src/App.tsx', 'src/App.jsx', 'App.tsx', 'App.jsx'].find((p) => p in moduleFiles) ||
    Object.keys(moduleFiles)[0] ||
    '';

  const serializedModules = JSON.stringify(moduleFiles).replace(/<\/script>/gi, '<\\/script>');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${pageTitle.replace(/</g, '&lt;')}</title>
    ${errorBridgeScript}
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/@babel/standalone@7.26.9/babel.min.js"></script>
    <style>
      ${cssBlocks}
    </style>
  </head>
  <body class="bg-[#0e111a] text-white min-h-screen">
    <div id="root"></div>

    <script type="module">
      import * as ReactNamespace from 'https://esm.sh/react@19.0.1';
      import * as ReactDOMClient from 'https://esm.sh/react-dom@19.0.1/client';
      import * as LucideIcons from 'https://esm.sh/lucide-react@0.546.0?deps=react@19.0.1';
      import * as THREE from 'https://esm.sh/three@0.172.0';

      const ReactCompat = Object.assign({}, ReactNamespace, {
        default: ReactNamespace.default || ReactNamespace
      });

      window.__NEON_LIBS__ = {
        'react': ReactCompat,
        'react-dom': ReactDOMClient,
        'react-dom/client': ReactDOMClient,
        'lucide-react': LucideIcons,
        'three': THREE
      };

      function bootSandbox() {
        try {
          if (!window.Babel) {
            throw new Error('Babel compiler failed to load');
          }
          const rawFiles = ${serializedModules};
          const compiled = {};
          const cache = {};

          function normalizePath(p) {
            const parts = p.replace(/^\\.\\//, '').replace(/^@\\//, '').split('/');
            const out = [];
            for (const part of parts) {
              if (!part || part === '.') continue;
              if (part === '..') out.pop();
              else out.push(part);
            }
            return out.join('/');
          }

          function resolveModule(fromPath, request) {
            if (window.__NEON_LIBS__[request]) return request;
            if (!request.startsWith('.') && !request.startsWith('@/')) {
              if (rawFiles[request]) return request;
              return request;
            }
            const baseDir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';
            const joined = request.startsWith('@/')
              ? normalizePath(request.slice(2))
              : normalizePath((baseDir ? baseDir + '/' : '') + request);

            const candidates = [
              joined,
              joined + '.ts',
              joined + '.tsx',
              joined + '.js',
              joined + '.jsx',
              joined + '/index.ts',
              joined + '/index.tsx',
              joined + '/index.js'
            ];
            for (const c of candidates) {
              if (rawFiles[c] !== undefined) return c;
            }
            return joined;
          }

          for (const [filePath, source] of Object.entries(rawFiles)) {
            const result = window.Babel.transform(source, {
              filename: filePath,
              presets: ['react', 'typescript'],
              plugins: ['transform-modules-commonjs']
            });
            compiled[filePath] = new Function('require', 'exports', 'module', result.code);
          }

          function customRequire(fromPath, request) {
            if (request.endsWith('.css')) return {};
            const resolved = resolveModule(fromPath, request);
            if (window.__NEON_LIBS__[resolved]) {
              return window.__NEON_LIBS__[resolved];
            }
            if (cache[resolved]) {
              return cache[resolved].exports;
            }
            const fn = compiled[resolved];
            if (!fn) {
              throw new Error('Cannot find module "' + request + '" from "' + fromPath + '"');
            }
            const mod = { exports: {} };
            cache[resolved] = mod;
            fn((req) => customRequire(resolved, req), mod.exports, mod);
            return mod.exports;
          }

          const entry = ${JSON.stringify(entryPath)};
          if (!entry) {
            throw new Error('No entry file found (expected src/App.tsx or index.html)');
          }

          const entryExports = customRequire('root', './' + entry);
          const rootEl = document.getElementById('root');
          const AppComp = entryExports.default || entryExports.App;

          if (AppComp && rootEl && !entry.endsWith('main.tsx')) {
            const root = ReactDOMClient.createRoot(rootEl);
            root.render(ReactNamespace.createElement(AppComp));
          }

          window.parent.postMessage({ type: 'NEON_SANDBOX_READY' }, '*');
        } catch (err) {
          window.parent.postMessage({
            type: 'NEON_SANDBOX_ERROR',
            payload: {
              message: err && err.message ? err.message : String(err),
              source: 'sandbox-compiler',
              stack: err && err.stack ? err.stack : ''
            }
          }, '*');
        }
      }

      bootSandbox();
    </script>
  </body>
</html>`;
}
