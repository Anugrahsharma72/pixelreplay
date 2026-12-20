/* ============================================================
   js/replay.js — Time-Lapse Replay Engine (Reads undoStack)
   Supports live 1x / 2x / 4x speed switching & safe Clear/Stop.
   ============================================================ */
(function () {
  'use strict';

  const PR = (window.PixelReplay = window.PixelReplay || {});

  function createReplayController(options) {
    const {
      getUndoStack,
      onBlankGrid,
      onApplyCell,
      onRestoreAll,
      onProgress,
      onStateChange,
    } = options;

    let isReplaying = false;
    let speed = 1;
    let timer = null;

    function setSpeed(nextSpeed) {
      const parsed = Number(nextSpeed);
      if (parsed === 1 || parsed === 2 || parsed === 4) {
        speed = parsed;
      }
      if (onStateChange) onStateChange(isReplaying, speed);
    }

    function stop(restoreFull = true) {
      clearTimeout(timer);
      timer = null;
      if (!isReplaying) return;
      isReplaying = false;
      if (restoreFull && onRestoreAll) {
        onRestoreAll();
        if (onProgress) onProgress(100, 'DONE');
      } else if (onProgress) {
        onProgress(0, 'READY');
      }
      if (onStateChange) onStateChange(false, speed);
    }

    function start() {
      if (isReplaying) {
        stop(true);
        return;
      }
      const undoStack = getUndoStack();
      if (!undoStack || undoStack.length === 0) return;

      isReplaying = true;
      if (onBlankGrid) onBlankGrid();
      if (onProgress) onProgress(0, '0 PX');
      if (onStateChange) onStateChange(true, speed);

      // Flatten chronological pixel edits directly from undoStack
      const steps = [];
      for (const action of undoStack) {
        for (const ch of action.changes) {
          steps.push(ch);
        }
      }

      if (steps.length === 0) {
        stop(false);
        return;
      }

      let cursor = 0;

      function stepNext() {
        if (!isReplaying) return;
        if (cursor >= steps.length) {
          stop(false);
          if (onProgress) onProgress(100, 'DONE');
          return;
        }
        const ch = steps[cursor++];
        if (onApplyCell) onApplyCell(ch.index, ch.after);
        const pct = Math.round((cursor / steps.length) * 100);
        if (onProgress) onProgress(pct, `${cursor}/${steps.length} PX`);

        // Speed changes mid-replay take effect immediately on this very next tick!
        const delayMs = Math.max(12, Math.round(90 / speed));
        timer = setTimeout(stepNext, delayMs);
      }

      stepNext();
    }

    return {
      get active() {
        return isReplaying;
      },
      get speed() {
        return speed;
      },
      setSpeed,
      start,
      stop,
    };
  }

  PR.replay = {
    createReplayController,
  };
})();
