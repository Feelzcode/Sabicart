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
      SabiCart
    </a>
  );
}
