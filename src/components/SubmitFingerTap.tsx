import React from 'react';

interface SubmitFingerTapProps {
  disabled?: boolean;
  tone?: 'light' | 'amber' | 'dark';
  size?: 'sm' | 'md';
}

/**
 * Animated blinking finger-tap badge shown inside form Submit buttons
 * so users immediately spot where to tap with their finger to submit.
 */
export const SubmitFingerTap: React.FC<SubmitFingerTapProps> = ({
  disabled = false,
  tone = 'amber',
  size = 'sm',
}) => {
  if (disabled) return null;

  const pillClasses =
    tone === 'dark'
      ? 'bg-[#1C1917]/15 text-[#1C1917] border-[#1C1917]/25'
      : tone === 'light'
        ? 'bg-white/25 text-white border-white/40'
        : 'bg-[#FEF3C7] text-[#9A3412] border-[#FCD34D]';

  const ringColor =
    tone === 'dark'
      ? 'bg-[#9A3412]/50'
      : tone === 'light'
        ? 'bg-white/75'
        : 'bg-[#F59E0B]/70';

  const dim = size === 'md' ? 'w-6 h-6 text-xs' : 'w-5 h-5 text-[11px]';

  return (
    <span
      aria-hidden="true"
      className={`no-print relative inline-flex items-center justify-center rounded-full border shrink-0 ml-0.5 ${dim} ${pillClasses}`}
    >
      <span
        className={`absolute inset-0 rounded-full animate-ping opacity-75 ${ringColor}`}
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative z-10 w-3.5 h-3.5 animate-finger-tap-blink"
      >
        <path d="M12 3v9" />
        <path d="M12 12c0-1.1.9-2 2-2s2 .9 2 2v1c0-1.1.9-2 2-2s2 .9 2 2v3.5a5.5 5.5 0 0 1-5.5 5.5H12a5 5 0 0 1-4.5-2.8l-2-4a1.6 1.6 0 0 1 2.8-1.5L10 15V5a2 2 0 1 1 4 0v7" />
      </svg>
    </span>
  );
};
