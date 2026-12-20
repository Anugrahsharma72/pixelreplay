/* ============================================================
   js/main.js — Event-Delegated 16x16 Grid & Studio Controller
   Single pointer listener set on parent grid (not 256 listeners).
   ============================================================ */
(function () {
  'use strict';

  const PR = (window.PixelReplay = window.PixelReplay || {});
  const { history, storage, replay, exporter } = PR;

  const SIZE = history.SIZE;
  const TOTAL = history.TOTAL;
  const PALETTE = [
    '#14141d', '#ffffff', '#ff5c8a', '#f43f5e',
    '#fb923c', '#facc15', '#34d399', '#10b981',
    '#38bdf8', '#2563eb', '#818cf8', '#a855f7',
    '#92400e', '#9ca3af', '#475569', '#0f766e',
  ];

  const dom = {
    grid: document.getElementById('pixelGrid'),
    palette: document.getElementById('palette'),
    colorPicker: document.getElementById('colorPicker'),
    hexReadout: document.getElementById('hexReadout'),
    statusChip: document.getElementById('statusChip'),
    coordReadout: document.getElementById('coordReadout'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    replayBtn: document.getElementById('replayBtn'),
    exportBtn: document.getElementById('exportBtn'),
    clearBtn: document.getElementById('clearBtn'),
    undoCount: document.getElementById('undoCount'),
    redoCount: document.getElementById('redoCount'),
    replayLabel: document.getElementById('replayLabel'),
    progressFill: document.getElementById('progressFill'),
  };

  const gridState = new Array(TOTAL).fill(null); // null = transparent checkerboard
  const cells = [];
  const hist = history.createHistoryManager();

  let currentTool = 'brush';
  let currentColor = '#ff5c8a';
  let isDrawing = false;

  const replayCtrl = replay.createReplayController({
    getUndoStack: () => hist.undoStack,
    onBlankGrid() {
      gridState.fill(null);
      renderFullGrid();
    },
    onApplyCell(index, color) {
      paintCell(index, color);
    },
    onRestoreAll() {
      gridState.fill(null);
      for (const act of hist.undoStack) {
        applyChanges(act.changes, 'after');
      }
    },
    onProgress(pct, label) {
      dom.progressFill.style.width = `${pct}%`;
      dom.replayLabel.textContent = label;
    },
    onStateChange() {
      updateControls();
    },
  });

  function buildGrid() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < TOTAL; i++) {
      const r = Math.floor(i / SIZE);
      const c = i % SIZE;
      const cell = document.createElement('div');
      cell.className = `cell${(r + c) % 2 === 1 ? ' is-alt' : ''}`;
      cell.dataset.index = String(i);
      cell.setAttribute('role', 'gridcell');
      frag.appendChild(cell);
      cells.push(cell);
    }
    dom.grid.appendChild(frag);
  }

  function buildPalette() {
    for (const hex of PALETTE) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch${hex === currentColor ? ' is-active' : ''}`;
      btn.style.backgroundColor = hex;
      btn.dataset.color = hex;
      btn.setAttribute('aria-label', `Color ${hex}`);
      btn.addEventListener('click', () => setColor(hex));
      dom.palette.appendChild(btn);
    }
  }

  function paintCell(index, color) {
    gridState[index] = color;
    cells[index].style.backgroundColor = color || '';
  }

  function renderFullGrid() {
    for (let i = 0; i < TOTAL; i++) {
      cells[i].style.backgroundColor = gridState[i] || '';
    }
  }

  function applyChanges(changes, direction) {
    for (const ch of changes) {
      paintCell(ch.index, direction === 'after' ? ch.after : ch.before);
    }
  }

  function persist() {
    storage.saveState(gridState, hist.undoStack, hist.redoStack);
  }

  function setColor(hex) {
    const clean = storage.sanitizeColor(hex);
    if (!clean) return;
    currentColor = clean;
    dom.colorPicker.value = clean;
    dom.hexReadout.textContent = clean.toUpperCase();
    dom.palette.querySelectorAll('.swatch').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.color.toLowerCase() === clean);
    });
    if (currentTool === 'eraser') setTool('brush');
  }

  function setTool(nextTool) {
    currentTool = nextTool;
    document.querySelectorAll('.tool-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tool === nextTool);
    });
    updateControls();
  }

  function updateControls() {
    const locked = replayCtrl.active;
    dom.undoBtn.disabled = locked || hist.undoStack.length === 0;
    dom.redoBtn.disabled = locked || hist.redoStack.length === 0;
    dom.replayBtn.disabled = !locked && hist.undoStack.length === 0;
    dom.replayBtn.textContent = locked ? '■ STOP' : '► REPLAY';
    dom.replayBtn.classList.toggle('is-playing', locked);
    dom.grid.classList.toggle('is-locked', locked);
    dom.undoCount.textContent = String(hist.undoStack.length);
    dom.redoCount.textContent = String(hist.redoStack.length);
    dom.statusChip.textContent = locked ? `REPLAY ${replayCtrl.speed}X` : currentTool.toUpperCase();
  }

  function paintDuringStroke(index) {
    const before = gridState[index];
    const after = currentTool === 'eraser' ? null : currentColor;
    hist.touchCell(index, before, after);
    paintCell(index, after);
  }

  function finishStroke() {
    if (!isDrawing) return;
    isDrawing = false;
    const action = hist.commitStroke(currentTool);
    if (action) {
      persist();
      updateControls();
    }
  }

  // Optional bonus: Flood Fill (BFS) grouped as a single undoable stroke
  function floodFill(startIndex) {
    const targetColor = gridState[startIndex];
    const replacement = currentColor;
    if (targetColor === replacement) return;

    const queue = [startIndex];
    const visited = new Set([startIndex]);
    const changes = [];

    while (queue.length > 0) {
      const idx = queue.shift();
      if (gridState[idx] !== targetColor) continue;
      changes.push({ index: idx, before: targetColor, after: replacement });
      paintCell(idx, replacement);

      const r = Math.floor(idx / SIZE);
      const c = idx % SIZE;
      if (r > 0 && !visited.has(idx - SIZE)) { visited.add(idx - SIZE); queue.push(idx - SIZE); }
      if (r < SIZE - 1 && !visited.has(idx + SIZE)) { visited.add(idx + SIZE); queue.push(idx + SIZE); }
      if (c > 0 && !visited.has(idx - 1)) { visited.add(idx - 1); queue.push(idx - 1); }
      if (c < SIZE - 1 && !visited.has(idx + 1)) { visited.add(idx + 1); queue.push(idx + 1); }
    }

    if (changes.length > 0) {
      hist.recordAction({ tool: 'fill', changes });
      persist();
      updateControls();
    }
  }

  function handleUndo() {
    if (replayCtrl.active) return;
    const action = hist.undo();
    if (!action) return;
    applyChanges(action.changes, 'before');
    persist();
    updateControls();
  }

  function handleRedo() {
    if (replayCtrl.active) return;
    const action = hist.redo();
    if (!action) return;
    applyChanges(action.changes, 'after');
    persist();
    updateControls();
  }

  function handleClear() {
    // Safely cancels any running replay so zero ghost pixels get painted
    if (replayCtrl.active) {
      replayCtrl.stop(false);
    }
    gridState.fill(null);
    renderFullGrid();
    hist.clear();
    dom.progressFill.style.width = '0%';
    dom.replayLabel.textContent = 'CLEARED';
    persist();
    updateControls();
  }

  function cellIndexFromEvent(evt) {
    const el = document.elementFromPoint(evt.clientX, evt.clientY);
    if (!el || !el.classList.contains('cell')) return -1;
    const idx = Number(el.dataset.index);
    return Number.isInteger(idx) && idx >= 0 && idx < TOTAL ? idx : -1;
  }

  function bindEvents() {
    // Single delegated pointer listeners on parent #pixelGrid (zero 256 listeners!)
    dom.grid.addEventListener('pointerdown', (evt) => {
      if (replayCtrl.active || (evt.button !== 0 && evt.pointerType === 'mouse')) return;
      const idx = cellIndexFromEvent(evt);
      if (idx < 0) return;
      evt.preventDefault();

      if (currentTool === 'fill') {
        floodFill(idx);
        return;
      }

      isDrawing = true;
      hist.beginStroke();
      paintDuringStroke(idx);
    });

    dom.grid.addEventListener('pointermove', (evt) => {
      const idx = cellIndexFromEvent(evt);
      if (idx >= 0) {
        dom.coordReadout.textContent = `X${(idx % SIZE) + 1} Y${Math.floor(idx / SIZE) + 1}`;
      }
      if (isDrawing && !replayCtrl.active && idx >= 0) {
        paintDuringStroke(idx);
      }
    });

    dom.grid.addEventListener('pointerleave', () => {
      dom.coordReadout.textContent = 'XY --';
    });

    // Global release so dragging off the grid never leaves pointer stuck down
    window.addEventListener('pointerup', finishStroke);
    window.addEventListener('pointercancel', finishStroke);
    window.addEventListener('blur', finishStroke);

    document.querySelectorAll('.tool-btn').forEach((btn) => {
      btn.addEventListener('click', () => setTool(btn.dataset.tool));
    });

    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        replayCtrl.setSpeed(btn.dataset.speed);
        document.querySelectorAll('.speed-btn').forEach((x) => {
          x.classList.toggle('is-active', x === btn);
        });
      });
    });

    dom.colorPicker.addEventListener('input', () => setColor(dom.colorPicker.value));
    dom.undoBtn.addEventListener('click', handleUndo);
    dom.redoBtn.addEventListener('click', handleRedo);
    dom.replayBtn.addEventListener('click', () => replayCtrl.start());
    dom.exportBtn.addEventListener('click', () => exporter.downloadPng(gridState, 20));
    dom.clearBtn.addEventListener('click', handleClear);

    window.addEventListener('keydown', (evt) => {
      const tag = evt.target && evt.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === 'z' && !evt.shiftKey) {
        evt.preventDefault();
        handleUndo();
      } else if (
        (evt.ctrlKey || evt.metaKey) &&
        (evt.key.toLowerCase() === 'y' || (evt.shiftKey && evt.key.toLowerCase() === 'z'))
      ) {
        evt.preventDefault();
        handleRedo();
      } else if (!replayCtrl.active && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        const k = evt.key.toLowerCase();
        if (k === 'b') setTool('brush');
        else if (k === 'e') setTool('eraser');
        else if (k === 'g') setTool('fill');
      }
    });

    window.addEventListener('beforeunload', () => {
      replayCtrl.stop(false);
    });
  }

  function seedStarterHeart() {
    const heart = [
      [4,5],[4,6],[4,9],[4,10],
      [5,4],[5,5],[5,6],[5,7],[5,8],[5,9],[5,10],[5,11],
      [6,4],[6,5],[6,6],[6,7],[6,8],[6,9],[6,10],[6,11],
      [7,4],[7,5],[7,6],[7,7],[7,8],[7,9],[7,10],[7,11],
      [8,5],[8,6],[8,7],[8,8],[8,9],[8,10],
      [9,6],[9,7],[9,8],[9,9],
      [10,7],[10,8],
    ];
    const changes = heart.map(([r, c]) => ({
      index: r * SIZE + c,
      before: null,
      after: '#ff5c8a',
    }));
    applyChanges(changes, 'after');
    hist.recordAction({ tool: 'brush', changes });
    persist();
  }

  function init() {
    buildGrid();
    buildPalette();
    bindEvents();

    const saved = storage.loadState();
    if (saved) {
      for (let i = 0; i < TOTAL; i++) {
        gridState[i] = saved.grid[i];
      }
      renderFullGrid();
      hist.hydrate(saved.undoStack, saved.redoStack);
    } else {
      seedStarterHeart();
    }

    updateControls();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
