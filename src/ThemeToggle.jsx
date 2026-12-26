import React, { useId } from 'react';

export default function ThemeToggle({ theme, onToggle, className = '' }) {
  const maskId = `theme-mask-${useId().replace(/:/g, '')}`;
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`theme-toggle ${isDark ? 'is-dark' : 'is-light'} ${className}`.trim()}
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <svg
        className="theme-morph-icon"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
            <circle className="theme-moon-cutout" cx="17" cy="7" r="6.5" fill="#000000" />
          </mask>
        </defs>

        <circle
          className="theme-core"
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          mask={`url(#${maskId})`}
        />

        <g className="theme-rays" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
          <line x1="12" y1="2.2" x2="12" y2="4.2" />
          <line x1="12" y1="19.8" x2="12" y2="21.8" />
          <line x1="2.2" y1="12" x2="4.2" y2="12" />
          <line x1="19.8" y1="12" x2="21.8" y2="12" />
          <line x1="5.07" y1="5.07" x2="6.48" y2="6.48" />
          <line x1="17.52" y1="17.52" x2="18.93" y2="18.93" />
          <line x1="5.07" y1="18.93" x2="6.48" y2="17.52" />
          <line x1="17.52" y1="6.48" x2="18.93" y2="5.07" />
        </g>

        <circle className="theme-orbit-dot" cx="18.2" cy="5.8" r="1.2" fill="var(--accent)" />
      </svg>
    </button>
  );
}
