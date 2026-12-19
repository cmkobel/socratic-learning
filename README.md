# Socratic learning

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25428769.svg)](https://doi.org/10.5281/zenodo.25428769)

**A Claude Code and OpenCode plugin for learning a scientific topic fast: a Socratic quiz in the terminal,
beside a live canvas of interactive boards in your browser, with spaced reviews afterwards.**

<a href="https://cmkobel.github.io/socratic-learning/"><img src="docs/board-predict.png" width="640" alt="A board: a scatter of 150 points with three candidate lines, a, b and c; the learner has picked line b as PC1 and said fairly sure, and has yet to lock in the prediction"></a>

*A board from the [PCA example](examples/pca): bet on which line is PC1 and say how sure you are. Only then
does the board show you.* **[Try its boards in your browser](https://cmkobel.github.io/socratic-learning/)**, nothing to install.

On a board you recall earlier ideas from memory, commit a prediction with a confidence, open hints that unlock
on a clock, and answer a transfer problem. Every action lands in a file Claude reads, so the next question
follows from your last answer.

## Install

It is a Claude Code plugin. In Claude Code:

```
/plugin marketplace add cmkobel/socratic-learning
/plugin install socratic@socratic-learning
```

GitHub holds a mirror of the [GitLab repository](https://gitlab.com/cm2kobel/socratic-learning), where development
happens; `/plugin marketplace add https://gitlab.com/cm2kobel/socratic-learning.git` installs the same plugin.

Requirements: Claude Code, `python3` (the canvas server uses the standard library only) and Node.js 20 or
newer. Claude tests every board headless before you see it, with [Playwright](https://playwright.dev), which
Claude Code installs with the plugin. Its headless Chromium (about 100 MB) downloads by itself, once, in the
background, the first time a session starts, while you answer the warm-up. If something is missing,
`socratic-setup --check` says what, and `socratic-setup` installs it.

### OpenCode

The same sessions run in [OpenCode](https://opencode.ai). Point its config at the adapter once, globally or
per project:

```jsonc
{
  "plugins": ["/path/to/socratic-learning/opencode"]
}
```

Then `/socratic <topic>` and the rest work as below, and a due review is announced with the first prompt of a
session. The adapter registers the files in this repository rather than copying them, so the rules stay in
one place for both harnesses.

## Use

```
/socratic <topic>                 # a new session: eight questions, the first a warm-up within two minutes
/socratic <topic> --questions 6   # the same, with another number of questions
/socratic resume <name>           # pick a session up again
/socratic review [name]           # a five-minute rematch on what is due
/socratic end <name>              # close a session: your record, and the review dates
```

Claude starts the canvas and tells you to open <http://127.0.0.1:8642>. Sessions are kept in
`~/socratic-sessions/<name>/` (or `$SOCRATIC_HOME`); your answers stay there, on your machine. When Claude
Code opens and a review is due, it says so.

## The idea

![Decide, bet, spar, and only then "I know kung fu"; the passive upload is dropped](docs/kung-fu-earned.svg)

*"I know kung fu." (The Matrix, 1999.) Decide to learn something, and it happens: not by upload, but by
betting, sparring and rebuilding after every miss.*

Engagement, not ability, is the bottleneck. So every idea opens with a bet before anything is revealed, wrong
answers are worked from, and understanding counts only once you have applied it.

## What it runs and sends

Everything runs on your machine, and the plugin's own code sends nothing anywhere.

- **The canvas**: a Python server (standard library only) on `127.0.0.1:8642`, started by Claude when a session
  starts. It listens on your machine only and refuses requests that do not name it, so a web page cannot reach it.
- **Two hooks**: when Claude Code opens, `socratic-review` reads the review dates in your sessions folder and
  says what is due. Before each tool call, `hooks/chat-status.sh` checks for one file; only while a message you
  typed in the canvas waits for its answer does it write what Claude is doing ("reading sources.md") into that
  session's chat.
- **The chat**: a thread under every step of a board; an MCP server (`canvas/chat.py`, one tool, `reply`) and a
  monitor, started when you run `/socratic`. They read and write the session's files and ask the local canvas which session it serves.
- **Downloads**: Playwright from npm (`registry.npmjs.org`), pinned in `package-lock.json`, when Claude Code
  installs the plugin; its headless Chromium from Playwright's servers (`cdn.playwright.dev`,
  `playwright.download.prss.microsoft.com`), once: the canvas starts that download in the background the first
  time a session starts (log: `~/socratic-sessions/.setup.log`), or `socratic-setup` does it. Boards are
  self-contained HTML and load nothing from the web.
- **Sources**: Claude looks up papers and docs for the boards with its own web tools, under your Claude Code
  permission settings.

## Layout

- `skills/socratic/`: the skill and its rules (`reference/`), `agents/board-builder.md`: the brief every board
  is built against, `hooks/`: the review notice at startup, `bin/`: the canvas, test and review commands
- `canvas/`: the server, the viewer and `board.js` (components for predictions, hints, Show me challenges,
  charts and a sketch pad; a layout lint and a headless self-test), and `demo.py`, which builds the examples into
  the [static demo](https://cmkobel.github.io/socratic-learning/)
- `examples/pca/`: one whole session, eight questions on PCA from the intro board to the end board, built under
  today's rules (its learner simulated). Browse it with `python3 canvas/server.py examples/pca`, then open
  <http://127.0.0.1:8642>.
- `docs/design-notes.md`: why each rule exists. `CLAUDE.md`: how to work on the plugin.

## Cite

Kobel, C. M., & Trgovcevic, A. *socratic: Socratic learning with a live canvas* [Computer software]. Zenodo.
https://doi.org/10.5281/zenodo.25428769

That DOI always resolves to the newest release; each release has its own on
[Zenodo](https://doi.org/10.5281/zenodo.25428769). `CITATION.cff` holds the same metadata.

## License

MIT (`LICENSE`). The quoted line is from *The Matrix* (1999); quotations from papers on the example boards
are cited where they appear.
