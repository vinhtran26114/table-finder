import fs from 'fs';
import path from 'path';
import readline from 'readline';

export function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectUsageType(lineLower) {
  if (/(^|\W)insert\b/.test(lineLower)) return 'INSERT';
  if (/(^|\W)update\b/.test(lineLower)) return 'UPDATE';
  if (/(^|\W)delete\b/.test(lineLower)) return 'DELETE';
  if (/(^|\W)merge\b/.test(lineLower)) return 'MERGE';
  if (/(^|\W)join\b/.test(lineLower)) return 'JOIN';
  if (/(^|\W)from\b/.test(lineLower)) return 'FROM';
  if (/(^|\W)into\b/.test(lineLower)) return 'INTO';
  if (/(^|\W)select\b/.test(lineLower)) return 'SELECT';
  if (/(^|\W)exec\b|(^|\W)execute\b/.test(lineLower)) return 'EXEC';
  return null;
}

export function detectAlias(line, tableName) {
  const tn = tableName.replace(/\s+/g, '');
  const regexes = [
    new RegExp(String.raw`\bfrom\s+${escapeRegex(tn)}\s+([A-Za-z_][A-Za-z0-9_]*)`, 'i'),
    new RegExp(String.raw`\bjoin\s+${escapeRegex(tn)}\s+([A-Za-z_][A-Za-z0-9_]*)`, 'i'),
    new RegExp(String.raw`\bfrom\s+${escapeRegex(tn)}\s+as\s+([A-Za-z_][A-Za-z0-9_]*)`, 'i'),
    new RegExp(String.raw`\bjoin\s+${escapeRegex(tn)}\s+as\s+([A-Za-z_][A-Za-z0-9_]*)`, 'i'),
  ];
  for (const r of regexes) {
    const m = line.match(r);
    if (m && m[1]) return m[1];
  }
  return null;
}

async function walk(dir) {
  const out = [];
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      const sub = await walk(full);
      out.push(...sub);
    } else if (e.isFile()) {
      out.push(full);
    }
  }
  return out;
}

async function* readLines(filePath) {
  const stream = fs.createReadStream(filePath);
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let lineNum = 0;
  try {
    for await (const line of rl) {
      lineNum += 1;
      yield { lineNum, line };
    }
  } finally {
    rl.close();
  }
}

export function shouldScan(file, includeXml, includeDtsx) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.sql' || ext === '.cs') return true;
  if (includeXml && ext === '.xml') return true;
  if (includeDtsx && ext === '.dtsx') return true;
  return false;
}

export async function scan({ folder, table, opts }) {
  const root = path.resolve(process.cwd(), folder);
  const allFiles = await walk(root);
  const files = allFiles.filter(f => shouldScan(f, opts?.xml, opts?.dtsx));
  const tableRegex = new RegExp(`\\b${escapeRegex(table)}\\b`, 'i');

  const resultMap = new Map();
  for (const file of files) {
    for await (const { lineNum, line } of readLines(file)) {
      if (tableRegex.test(line)) {
        const low = line.toLowerCase();
        const tag = detectUsageType(low);
        const alias = detectAlias(line, table);
        if (!resultMap.has(file)) resultMap.set(file, []);
        resultMap.get(file).push({ lineNum, line, tag, alias });
      }
    }
  }

  // Convert to JSON-friendly structure
  const results = [];
  for (const [file, matches] of resultMap) {
    results.push({ file, matches });
  }
  return { root, table, results };
}

export function generateMarkdown({ root, table, results }) {
  const lines = [];
  lines.push(`# Table Usage Report`);
  lines.push('');
  lines.push('- Table: `' + table + '`');
  lines.push('- Root: `' + path.relative(process.cwd(), root) + '`');
  lines.push(`- Generated: ${new Date().toISOString()}`);
  lines.push('');
  for (const { file, matches } of results) {
    lines.push(`## ${path.relative(process.cwd(), file)}`);
    lines.push('');
    lines.push('| Line | Tag | Alias | Content |');
    lines.push('|---:|:---:|:---:|---|');
    for (const m of matches) {
      const tag = m.tag ? m.tag : '';
      const alias = m.alias ? m.alias : '';
      const content = m.line.replace(/\|/g, '\\|');
      lines.push(`| ${m.lineNum} | ${tag} | ${alias} | ${content} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

