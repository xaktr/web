import React, { useEffect, useRef } from 'react';

export const SONAR_TARGETS = [
  {
    id: 'ghost-net',
    label: 'GHOST_NET',
    confidence: '95.4%',
    channel: 'STARBOARD',
    baseY: 110,
    offsetX: 148,
    w: 42,
    h: 28,
    shadowW: 84,
    slantRange: '18.4 m',
    shadowHeight: '1.4 m',
    geo: '12°58\'24.8"N, 80°15\'09.2"E',
    verdict: 'CONFIRMED DEBRIS',
    rejected: false,
    note: 'Tangled polypropylene net cluster with distinct elongated acoustic shadow.'
  },
  {
    id: 'submerged-drum',
    label: 'METAL_DRUM',
    confidence: '91.8%',
    channel: 'PORT',
    baseY: 315,
    offsetX: -185,
    w: 28,
    h: 22,
    shadowW: 58,
    slantRange: '15.2 m',
    shadowHeight: '0.9 m',
    geo: '12°58\'25.4"N, 80°15\'08.6"E',
    verdict: 'CONFIRMED ANOMALY',
    rejected: false,
    note: 'High specular backscatter return and crisp cylindrical shadow cast port-side.'
  },
  {
    id: 'rock-clutter',
    label: 'ROCK_CLUTTER',
    confidence: '18.0%',
    channel: 'STARBOARD',
    baseY: 475,
    offsetX: 78,
    w: 32,
    h: 20,
    shadowW: 8,
    slantRange: '9.6 m',
    shadowHeight: '0.1 m',
    geo: '12°58\'26.1"N, 80°15\'09.0"E',
    verdict: 'FILTERED (LOW SHADOW)',
    rejected: true,
    note: 'Flat benthic rock patch rejected by Stage 04 highlight-to-shadow ratio physics check.'
  }
];

export default function SonarWaterfall({
  viewMode = 'detection',
  simActive = true,
  speed = 1,
  gain = 1,
  showShadows = true,
  selectedTargetId = 'ghost-net',
  onSelectTarget,
  onPingUpdate,
  heightPx = 310
}) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const hoverRef = useRef({ active: false, x: 0, y: 0 });
  const screenTargetsRef = useRef([]);

  const propsRef = useRef({
    viewMode,
    simActive,
    speed,
    gain,
    showShadows,
    selectedTargetId,
    onSelectTarget,
    onPingUpdate
  });

  useEffect(() => {
    propsRef.current = {
      viewMode,
      simActive,
      speed,
      gain,
      showShadows,
      selectedTargetId,
      onSelectTarget,
      onPingUpdate
    };
  }, [viewMode, simActive, speed, gain, showShadows, selectedTargetId, onSelectTarget, onPingUpdate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });

    const width = 820;
    const height = 310;
    const texHeight = 600;
    canvas.width = width;
    canvas.height = height;

    const midX = width / 2;
    const nadirWidth = 46;
    const portWidth = midX - nadirWidth / 2;

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = texHeight;
    const offCtx = offscreen.getContext('2d');

    const imgData = offCtx.createImageData(width, texHeight);
    const data = imgData.data;

    let seed = 42;
    const pseudoRandom = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let y = 0; y < texHeight; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const distFromCenter = Math.abs(x - midX);

        if (distFromCenter < nadirWidth / 2) {
          const n = pseudoRandom() * 12;
          data[idx] = 8 + n;
          data[idx + 1] = 11 + n;
          data[idx + 2] = 16 + n;
          data[idx + 3] = 255;
          continue;
        }

        const swathRange = (distFromCenter - nadirWidth / 2) / portWidth;
        const falloff = Math.max(0.2, 1.0 - Math.pow(swathRange, 1.25) * 0.62);
        const ripple = Math.sin(x * 0.075 + y * 0.04 + Math.sin(x * 0.015) * 2.5) * 15;
        const noise = pseudoRandom() * 255;

        if (viewMode === 'raw') {
          const intensity = Math.min(255, (noise * 0.62 + ripple) * falloff * gain);
          data[idx] = Math.min(255, intensity * 0.94);
          data[idx + 1] = Math.min(255, intensity * 0.72);
          data[idx + 2] = Math.min(255, intensity * 0.42);
        } else if (viewMode === 'clahe') {
          const smoothed = (noise * 0.3 + 82 + ripple * 1.45) * falloff * gain;
          const intensity = Math.min(255, Math.pow(smoothed / 255, 0.76) * 255);
          data[idx] = Math.min(255, intensity * 0.56);
          data[idx + 1] = Math.min(255, intensity * 0.78);
          data[idx + 2] = Math.min(255, intensity * 0.92);
        } else {
          // Cascaded AI: crisp ocean-slate acoustic palette
          const smoothed = (noise * 0.34 + 76 + ripple * 1.2) * falloff * gain;
          const intensity = Math.min(255, Math.pow(smoothed / 255, 0.8) * 255);
          data[idx] = Math.min(255, intensity * 0.48);
          data[idx + 1] = Math.min(255, intensity * 0.74);
          data[idx + 2] = Math.min(255, intensity * 0.90);
        }

        data[idx + 3] = 255;
      }
    }

    offCtx.putImageData(imgData, 0, 0);

    SONAR_TARGETS.forEach((t) => {
      const tx = midX + t.offsetX;
      const ty = t.baseY;
      const isStarboard = t.offsetX > 0;

      offCtx.fillStyle = 'rgba(3, 5, 8, 0.95)';
      offCtx.beginPath();
      if (isStarboard) {
        offCtx.moveTo(tx + t.w, ty);
        offCtx.lineTo(tx + t.w + t.shadowW, ty - 4);
        offCtx.lineTo(tx + t.w + t.shadowW + 10, ty + t.h + 7);
        offCtx.lineTo(tx + t.w, ty + t.h);
      } else {
        offCtx.moveTo(tx, ty);
        offCtx.lineTo(tx - t.shadowW, ty - 4);
        offCtx.lineTo(tx - t.shadowW - 10, ty + t.h + 7);
        offCtx.lineTo(tx, ty + t.h);
      }
      offCtx.closePath();
      offCtx.fill();

      const grad = offCtx.createLinearGradient(tx, ty, tx + t.w, ty);
      if (viewMode === 'raw') {
        grad.addColorStop(0, '#ffdca8');
        grad.addColorStop(1, '#f0a850');
      } else {
        grad.addColorStop(0, '#f8fafc');
        grad.addColorStop(1, '#38bdf8');
      }
      offCtx.fillStyle = grad;
      offCtx.beginPath();
      offCtx.roundRect(tx, ty, t.w, t.h, 3);
      offCtx.fill();

      if (t.id === 'ghost-net') {
        offCtx.strokeStyle = 'rgba(10, 18, 28, 0.6)';
        offCtx.lineWidth = 1.4;
        offCtx.beginPath();
        offCtx.moveTo(tx + 5, ty + 4);
        offCtx.lineTo(tx + t.w - 5, ty + t.h - 4);
        offCtx.moveTo(tx + t.w - 5, ty + 4);
        offCtx.lineTo(tx + 5, ty + t.h - 4);
        offCtx.stroke();
      }
    });

    let scrollY = 0;
    let pingCounter = 1482;
    let lastTime = performance.now();
    let lastTelemetryPush = 0;
    let isRunning = true;

    const drawFrame = (time) => {
      if (!isRunning) return;

      const dt = Math.min(0.05, (time - lastTime) / 1000);
      lastTime = time;

      const {
        viewMode: mode,
        simActive: active,
        speed: spd,
        showShadows: drawShadows,
        selectedTargetId: selectedId,
        onPingUpdate: notifyPing
      } = propsRef.current;

      if (active) {
        scrollY = (scrollY + dt * 40 * spd) % texHeight;
        pingCounter += dt * 14 * spd;

        if (time - lastTelemetryPush > 450) {
          lastTelemetryPush = time;
          const p = Math.floor(pingCounter);
          const r = +(18.0 + Math.sin(time / 1400) * 1.4).toFixed(1);
          if (notifyPing) notifyPing(p, r);
        }
      }

      const sy = Math.floor(scrollY);
      const remainingH = texHeight - sy;

      if (remainingH >= height) {
        ctx.drawImage(offscreen, 0, sy, width, height, 0, 0, width, height);
      } else {
        ctx.drawImage(offscreen, 0, sy, width, remainingH, 0, 0, width, remainingH);
        ctx.drawImage(offscreen, 0, 0, width, height - remainingH, 0, remainingH, width, height - remainingH);
      }

      const visibleBoxes = [];

      SONAR_TARGETS.forEach((t) => {
        let screenY = t.baseY - sy;
        if (screenY < -60) screenY += texHeight;
        if (screenY < -45 || screenY > height + 40) return;

        const tx = midX + t.offsetX;
        const isStarboard = t.offsetX > 0;
        const pad = 7;
        const boxX = isStarboard ? tx - pad : tx - t.shadowW - pad;
        const boxY = screenY - pad;
        const boxW = t.w + t.shadowW + pad * 2;
        const boxH = t.h + pad * 2;

        visibleBoxes.push({ id: t.id, x: boxX, y: boxY, w: boxW, h: boxH });
        const isSelected = selectedId === t.id;

        if (mode === 'detection') {
          if (t.rejected) {
            ctx.strokeStyle = isSelected ? '#FF5232' : 'rgba(180, 190, 205, 0.5)';
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = isSelected ? 2 : 1;
            ctx.strokeRect(boxX, boxY, boxW, boxH);
            ctx.setLineDash([]);

            ctx.fillStyle = 'rgba(11, 14, 18, 0.9)';
            ctx.fillRect(boxX, boxY - 17, 170, 16);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '500 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('REJECTED · LOW SHADOW', boxX + 5, boxY - 5);
          } else {
            const boxColor = isSelected ? '#FF5232' : '#38BDF8';
            ctx.strokeStyle = boxColor;
            ctx.lineWidth = isSelected ? 2 : 1.4;
            ctx.strokeRect(boxX, boxY, boxW, boxH);

            const c = 8;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(boxX, boxY + c); ctx.lineTo(boxX, boxY); ctx.lineTo(boxX + c, boxY);
            ctx.moveTo(boxX + boxW - c, boxY); ctx.lineTo(boxX + boxW, boxY); ctx.lineTo(boxX + boxW, boxY + c);
            ctx.moveTo(boxX, boxY + boxH - c); ctx.lineTo(boxX, boxY + boxH); ctx.lineTo(boxX + c, boxY + boxH);
            ctx.moveTo(boxX + boxW - c, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH); ctx.lineTo(boxX + boxW, boxY + boxH - c);
            ctx.stroke();

            ctx.fillStyle = boxColor;
            ctx.fillRect(boxX, boxY - 19, 168, 18);
            ctx.fillStyle = '#090D12';
            ctx.font = '600 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`${t.label} · ${t.confidence}`, boxX + 6, boxY - 6);

            if (drawShadows) {
              ctx.fillStyle = 'rgba(9, 13, 18, 0.9)';
              ctx.fillRect(boxX, boxY + boxH + 3, 174, 17);
              ctx.fillStyle = '#bae6fd';
              ctx.font = '500 8.5px "JetBrains Mono", monospace';
              ctx.fillText(`SHADOW H: ${t.shadowHeight} · R: ${t.slantRange}`, boxX + 5, boxY + boxH + 14);
            }
          }
        }
      });

      screenTargetsRef.current = visibleBoxes;

      ctx.strokeStyle = 'rgba(255, 82, 50, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, height);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(midX - 105, 0); ctx.lineTo(midX - 105, height);
      ctx.moveTo(midX - 210, 0); ctx.lineTo(midX - 210, height);
      ctx.moveTo(midX + 105, 0); ctx.lineTo(midX + 105, height);
      ctx.moveTo(midX + 210, 0); ctx.lineTo(midX + 210, height);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#11161D';
      ctx.fillRect(midX - 62, 6, 124, 17);
      ctx.strokeStyle = '#FF5232';
      ctx.lineWidth = 1;
      ctx.strokeRect(midX - 62, 6, 124, 17);

      ctx.fillStyle = '#FF5232';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NADIR WATER COLUMN', midX, 18);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('◀ PORT [-25.0m]', 12, 18);

      ctx.textAlign = 'right';
      ctx.fillText('STARBOARD [+25.0m] ▶', width - 12, 18);

      const hv = hoverRef.current;
      if (hv.active) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hv.x, 26); ctx.lineTo(hv.x, height - 20);
        ctx.moveTo(0, hv.y); ctx.lineTo(width, hv.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const signedRange = (((hv.x - midX) / portWidth) * 25).toFixed(1);
        const label = `${Number(signedRange) >= 0 ? '+' : ''}${signedRange}m`;
        const tipX = Math.min(width - 68, Math.max(8, hv.x + 8));
        const tipY = Math.max(36, hv.y - 8);
        ctx.fillStyle = 'rgba(11, 14, 18, 0.92)';
        ctx.fillRect(tipX, tipY - 14, 58, 16);
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(label, tipX + 6, tipY - 3);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 8.5px "JetBrains Mono", monospace';
      ctx.fillText(`SWATH: 50.0m · 455 kHz · PING: #${Math.floor(pingCounter)}`, 12, height - 8);

      ctx.textAlign = 'right';
      const modeNames = {
        raw: 'RAW .XTF BACKSCATTER',
        clahe: 'LEE + CLAHE EQUALIZED',
        detection: 'YOLO26n INT8 + ATTENTION U-NET'
      };
      ctx.fillText(modeNames[mode] || '', width - 12, height - 8);

      if (active) {
        ctx.strokeStyle = mode === 'raw' ? 'rgba(240, 168, 80, 0.8)' : 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(width, 2);
        ctx.stroke();
      }
    };

    let isVisible = true;
    let isPageVisible = !document.hidden;
    let looping = false;

    const render = (time) => {
      if (!isRunning || !looping) return;
      drawFrame(time);
      animRef.current = requestAnimationFrame(render);
    };

    const syncLoop = () => {
      const shouldRun = isRunning && isVisible && isPageVisible;
      if (shouldRun && !looping) {
        looping = true;
        lastTime = performance.now();
        animRef.current = requestAnimationFrame(render);
      } else if (!shouldRun && looping) {
        looping = false;
        if (animRef.current) {
          cancelAnimationFrame(animRef.current);
          animRef.current = null;
        }
      }
    };

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          isVisible = entry.isIntersecting;
          syncLoop();
        })
      : null;
    if (io) io.observe(canvas);

    const onVisibility = () => {
      isPageVisible = !document.hidden;
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Paint frame 0 synchronously for instant View Transition snapshots
    drawFrame(performance.now());
    syncLoop();

    return () => {
      isRunning = false;
      looping = false;
      document.removeEventListener('visibilitychange', onVisibility);
      if (io) io.disconnect();
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [viewMode, gain]);

  const toCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const handleMouseMove = (e) => {
    const pos = toCanvasCoords(e);
    hoverRef.current = { active: true, ...pos };
  };

  const handleMouseLeave = () => {
    hoverRef.current.active = false;
  };

  const handleClick = (e) => {
    const pos = toCanvasCoords(e);
    const hit = screenTargetsRef.current.find(
      (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h
    );
    if (hit && onSelectTarget) {
      onSelectTarget(hit.id);
    }
  };

  return (
    <div className="sonar-canvas-wrap">
      <canvas
        ref={canvasRef}
        className="sonar-waterfall-canvas"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        style={{
          width: '100%',
          height: `${heightPx}px`,
          display: 'block',
          borderRadius: '8px',
          background: '#090D12',
          cursor: 'crosshair'
        }}
      />
    </div>
  );
}
