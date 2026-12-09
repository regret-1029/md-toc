import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, parseHeadings, generateToc, insertToc } from '../lib/toc.js';
import { main, parseArgs } from '../bin/md-toc.js';

describe('slugify — GitHub anchor rules', () => {
  it('lowercases and hyphenates spaces', () => {
    assert.equal(slugify('Hello World'), 'hello-world');
  });
  it('drops punctuation but keeps hyphens and underscores', () => {
    assert.equal(slugify('What?! Really — yes_no'), 'what-really--yes_no');
  });
  it('strips inline HTML and code ticks', () => {
    assert.equal(slugify('The `code` <em>bit</em>'), 'the-code-bit');
  });
  it('dedupes repeated headings like GitHub', () => {
    const seen = new Map();
    assert.equal(slugify('Setup', seen), 'setup');
    assert.equal(slugify('Setup', seen), 'setup-1');
    assert.equal(slugify('Setup', seen), 'setup-2');
  });
  it('handles CJK text', () => {
    assert.equal(slugify('安装指南'), '安装指南');
  });
});

describe('parseHeadings', () => {
  it('finds ATX headings in order with levels', () => {
    const hs = parseHeadings('# Title\n\ntext\n\n## A\n### B\n');
    assert.deepEqual(hs.map((h) => [h.level, h.text]), [[1, 'Title'], [2, 'A'], [3, 'B']]);
  });
  it('ignores headings inside fenced code blocks', () => {
    const hs = parseHeadings('# Real\n```\n# Fake\n```\n## Also real\n');
    assert.deepEqual(hs.map((h) => h.text), ['Real', 'Also real']);
  });
  it('ignores indented code and strips link/formatting markup', () => {
    const hs = parseHeadings('    # Not a heading\n## [Link](https://x.test) and *em*\n');
    assert.deepEqual(hs.map((h) => h.text), ['Link and em']);
  });
  it('strips closing hashes', () => {
    const hs = parseHeadings('## Heading ##\n');
    assert.equal(hs[0].text, 'Heading');
  });
});

describe('generateToc', () => {
  const doc = '# T\n\n## Install\n\n### From npm\n\n## Usage\n\n## Install\n';
  it('renders nested bullets with GitHub anchors', () => {
    assert.equal(
      generateToc(doc),
      '- [T](#t)\n  - [Install](#install)\n    - [From npm](#from-npm)\n  - [Usage](#usage)\n  - [Install](#install-1)',
    );
  });
  it('respects min/max depth', () => {
    assert.equal(generateToc(doc, { minDepth: 2, maxDepth: 2 }), '- [Install](#install)\n- [Usage](#usage)\n- [Install](#install-1)');
  });
  it('supports numbered lists', () => {
    assert.equal(
      generateToc('# T\n## A\n## B\n', { numbered: true, minDepth: 2 }),
      '1. [A](#a)\n2. [B](#b)',
    );
  });
  it('returns empty string for a document without headings', () => {
    assert.equal(generateToc('no headings here\n'), '');
  });
});

describe('insertToc', () => {
  it('inserts after the first H1 when no markers exist', () => {
    const { text, inserted } = insertToc('# Title\n\n## A\n');
    assert.equal(inserted, true);
    assert.match(text, /# Title\n\n<!-- TOC -->\n- \[Title\]\(#title\)\n  - \[A\]\(#a\)\n<!-- \/TOC -->/);
  });
  it('replaces the content between existing markers', () => {
    const doc = '# T\n\n<!-- TOC -->\n- [Old](#old)\n<!-- /TOC -->\n\n## New\n';
    const { text } = insertToc(doc);
    assert.match(text, /- \[New\]\(#new\)/);
    assert.doesNotMatch(text, /Old/);
  });
  it('does not mistake markers mentioned in inline code for a TOC block', () => {
    const doc = '# T\n\nThe block is delimited by `<!-- TOC -->` / `<!-- /TOC -->` markers.\n\n## A\n';
    const { text, inserted } = insertToc(doc);
    assert.equal(inserted, true);
    // The prose sentence survives untouched; the TOC lands after the H1.
    assert.match(text, /delimited by `<!-- TOC -->` \/ `<!-- \/TOC -->` markers\./);
    assert.match(text, /# T\n\n<!-- TOC -->\n- \[T\]\(#t\)\n  - \[A\]\(#a\)\n<!-- \/TOC -->/);
  });
  it('reports inserted=false when there are no headings', () => {
    assert.equal(insertToc('plain text\n').inserted, false);
  });
});

describe('CLI', () => {
  it('prints a TOC for a file', () => {
    let out = '';
    const origWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = (s) => { out += s; return true; };
    try {
      const code = main(['--min-depth', '2'], '# T\n## A\n');
      assert.equal(code, 0);
      assert.equal(out, '- [A](#a)\n');
    } finally {
      process.stdout.write = origWrite;
    }
  });
  it('rejects bad depth options', () => {
    assert.throws(() => parseArgs(['--min-depth', '9']), /--min-depth must be an integer/);
    assert.throws(() => parseArgs(['--min-depth', '3', '--max-depth', '2']), /cannot exceed/);
    assert.throws(() => parseArgs(['--check']), /requires --insert/);
    assert.throws(() => parseArgs(['--insert']), /exactly one file/);
    assert.throws(() => parseArgs(['--nope']), /unknown option/);
  });
});
