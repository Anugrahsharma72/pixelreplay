/* ============================================================
   js/storage.js — Hardened localStorage Auto-Save & Restore
   ============================================================ */
(function () {
  'use strict';

  const PR = (window.PixelReplay = window.PixelReplay || {});
  const TOTAL = 16 * 16;
  const STORAGE_KEY = 'pixelreplay_state_v1';
  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const VALID_TOOLS = new Set(['brush', 'eraser', 'fill']);
  const MAX_ACTIONS = 1500;

  function sanitizeColor(val) {
    if (val === null) return null;
    if (typeof val === 'string' && HEX_RE.test(val)) return val.toLowerCase();
    return null;
  }

  function sanitizeStack(rawStack) {
    if (!Array.isArray(rawStack)) return [];
    const clean = [];
    for (const act of rawStack.slice(-MAX_ACTIONS)) {
      if (!act || typeof act !== 'object' || !Array.isArray(act.changes)) continue;
      const tool = VALID_TOOLS.has(act.tool) ? act.tool : 'brush';
      const changes = [];
      for (const ch of act.changes) {
        if (!ch || typeof ch !== 'object') continue;
        const idx = ch.index;
        if (!Number.isInteger(idx) || idx < 0 || idx >= TOTAL) continue;
        const before = sanitizeColor(ch.before);
        const after = sanitizeColor(ch.after);
        if (before === after) continue;
        changes.push({ index: idx, before, after });
      }
      if (changes.length > 0) clean.push({ tool, changes });
    }
    return clean;
  }

  function saveState(gridState, undoStack, redoStack) {
    try {
      const payload = {
        version: 1,
        grid: gridState.map(sanitizeColor),
        undoStack,
        redoStack,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.grid)) {
        return null;
      }
      if (parsed.grid.length !== TOTAL) return null;
      return {
        grid: parsed.grid.map(sanitizeColor),
        undoStack: sanitizeStack(parsed.undoStack),
        redoStack: sanitizeStack(parsed.redoStack),
      };
    } catch (_err) {
      return null;
    }
  }

  PR.storage = {
    STORAGE_KEY,
    sanitizeColor,
    saveState,
    loadState,
  };
})();
