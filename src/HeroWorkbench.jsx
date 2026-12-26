import React, { useEffect, useRef } from 'react';

/**
 * HeroWorkbench: Full-bleed borderless interactive acoustic contour & ripple canvas.
 * Gently bends contour waves toward the cursor and emits crisp ripples on click.
 */
export default function HeroWorkbench({ theme, mode = 'waves', externalPulseRef }) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    theme,
    mode,
    modeBlend: mode === 'dots' ? 1 : 0, // 0 = waves, 1 = dots
    pointerX: 0.72,
    pointerY: 0.45,
    smoothX: 0.72,
    smoothY: 0.45,
    ripples: []
  });

  useEffect(() => {
    stateRef.current.theme = theme;
  }, [theme]);

  useEffect(() => {
    stateRef.current.mode = mode;
  }, [mode]);

  useEffect(() => {
    if (externalPulseRef) {
      externalPulseRef.current = (nx, ny) => {
        stateRef.current.ripples.push({
          x: nx,
          y: ny,
          t: performance.now()
        });
        if (stateRef.current.ripples.length > 5) {
          stateRef.current.ripples.shift();
        }
      };
    }
  }, [externalPulseRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId = null;
    let width = 0;
    let height = 0;
    let cachedRect = null;
    let lastNow = performance.now();
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let running = false;

    const updateRect = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      cachedRect = parent.getBoundingClientRect();
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      cachedRect = rect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', updateRect, { passive: true });

    const onWindowPointerMove = (e) => {
      if (!cachedRect) return;
      if (e.clientY < cachedRect.top || e.clientY > cachedRect.bottom) return;
      const nx = Math.min(1, Math.max(0, (e.clientX - cachedRect.left) / cachedRect.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - cachedRect.top) / cachedRect.height));
      stateRef.current.pointerX = nx;
      stateRef.current.pointerY = ny;
    };

    window.addEventListener('mousemove', onWindowPointerMove, { passive: true });

    const drawFrame = (now) => {
      if (!width || !height) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const smoothFactor = 1 - Math.exp(-8 * dt);

      const s = stateRef.current;
      s.smoothX += (s.pointerX - s.smoothX) * smoothFactor;
      s.smoothY += (s.pointerY - s.smoothY) * smoothFactor;

      const targetBlend = s.mode === 'dots' ? 1 : 0;
      const blendFactor = 1 - Math.exp(-9 * dt);
      s.modeBlend += (targetBlend - s.modeBlend) * blendFactor;
      if (Math.abs(targetBlend - s.modeBlend) < 0.002) {
        s.modeBlend = targetBlend;
      }

      s.ripples = s.ripples.filter((r) => now - r.t < 2400);

      const isDark = s.theme === 'dark';
      const accent = isDark ? '#FF5232' : '#E63E21';
      const lineStroke = isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(17, 17, 17, 0.07)';
      const activeStroke = isDark ? 'rgba(255, 82, 50, 0.34)' : 'rgba(230, 62, 33, 0.28)';
      const dotBase = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(17, 17, 17, 0.14)';

      ctx.clearRect(0, 0, width, height);

      const px = s.smoothX * width;
      const py = s.smoothY * height;
      const tSec = now * 0.0007;
      const wavesAlpha = 1 - s.modeBlend;
      const dotsAlpha = s.modeBlend;
      const rippleCount = s.ripples.length;

      if (wavesAlpha > 0.005) {
        // Flowing bathymetric / acoustic contour lines (crossfades smoothly with lattice)
        ctx.save();
        ctx.globalAlpha = wavesAlpha;
        const lineCount = 14;
        const startY = height * 0.22;
        const endY = height * 0.92;
        const stepY = (endY - startY) / (lineCount - 1);
        const driftY = s.modeBlend * -14;

        for (let i = 0; i < lineCount; i++) {
          const baseY = startY + i * stepY + driftY;
          const dy = baseY - py;
          const dySq = dy * dy;
          const nearPointer = Math.max(0, 1 - Math.abs(dy) / 140);

          ctx.beginPath();
          const segments = 64;
          for (let j = 0; j <= segments; j++) {
            const x = (j / segments) * width;
            const dx = x - px;
            const pull = Math.exp(-(dx * dx + dySq) / 22000) * (-dy) * 0.35;

            let rippleOffset = 0;
            for (let k = 0; k < rippleCount; k++) {
              const rp = s.ripples[k];
              const age = (now - rp.t) / 1000;
              const rx = x - rp.x * width;
              const ry = baseY - rp.y * height;
              const waveFront = age * 260;
              const rDist = Math.sqrt(rx * rx + ry * ry);
              const band = Math.abs(rDist - waveFront);
              if (band < 70) {
                rippleOffset += Math.sin(((rDist - waveFront) / 70) * Math.PI) * 14 * Math.max(0, 1 - age / 2.2);
              }
            }

            const ambient =
              Math.sin(x * 0.006 + tSec + i * 0.45) * 10 +
              Math.cos(x * 0.012 - tSec * 0.8 + i * 0.2) * 5;

            const y = baseY + ambient + pull + rippleOffset;
            if (j === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          ctx.strokeStyle = nearPointer > 0.35 ? activeStroke : lineStroke;
          ctx.lineWidth = nearPointer > 0.35 ? 1.25 : 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (dotsAlpha > 0.005) {
        // Batched dot lattice: 2 fill calls per frame, scales & fades in cleanly
        const spacing = 34;
        const scaleIn = 0.45 + 0.55 * dotsAlpha;
        const baseDots = new Path2D();
        const activeDots = new Path2D();

        for (let x = spacing * 0.5; x < width; x += spacing) {
          const dx = x - px;
          const dxSq = dx * dx;
          for (let y = spacing * 0.5; y < height; y += spacing) {
            const dy = y - py;
            const distSq = dxSq + dy * dy;
            const proximity = distSq < 32400 ? Math.max(0, 1 - Math.sqrt(distSq) / 180) : 0;

            let wave = 0;
            for (let k = 0; k < rippleCount; k++) {
              const rp = s.ripples[k];
              const age = (now - rp.t) / 1000;
              const rx = x - rp.x * width;
              const ry = y - rp.y * height;
              const rDist = Math.sqrt(rx * rx + ry * ry);
              const band = Math.abs(rDist - age * 260);
              if (band < 55) {
                wave += (1 - band / 55) * Math.max(0, 1 - age / 2.2);
              }
            }

            const r = (1.1 + proximity * 1.8 + wave * 2.6) * scaleIn;
            const targetPath = wave > 0.22 || proximity > 0.55 ? activeDots : baseDots;
            targetPath.moveTo(x + r, y);
            targetPath.arc(x, y, r, 0, Math.PI * 2);
          }
        }

        ctx.save();
        ctx.globalAlpha = dotsAlpha;
        ctx.fillStyle = dotBase;
        ctx.fill(baseDots);
        ctx.globalAlpha = dotsAlpha * 0.75;
        ctx.fillStyle = accent;
        ctx.fill(activeDots);
        ctx.restore();
      }

      // Draw crisp click ripple rings
      for (let i = 0; i < s.ripples.length; i++) {
        const rp = s.ripples[i];
        const age = (now - rp.t) / 1000;
        const alpha = Math.max(0, 0.55 - age * 0.24);
        ctx.beginPath();
        ctx.arc(rp.x * width, rp.y * height, age * 260, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    const render = (now) => {
      if (!running) return;
      drawFrame(now);
      animId = requestAnimationFrame(render);
    };

    const syncLoop = () => {
      const shouldRun = isVisible && isPageVisible;
      if (shouldRun && !running) {
        running = true;
        lastNow = performance.now();
        animId = requestAnimationFrame(render);
      } else if (!shouldRun && running) {
        running = false;
        if (animId) {
          cancelAnimationFrame(animId);
          animId = null;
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
      running = false;
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', updateRect);
      window.removeEventListener('mousemove', onWindowPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      if (io) io.disconnect();
      if (animId) cancelAnimationFrame(animId);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-bg-canvas" aria-hidden="true" />;
}
