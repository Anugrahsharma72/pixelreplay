# PixelReplay — 16×16 Pixel Art Studio with Time-Lapse Replay

A zero-library **Vanilla HTML5, CSS3, and JavaScript** pixel art editor built on a pure DOM **16×16 CSS Grid** using **event delegation**, a branching **Undo/Redo** history stack, **Time-Lapse Replay**, and **`localStorage` auto-save**.

> **Live Demo:** _Add your deployed Vercel / GitHub Pages URL here_

## Screenshots & Demo Recording

| Framed 16×16 Grid & Left Tool Rail | Below-Grid Palette & Replay Controls |
| --- | --- |
| ![PixelReplay framed 16x16 grid with left tool rail and rainbow backdrop](docs/editor-frame.png) | ![PixelReplay palette, replay speeds, undo/redo, PNG export, and clear dock](docs/palette-and-controls.png) |

- **[PixelReplay Demo Recording (`docs/pixelplay-demo.mp4`)](docs/pixelplay-demo.mp4)** — Painting, Undo/Redo, Flood Fill, Time-Lapse Replay (`1× / 2× / 4×`), and Clear.

---

## Features

- **Pure DOM 16×16 CSS Grid** — `grid-template-columns: repeat(16, 1fr)` with `data-index` attributes, `user-select: none`, and checkerboard transparency. Zero `<canvas>` drawing and zero 256 per-cell listeners (single delegated pointer handler on `#pixelGrid`).
- **Smooth Click & Click-and-Drag Painting** — Releases cleanly even when the pointer leaves the grid (`window` `pointerup` / `pointercancel` / `blur`).
- **Tools & Palette** — Left rail with **Brush (`B`)**, **Eraser (`E`)**, and **Flood Fill (`G`)** (bonus); below-grid **16-color palette** + custom `<input type="color">` picker.
- **Branching Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)** — Groups every continuous drag stroke into one action on `undoStack` and clears `redoStack` on any new edit after undoing.
- **Time-Lapse Replay (`1×`, `2×`, `4×`)** — Replays every recorded pixel from a blank grid while locking edits during playback. Supports switching speeds live and stopping safely on **Clear Board**.
- **Auto-Save Persistence** — Saves validated canvas state, `undoStack`, and `redoStack` to `localStorage` on every change.
- **Export PNG (Bonus)** — Downloads crisp `320×320` transparent PNG artwork via an offscreen canvas.
- **Pixelated Rainbow Theme** — Framed beveled artboard, stepped 8-bit buttons, retro pixel font stack (zero external CDNs), and responsive layout.

---

## Project Structure

```text
PIXELREPLAY/
├── index.html       # Semantic toolbar, left tool rail, framed 16×16 grid, palette & replay dock
├── styles.css       # Pixelated rainbow background, CSS Grid, beveled frame & 8-bit buttons
├── js/
│   ├── history.js   # undoStack, redoStack, activeStroke Map deduplication, undo(), redo()
│   ├── storage.js   # Validated localStorage save/load (hex + index bounds check)
│   ├── replay.js    # Time-lapse replay controller reading undoStack (1×/2×/4× + safe Stop)
│   ├── export.js    # Offscreen canvas Export PNG helper
│   └── main.js      # Event delegation, flood fill, shortcuts, UI controller
└── README.md
```

---

## README Question 01 — Dragging Across 5 Cells & Avoiding Overwriting Original Color

> **Prompt:** *When I drag across 5 cells in one go, what exact data are you pushing to `undoStack`? And if my mouse moves over the same cell twice during that drag, how do you make sure you don't overwrite its original color?*

Inside `js/history.js` (`createHistoryManager`), we maintain a temporary `activeStroke = new Map()` for the duration of a single drag:

```js
// js/history.js
function touchCell(index, beforeColor, afterColor) {
  if (!activeStroke) return;
  if (!activeStroke.has(index)) {
    activeStroke.set(index, {
      index,
      before: beforeColor, // captured ONLY on first touch!
      after: afterColor,
    });
  } else {
    activeStroke.get(index).after = afterColor; // NEVER overwrites `before`
  }
}
```

### Exact data pushed to `undoStack` when dragging across 5 cells
On `pointerup`, `commitStroke(toolName)` filters out any no-op cell (`entry.before !== entry.after`) and pushes **one grouped action object** onto `undoStack` (clearing `redoStack = []`):

```json
{
  "tool": "brush",
  "changes": [
    { "index": 18, "before": null,      "after": "#ff5c8a" },
    { "index": 19, "before": "#38bdf8", "after": "#ff5c8a" },
    { "index": 20, "before": null,      "after": "#ff5c8a" },
    { "index": 21, "before": null,      "after": "#ff5c8a" },
    { "index": 22, "before": "#facc15", "after": "#ff5c8a" }
  ]
}
```

- Because `touchCell()` checks `if (!activeStroke.has(index))` before storing `before`, moving back over cell `19` a second time during the same drag keeps its original `before: "#38bdf8"` intact — undoing the stroke restores `#38bdf8` exactly.

---

## README Question 02 — Replay Source, Speed Changes & Clear During Replay

> **Prompt:** *For the replay feature, are you reading from `undoStack` or a separate log? Show me what happens in your code if I change the speed or hit Clear Board while a replay is running.*

Replay reads directly from **`undoStack`** via `getUndoStack: () => hist.undoStack` inside `createReplayController()` (`js/replay.js`). Because `undoStack` stores every active stroke in chronological order (and excludes undone strokes), flattening `action.changes` from `undoStack` always replays the exact current artwork stroke by stroke.

### Changing speed mid-replay (`1×` / `2×` / `4×`)
Clicking a speed button calls `replayCtrl.setSpeed(btn.dataset.speed)`, which updates the closure variable `speed` immediately without restarting playback. Each `stepNext()` tick computes its delay dynamically from the latest `speed`:

```js
const delayMs = Math.max(12, Math.round(90 / speed));
timer = setTimeout(stepNext, delayMs);
```

So toggling from `1×` (`90 ms/px`) to `4×` (`23 ms/px`) speeds up on the very next pixel seamlessly.

### Hitting `Clear` while a replay is running (`handleClear()` in `js/main.js`)
```js
function handleClear() {
  if (replayCtrl.active) {
    replayCtrl.stop(false); // cancels pending setTimeout & unlocks grid WITHOUT restoring
  }
  gridState.fill(null);
  renderFullGrid();
  hist.clear();
  dom.progressFill.style.width = '0%';
  dom.replayLabel.textContent = 'CLEARED';
  persist();
  updateControls();
}
```

- `replayCtrl.stop(false)` calls `clearTimeout(timer)`, flips `isReplaying = false`, and re-enables editing without redrawing old pixels.
- The grid, `undoStack`, `redoStack`, and `localStorage` are wiped cleanly — **zero ghost pixels** ever appear after clearing.

---

## Deploying

Open `index.html` directly (works on `file://` with zero errors) or push to GitHub and deploy on **Vercel**, **Netlify**, or **GitHub Pages** with zero build step.
