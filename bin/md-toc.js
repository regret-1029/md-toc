#!/usr/bin/env node
// md-toc CLI: print a table of contents, or insert/update one in place.
//
//   md-toc README.md            print the TOC to stdout
//   md-toc --insert README.md   update README.md in place (markers or after H1)
//   md-toc --insert --check README.md   exit 1 if the TOC is out of date
//   cat README.md | md-toc      read from stdin
//
// Options:
//   --min-depth N   shallowest heading level to include (default 1)
//   --max-depth N   deepest heading level to include (default 6)
//   --bullet STR    list marker, e.g. - or * (default -)
//   --numbered      use numbered lists (1. 1. 1.)
//   --insert        write the TOC into the file (in place)
//   --check         with --insert: only check, do not write (exit 1 if stale)
//   --help, -h      show usage
//   --version, -v   show version

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { generateToc, insertToc } from '../lib/toc.js';

export const VERSION = '1.0.0';

const USAGE = `md-toc ${VERSION} — Markdown table-of-contents generator

Usage:
  md-toc [options] [file]
  md-toc --insert [options] <file>

Options:
  --min-depth N   shallowest heading level (default 1)
  --max-depth N   deepest heading level (default 6)
  --bullet STR    list marker (default -)
  --numbered      numbered lists instead of bullets
  --insert        insert/update the TOC in the file, in place
  --check         with --insert: exit 1 if the TOC is out of date
  --help, -h      show this help
  --version, -v   show version

Without --insert, the TOC is printed to stdout. With no file, reads stdin.
A TOC block is delimited by <!-- TOC --> and <!-- /TOC --> markers; without
markers it is inserted after the first level-1 heading.`;

export function parseArgs(argv) {
  const options = { minDepth: 1, maxDepth: 6, bullet: '-', numbered: false, insert: false, check: false };
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--version' || arg === '-v') return { version: true };
    if (arg === '--numbered') options.numbered = true;
    else if (arg === '--insert') options.insert = true;
    else if (arg === '--check') options.check = true;
    else if (arg === '--min-depth') options.minDepth = Number(argv[++i]);
    else if (arg === '--max-depth') options.maxDepth = Number(argv[++i]);
    else if (arg === '--bullet') options.bullet = argv[++i];
    else if (arg.startsWith('--min-depth=')) options.minDepth = Number(arg.split('=')[1]);
    else if (arg.startsWith('--max-depth=')) options.maxDepth = Number(arg.split('=')[1]);
    else if (arg.startsWith('--bullet=')) options.bullet = arg.split('=')[1];
    else if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`);
    else files.push(arg);
  }
  if (!Number.isInteger(options.minDepth) || options.minDepth < 1 || options.minDepth > 6) {
    throw new Error('--min-depth must be an integer from 1 to 6');
  }
  if (!Number.isInteger(options.maxDepth) || options.maxDepth < 1 || options.maxDepth > 6) {
    throw new Error('--max-depth must be an integer from 1 to 6');
  }
  if (options.minDepth > options.maxDepth) throw new Error('--min-depth cannot exceed --max-depth');
  if (options.check && !options.insert) throw new Error('--check requires --insert');
  if (options.insert && files.length !== 1) throw new Error('--insert needs exactly one file');
  return { options, files };
}

export function main(argv, input) {
  const parsed = parseArgs(argv);
  if (parsed.help) { process.stdout.write(`${USAGE}\n`); return 0; }
  if (parsed.version) { process.stdout.write(`md-toc ${VERSION}\n`); return 0; }
  const { options, files } = parsed;
  const markdown = files.length ? readFileSync(files[0], 'utf8') : input;
  if (options.insert) {
    const { text, inserted } = insertToc(markdown, options);
    if (!inserted) { process.stderr.write('md-toc: no headings found, nothing to do\n'); return 1; }
    if (options.check) {
      if (text !== markdown) { process.stderr.write('md-toc: TOC is out of date\n'); return 1; }
      return 0;
    }
    writeFileSync(files[0], text, 'utf8');
    return 0;
  }
  const toc = generateToc(markdown, options);
  if (toc) process.stdout.write(`${toc}\n`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let stdin = '';
  if (process.argv.length <= 2 || process.argv.includes('-')) {
    stdin = readFileSync(0, 'utf8');
  }
  try {
    process.exitCode = main(process.argv.slice(2), stdin);
  } catch (err) {
    process.stderr.write(`md-toc: ${err.message}\n`);
    process.exitCode = 2;
  }
}
