export function LogoMark({ className, size = 34 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id="lm" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0" stopColor="#5ce1e6" />
          <stop offset="1" stopColor="#8f7dff" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" stroke="url(#lm)" strokeWidth="2.4" />
      <path d="M32 13 48.5 22.5v19L32 51 15.5 41.5v-19z" stroke="url(#lm)" strokeOpacity=".45" strokeWidth="1.4" />
      <path d="M32 21v8M32 35v8M22.5 26.5l6.9 4M34.6 33.5l6.9 4M41.5 26.5l-6.9 4M29.4 33.5l-6.9 4" stroke="#5ce1e6" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="32" r="3.2" fill="#5ce1e6" />
    </svg>
  );
}
