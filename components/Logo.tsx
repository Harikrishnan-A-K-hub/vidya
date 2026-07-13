// Vidya logo: an open book with a spark of knowledge rising from it.
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Vidya logo"
    >
      <defs>
        <linearGradient id="vidya-bg" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id="vidya-spark" x1="32" y1="8" x2="32" y2="28">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#vidya-bg)" />
      {/* open book */}
      <path
        d="M12 44.5V26c0-1 .8-1.9 1.8-1.7C19 25 26.5 27.2 32 31v18c-5.5-3.8-13-6-18.2-6.7-1-.1-1.8-1-1.8-1.9v3.1z"
        fill="white"
        fillOpacity="0.95"
      />
      <path
        d="M52 44.5V26c0-1-.8-1.9-1.8-1.7C45 25 37.5 27.2 32 31v18c5.5-3.8 13-6 18.2-6.7 1-.1 1.8-1 1.8-1.9v3.1z"
        fill="white"
        fillOpacity="0.8"
      />
      {/* spine */}
      <path d="M32 31v18" stroke="#c7d2fe" strokeWidth="1.5" />
      {/* spark of knowledge */}
      <path
        d="M32 9l2.4 6.1 6.1 2.4-6.1 2.4L32 26l-2.4-6.1-6.1-2.4 6.1-2.4L32 9z"
        fill="url(#vidya-spark)"
      />
    </svg>
  );
}
