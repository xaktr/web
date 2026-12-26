import React, { useEffect, useRef } from 'react';

export default function ScrollProgress() {
  const fillRef = useRef(null);

  useEffect(() => {
    const reduceMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let current = 0;
    let target = 0;
    let lastTime = performance.now();
    let rafId = null;

    const getTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return 0;
      return Math.min(1, Math.max(0, window.scrollY / max));
    };

    const apply = (value) => {
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${value})`;
      }
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const diff = target - current;
      if (Math.abs(diff) < 0.0004) {
        current = target;
        apply(current);
        rafId = null;
        return;
      }
      // Frame-rate-independent exponential smoothing (feels identical at 60/120/144/240Hz)
      current += diff * (1 - Math.exp(-16 * dt));
      apply(current);
      rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      target = getTarget();

      if (reduceMotion) {
        current = target;
        apply(current);
        return;
      }

      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      target = getTarget();
      current = target;
      apply(current);
    };

    target = getTarget();
    current = target;
    apply(current);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="scroll-progress-track" aria-hidden="true">
      <span className="scroll-progress-fill" ref={fillRef} />
    </div>
  );
}
