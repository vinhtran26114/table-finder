import http from 'http';
import fs from 'fs';
import path from 'path';
import url from 'url';
import { scan, generateMarkdown } from './lib/scanner.js';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 5173);
const PUBLIC_DIR = path.join(process.cwd(), 'public');

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, text, type = 'text/plain') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(text);
}

function guessType(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.html') return 'text/html';
  if (ext === '.js') return 'application/javascript';
  if (ext === '.css') return 'text/css';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.json') return 'application/json';
  return 'text/plain';
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const buf = Buffer.concat(chunks).toString('utf8');
  try { return JSON.parse(buf || '{}'); } catch { return {}; }
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const method = req.method || 'GET';

  // API route
  if (method === 'POST' && parsed.pathname === '/api/scan') {
    try {
      const body = await readBody(req);
      const folder = body.folder;
      const table = body.table;
      const opts = { xml: !!body.xml, dtsx: !!body.dtsx };
      const mdPath = body.mdPath || null;

      if (!folder || !table) {
        return sendJson(res, 400, { error: 'folder and table are required' });
      }

      const root = path.resolve(process.cwd(), folder);
      if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
        return sendJson(res, 400, { error: 'Folder not found or not a directory', folder: root });
      }

      const result = await scan({ folder, table, opts });

      let mdWritten = null;
      if (mdPath) {
        const outPath = path.resolve(process.cwd(), mdPath);
        const outDir = path.dirname(outPath);
        await fs.promises.mkdir(outDir, { recursive: true });
        const md = generateMarkdown(result);
        await fs.promises.writeFile(outPath, md, 'utf8');
        mdWritten = path.relative(process.cwd(), outPath);
      }

      return sendJson(res, 200, {
        ok: true,
        root: path.relative(process.cwd(), result.root),
        table: result.table,
        results: result.results.map(r => ({
          file: path.relative(process.cwd(), r.file),
          matches: r.matches,
        })),
        mdPath: mdWritten,
      });
    } catch (err) {
      console.error(err);
      return sendJson(res, 500, { error: 'Internal error', detail: String(err && err.message || err) });
    }
  }

  // Static files
  let reqPath = parsed.pathname || '/';
  if (reqPath.endsWith('/')) reqPath += 'index.html';
  // normalize to POSIX-style then strip leading slashes for safe join
  const relPath = path.posix.normalize(reqPath).replace(/^\/+/, '');
  const filePath = path.join(PUBLIC_DIR, relPath);
  // Prevent path traversal outside PUBLIC_DIR
  if (!filePath.startsWith(PUBLIC_DIR)) {
    return sendText(res, 403, 'Forbidden');
  }
  try {
    const data = await fs.promises.readFile(filePath);
    return sendText(res, 200, data, guessType(filePath));
  } catch {
    // SPA fallback to index.html
    try {
      const data = await fs.promises.readFile(path.join(PUBLIC_DIR, 'index.html'));
      return sendText(res, 200, data, 'text/html');
    } catch {
      return sendText(res, 404, 'Not found');
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
