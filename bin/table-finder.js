#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { scan as scanTables, generateMarkdown, shouldScan, escapeRegex, detectUsageType, detectAlias } from '../lib/scanner.js';

// Utilities
function printUsage() {
  console.log(
    [
      'Usage: table-finder <folder> <tableName> [options]',
      '',
      'Required:',
      '  <folder>        Root directory to scan (e.g., ./src/SQL)',
      '  <tableName>     Target table name to search (e.g., tbl_inbound_usage_trans)',
      '',
      'Options:',
      '  --md [path]     Export results to Markdown file. If no path is given,',
      '                  defaults to output/usage-report.md',
      '  --xml           Also scan .xml files',
      '  --dtsx          Also scan .dtsx files (SSIS packages)',
      '  --help, -h      Show this help message',
      '',
      'Tip: Run with no arguments to use interactive prompts.'
    ].join('\n')
  );
}

function parseArgs(argv) {
  const args = [];
  const opts = { md: null, xml: false, dtsx: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (a === '--xml') { opts.xml = true; continue; }
    if (a === '--dtsx') { opts.dtsx = true; continue; }
    if (a === '--md') {
      // Next token could be a path or another flag
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) { opts.md = next; i++; }
      else { opts.md = 'output/usage-report.md'; }
      continue;
    }
    if (a.startsWith('--md=')) {
      const p = a.slice(5);
      opts.md = p || 'output/usage-report.md';
      continue;
    }
    args.push(a);
  }
  if (args.length < 2) return { error: 'Missing required arguments.' };
  return { folder: args[0], table: args[1], opts };
}

async function main() {
  const parsed = parseArgs(process.argv);
  if (parsed.help) { printUsage(); process.exit(0); }

  let folder, table, opts;
  if (parsed.error) {
    // Interactive mode
    ({ folder, table, opts } = await promptInteractive());
  } else {
    ({ folder, table, opts } = parsed);
  }
  const root = path.resolve(process.cwd(), folder);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    console.error(`Folder not found or not a directory: ${root}`);
    process.exit(1);
  }

  const scanResult = await scanTables({ folder, table, opts });

  if (scanResult.results.length === 0) {
    console.log('No matches found');
    return;
  }

  // Print grouped results
  for (const { file, matches } of scanResult.results) {
    console.log(`\nFile: ${path.relative(process.cwd(), file)}`);
    console.log('-'.repeat(80));
    for (const m of matches) {
      const parts = [];
      if (m.tag) parts.push(m.tag);
      if (m.alias) parts.push(`alias:${m.alias}`);
      const prefix = parts.length ? `[${parts.join(' | ')}] ` : '';
      console.log(`${String(m.lineNum).padStart(5, ' ')}: ${prefix}${m.line}`);
    }
  }

  // Optional Markdown export
  if (opts.md) {
    const outPath = path.resolve(process.cwd(), opts.md);
    const outDir = path.dirname(outPath);
    await fs.promises.mkdir(outDir, { recursive: true });
    const md = generateMarkdown(scanResult);
    await fs.promises.writeFile(outPath, md, 'utf8');
    console.log(`\nMarkdown report written to: ${path.relative(process.cwd(), outPath)}`);
  }
}

async function promptInteractive() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((resolve) => rl.question(q, (ans) => resolve(ans.trim())));

  let folder = await ask('Folder to scan (e.g., ./src/SQL): ');
  while (!folder) {
    console.log('Please enter a folder path.');
    folder = await ask('Folder to scan (e.g., ./src/SQL): ');
  }

  let table = await ask('Target table name (e.g., tbl_inbound_usage_trans): ');
  while (!table) {
    console.log('Please enter a table name.');
    table = await ask('Target table name (e.g., tbl_inbound_usage_trans): ');
  }

  const incXml = (await ask('Include .xml files? (y/N): ')).toLowerCase();
  const incDtsx = (await ask('Include .dtsx files? (y/N): ')).toLowerCase();

  let mdPath = null;
  const exportMd = (await ask('Export Markdown report? (y/N): ')).toLowerCase();
  if (exportMd === 'y' || exportMd === 'yes') {
    const given = await ask('Markdown path [output/usage-report.md]: ');
    mdPath = given ? given : 'output/usage-report.md';
  }

  rl.close();

  return {
    folder,
    table,
    opts: {
      xml: incXml === 'y' || incXml === 'yes',
      dtsx: incDtsx === 'y' || incDtsx === 'yes',
      md: mdPath,
    },
  };
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
