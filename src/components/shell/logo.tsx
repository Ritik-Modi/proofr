// The Common Ground mark: two overlapping circles, the overlap filled in.
// Same drawing as src/app/icon.svg.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <circle cx="12.5" cy="16" r="6.5" fill="none" stroke="white" strokeWidth="2" />
      <circle cx="19.5" cy="16" r="6.5" fill="none" stroke="white" strokeWidth="2" />
      <path d="M16 10.6a6.5 6.5 0 0 1 0 10.8a6.5 6.5 0 0 1 0-10.8z" fill="white" />
    </svg>
  );
}
