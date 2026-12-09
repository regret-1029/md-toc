# md-toc

<!-- TOC -->
- [md-toc](#md-toc)
  - [Install](#install)
  - [Usage](#usage)
  - [Options](#options)
  - [Anchor rules (GitHub-compatible)](#anchor-rules-github-compatible)
  - [Library use](#library-use)
  - [Tests](#tests)
  - [License](#license)
<!-- /TOC -->

A zero-dependency Markdown table-of-contents generator CLI. It parses ATX
headings, skips fenced code blocks, and renders a TOC with the exact same
anchor rules GitHub uses — so every link in the TOC actually works on
github.com.

## Install

```sh
npm install -g md-toc
# or just run it without installing:
npx md-toc README.md
```

Requires Node 18+.

## Usage

Print a TOC to stdout:

```sh
md-toc README.md
# - [Install](#install)
#   - [From npm](#from-npm)
# - [Usage](#usage)
```

Insert or update the TOC inside the file (idempotent — run it again and
nothing changes):

```sh
md-toc --insert README.md
```

The TOC block is delimited by `<!-- TOC -->` / `<!-- /TOC -->` markers.
Without markers it is inserted after the first level-1 heading. Re-running
`--insert` replaces the old block in place.

Check in CI whether a file's TOC is up to date (exits 1 if stale):

```sh
md-toc --insert --check README.md
```

Read from stdin:

```sh
cat README.md | md-toc
```

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--min-depth N` | 1 | Shallowest heading level to include |
| `--max-depth N` | 6 | Deepest heading level to include |
| `--bullet STR` | `-` | List marker (`-` or `*`) |
| `--numbered` | off | Numbered lists (`1.` `2.` …) instead of bullets |
| `--insert` | off | Write the TOC into the file, in place |
| `--check` | off | With `--insert`: only check, exit 1 if stale |
| `--help`, `-h` | | Show usage |
| `--version`, `-v` | | Show version |

## Anchor rules (GitHub-compatible)

- Lowercase, spaces become hyphens, punctuation is dropped.
- Inline HTML and code ticks are stripped; link labels keep their text.
- Duplicate headings get `-1`, `-2`, … suffixes, exactly like GitHub.
- CJK and other Unicode letters are kept as-is.

Headings inside fenced code blocks (`` ``` `` / `~~~`) and indented code
blocks are ignored, so example Markdown in your docs never leaks into the TOC.

## Library use

```js
import { generateToc, insertToc } from 'md-toc';

generateToc('# Title\n\n## Install\n');
// '- [Title](#title)\n  - [Install](#install)'

insertToc('# Title\n\n## Install\n');
// { text: '# Title\n\n<!-- TOC -->\n- [Install](#install)\n<!-- /TOC -->\n', inserted: true }
```

## Tests

```sh
npm test
```

## License

MIT
