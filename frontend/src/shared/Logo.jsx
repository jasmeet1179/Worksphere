// WorkSphere logo: a sphere with an orbit ring and one dot (a teammate)
export function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="WorkSphere logo">
      <defs>
        <linearGradient id="ws-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ws-grad)" />
      <circle cx="32" cy="32" r="12" fill="#ffffff" />
      <ellipse
        cx="32"
        cy="32"
        rx="22"
        ry="9"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
        transform="rotate(-25 32 32)"
      />
      <circle cx="50" cy="23" r="4.5" fill="#fbbf24" />
    </svg>
  );
}

export default function Logo({ size = 32 }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="text-lg font-bold tracking-tight">WorkSphere</span>
    </div>
  );
}