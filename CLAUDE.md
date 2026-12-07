# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Vanilla JS Tetris (`index.html`, `style.css`, `game.js`). No package.json, build, tests, or linter. Run with `open index.html` or `python3 -m http.server 8000`.

- Changing `COLS`, `ROWS`, or `BLOCK` in `game.js` requires updating `<canvas id="board">` `width`/`height` in `index.html` (`COLS × BLOCK`, `ROWS × BLOCK`).
- `game.js` runs in strict mode with module-level globals and looks up DOM elements by id at load. Renaming an id in `index.html` breaks it.
- UI text and `README.md` are in Spanish. Keep new user-facing strings in Spanish.
- `node` isn't installed, so verify changes in a browser.
- Gameplay details (scoring, speed formula, wall kicks) are documented in `README.md`. Update it if behavior changes.
