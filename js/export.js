/* ============================================================
   js/export.js — Optional Bonus: Export 16x16 Artwork to PNG
   ============================================================ */
(function () {
  'use strict';

  const PR = (window.PixelReplay = window.PixelReplay || {});
  const SIZE = 16;

  function downloadPng(gridState, scale = 20) {
    const offscreen = document.createElement('canvas');
    offscreen.width = SIZE * scale;
    offscreen.height = SIZE * scale;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return false;

    for (let i = 0; i < gridState.length; i++) {
      const color = gridState[i];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect((i % SIZE) * scale, Math.floor(i / SIZE) * scale, scale, scale);
    }

    const link = document.createElement('a');
    link.download = 'pixelreplay-art.png';
    link.href = offscreen.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }

  PR.exporter = {
    downloadPng,
  };
})();
