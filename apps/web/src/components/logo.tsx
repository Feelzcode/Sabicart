export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 10.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8.5" />
      <path d="M2.5 9 5 4h14l2.5 5a2.5 2.5 0 0 1-4.75 1.1 2.5 2.5 0 0 1-4.75 0 2.5 2.5 0 0 1-4.75 0A2.5 2.5 0 0 1 2.5 9Z" />
      <path d="M9.5 20v-5h5v5" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <a
      href="/"
      className={`inline-flex items-center gap-2 text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}
    >
      <LogoMark />
      <Wordmark />
    </a>
  );
}

/** "KobaCart" with the cart drawn into the C and the red dot. Text colour comes from the parent. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`wm ${className}`} role="img" aria-label="KobaCart">
      Koba
      <svg viewBox="230 75 495 415" fill="none" aria-hidden="true" className="kc">
        <clipPath id="kcc">
          <path d="M300 30H800V500H474Z" />
        </clipPath>
        <path
          clipPath="url(#kcc)"
          d="M404.9 302.5A145 145 0 1 1 682.9 220.2"
          stroke="currentColor"
          strokeWidth="70"
        />
        <g stroke="#10B981" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round">
          <path d="M248 95 312 108 422 405H678" />
          <path d="M403 352 648 325 692 232" />
          <circle cx="450" cy="446" r="20" strokeWidth="20" />
          <circle cx="615" cy="446" r="20" strokeWidth="20" />
        </g>
      </svg>
      art
      <i className="kd" />
    </span>
  );
}
