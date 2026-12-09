// md-toc — Markdown table-of-contents generator.
// Zero dependencies, Node 18+. Parses ATX headings, skips fenced code blocks,
// and renders a GitHub-compatible TOC (same anchor rules as github.com).

// GitHub anchor algorithm: lowercase, strip HTML tags, remove punctuation
// except hyphens/underscores/spaces, spaces -> hyphens, dedupe with -1, -2...
export function slugify(text, seen = new Map()) {
  let slug = text
    .replace(/<[^>]*>/g, '') // strip inline HTML
    .replace(/`([^`]*)`/g, '$1') // inline code keeps its text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '') // drop punctuation (unicode-aware)
    .replace(/\s/g, '-'); // each space becomes one hyphen, like GitHub
  if (!slug) slug = 'section';
  if (seen.has(slug)) {
    const n = seen.get(slug) + 1;
    seen.set(slug, n);
    slug = `${slug}-${n}`;
  } else {
    seen.set(slug, 0);
  }
  return slug;
}

// Parse ATX headings (# .. ######) from markdown text.
// Skips headings inside fenced code blocks (``` / ~~~) and indented code.
// Returns [{ level, text, line }] in document order.
export function parseHeadings(markdown) {
  const headings = [];
  const lines = markdown.split('\n');
  let fence = null; // current fence marker (``` or ~~~) or null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.match(/^(\s*)(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[2][0].repeat(3);
      if (fence === null) fence = marker;
      else if (fence[0] === marker[0]) fence = null;
      continue;
    }
    if (fence !== null) continue;
    if (/^( {4}|\t)/.test(line)) continue; // indented code block
    const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    // Strip inline formatting that does not belong in a TOC label.
    const text = m[2]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // [label](url) -> label
      .replace(/[*_~`]+/g, '')
      .trim();
    if (text) headings.push({ level: m[1].length, text, line: i + 1 });
  }
  return headings;
}

// Build the TOC lines for a markdown document.
// Options: minDepth (default 1), maxDepth (default 6), bullet ('-' default),
// indent ('  ' per level), numbered (false) — numbered lists use 1. 1. 1. style.
export function generateToc(markdown, options = {}) {
  const {
    minDepth = 1,
    maxDepth = 6,
    bullet = '-',
    indent = '  ',
    numbered = false,
  } = options;
  const seen = new Map();
  const lines = [];
  const counters = [];
  for (const h of parseHeadings(markdown)) {
    if (h.level < minDepth || h.level > maxDepth) continue;
    const depth = h.level - minDepth;
    const slug = slugify(h.text, seen);
    const prefix = indent.repeat(depth);
    let marker;
    if (numbered) {
      counters[depth] = (counters[depth] ?? 0) + 1;
      counters.length = depth + 1;
      marker = `${counters[depth]}.`;
    } else {
      marker = bullet;
    }
    lines.push(`${prefix}${marker} [${h.text}](#${slug})`);
  }
  return lines.join('\n');
}

const TOC_START = '<!-- TOC -->';
const TOC_END = '<!-- /TOC -->';

// Insert or update a TOC block in a markdown document.
// - If <!-- TOC --> ... <!-- /TOC --> markers exist, replace the content between them.
// - Otherwise insert the block right after the first level-1 heading (or at the top).
// Returns { text, inserted } — inserted is false when the document has no headings.
export function insertToc(markdown, options = {}) {
  const toc = generateToc(markdown, options);
  if (!toc) return { text: markdown, inserted: false };
  const block = `${TOC_START}\n${toc}\n${TOC_END}`;
  // Markers only count when they occupy a whole line — a mention inside
  // inline code in prose (e.g. "delimited by `<!-- TOC -->`") must not match.
  const startMatch = markdown.match(/^([ \t]*)<!-- TOC -->[ \t]*$/m);
  const endMatch = markdown.match(/^([ \t]*)<!-- \/TOC -->[ \t]*$/m);
  if (startMatch && endMatch && endMatch.index > startMatch.index) {
    const before = markdown.slice(0, startMatch.index);
    const after = markdown.slice(endMatch.index + endMatch[0].length);
    return { text: before + block + after, inserted: true };
  }
  const lines = markdown.split('\n');
  let insertAt = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^#\s+\S/.test(lines[i])) { insertAt = i + 1; break; }
  }
  // Keep exactly one blank line around the block: skip the trailing blank
  // when the next line is already blank.
  const trailing = lines[insertAt] === '' ? [] : [''];
  lines.splice(insertAt, 0, '', block, ...trailing);
  return { text: lines.join('\n'), inserted: true };
}
