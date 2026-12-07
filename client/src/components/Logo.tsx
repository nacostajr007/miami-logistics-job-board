export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  // Small shield/badge icon, 32×32 viewBox.
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role="img"
      aria-label="Business & Logistics Career Opportunities logo"
    >
      <path
        d="M16 2 L28 7 V15 C28 23 23 28.5 16 30 C9 28.5 4 23 4 15 V7 Z"
        fill="hsl(var(--primary))"
      />
      <path
        d="M10 16.5 L14.2 20.5 L22.5 11.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
