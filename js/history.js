/* ============================================================
   js/history.js — Branching Undo/Redo Stack & Stroke Grouping
   Tracks original `before` color once per cell via activeStroke Map.
   ============================================================ */
(function () {
  'use strict';

  const PR = (window.PixelReplay = window.PixelReplay || {});

  const SIZE = 16;
  const TOTAL = SIZE * SIZE;

  function createHistoryManager() {
    const undoStack = []; // each entry: { tool, changes: [{ index, before, after }] }
    let redoStack = [];
    let activeStroke = null; // Map(index -> { index, before, after })

    function beginStroke() {
      activeStroke = new Map();
    }

    // Record cell touch during a continuous drag WITHOUT overwriting original `before`
    function touchCell(index, beforeColor, afterColor) {
      if (!activeStroke) return;
      if (!activeStroke.has(index)) {
        activeStroke.set(index, {
          index,
          before: beforeColor,
          after: afterColor,
        });
      } else {
        activeStroke.get(index).after = afterColor;
      }
    }

    function recordAction(action) {
      undoStack.push(action);
      redoStack = []; // Clear redo branch on any new edit after undoing
    }

    function commitStroke(toolName) {
      if (!activeStroke) return null;
      const changes = Array.from(activeStroke.values()).filter(
        (entry) => entry.before !== entry.after
      );
      activeStroke = null;
      if (changes.length === 0) return null;
      const action = { tool: toolName, changes };
      recordAction(action);
      return action;
    }

    function cancelStroke() {
      activeStroke = null;
    }

    function undo() {
      if (undoStack.length === 0) return null;
      const action = undoStack.pop();
      redoStack.push(action);
      return action;
    }

    function redo() {
      if (redoStack.length === 0) return null;
      const action = redoStack.pop();
      undoStack.push(action);
      return action;
    }

    function clear() {
      undoStack.length = 0;
      redoStack = [];
      activeStroke = null;
    }

    function hydrate(nextUndo, nextRedo) {
      undoStack.length = 0;
      for (const act of nextUndo) undoStack.push(act);
      redoStack = nextRedo.slice();
      activeStroke = null;
    }

    return {
      SIZE,
      TOTAL,
      undoStack,
      get redoStack() {
        return redoStack;
      },
      beginStroke,
      touchCell,
      commitStroke,
      cancelStroke,
      recordAction,
      undo,
      redo,
      clear,
      hydrate,
    };
  }

  PR.history = {
    SIZE,
    TOTAL,
    createHistoryManager,
  };
})();
