import React from 'react';

interface VoicyyLogoProps {
  collapsed?: boolean;
  size?: 'sm' | 'md';
}

export const VoicyyLogo: React.FC<VoicyyLogoProps> = ({ collapsed = false, size = 'md' }) => {
  const iconSize = size === 'sm' ? 28 : 32;

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="flex items-center justify-center shrink-0 rounded-lg"
        style={{
          width: iconSize,
          height: iconSize,
          backgroundColor: 'var(--accent-primary)',
          color: 'var(--accent-contrast)',
        }}
        aria-hidden="true"
      >
        <svg
          width={size === 'sm' ? 16 : 18}
          height={size === 'sm' ? 16 : 18}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 10v4" />
          <path d="M9 7v10" />
          <path d="M13 4v16" />
          <path d="M17 8v8" />
          <path d="M21 11v2" />
        </svg>
      </div>
      {!collapsed && (
        <span
          className="font-display font-bold tracking-tight whitespace-nowrap shrink-0"
          style={{
            fontSize: size === 'sm' ? '1.05rem' : '1.2rem',
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
          }}
        >
          VOICYY
        </span>
      )}
    </div>
  );
};
