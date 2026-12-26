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

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onWindowPointerMove = (e) => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      stateRef.current.pointerX = nx;
      stateRef.current.pointerY = ny;
    };

    window.addEventListener('mousemove', onWindowPointerMove, { passive: true });

    const drawFrame = (now) => {
      if (!width || !height) return;

      const s = stateRef.current;
      s.smoothX += (s.pointerX - s.smoothX) * 0.08;
      s.smoothY += (s.pointerY - s.smoothY) * 0.08;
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

      if (s.mode === 'waves') {
        // Flowing bathymetric / acoustic contour lines
        const lineCount = 14;
        const startY = height * 0.22;
        const endY = height * 0.92;
        const stepY = (endY - startY) / (lineCount - 1);

        for (let i = 0; i < lineCount; i++) {
          const baseY = startY + i * stepY;
          const distRow = Math.abs(py - baseY);
          const nearPointer = Math.max(0, 1 - distRow / 140);

          ctx.beginPath();
          const segments = 64;
          for (let j = 0; j <= segments; j++) {
            const x = (j / segments) * width;
            const dx = x - px;
            const dy = baseY - py;
            const dist = Math.hypot(dx, dy);
            const pull = Math.exp(-(dist * dist) / 22000) * (py - baseY) * 0.35;

            let rippleOffset = 0;
            for (let k = 0; k < s.ripples.length; k++) {
              const rp = s.ripples[k];
              const age = (now - rp.t) / 1000;
              const rDist = Math.hypot(x - rp.x * width, baseY - rp.y * height);
              const waveFront = age * 260;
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
      } else {
        // Minimal dot lattice reacting smoothly to cursor & ripples
        const spacing = 34;
        for (let x = spacing * 0.5; x < width; x += spacing) {
          for (let y = spacing * 0.5; y < height; y += spacing) {
            const dist = Math.hypot(x - px, y - py);
            const proximity = Math.max(0, 1 - dist / 180);

            let wave = 0;
            for (let k = 0; k < s.ripples.length; k++) {
              const rp = s.ripples[k];
              const age = (now - rp.t) / 1000;
              const rDist = Math.hypot(x - rp.x * width, y - rp.y * height);
              const band = Math.abs(rDist - age * 260);
              if (band < 55) {
                wave += (1 - band / 55) * Math.max(0, 1 - age / 2.2);
              }
            }

            const r = 1.1 + proximity * 1.8 + wave * 2.6;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = wave > 0.22 || proximity > 0.55 ? accent : dotBase;
            ctx.globalAlpha = wave > 0.22 || proximity > 0.55 ? 0.75 : 1;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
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
      drawFrame(now);
      animId = requestAnimationFrame(render);
    };

    drawFrame(performance.now());
    animId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onWindowPointerMove);
      if (animId) cancelAnimationFrame(animId);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-bg-canvas" aria-hidden="true" />;
}
