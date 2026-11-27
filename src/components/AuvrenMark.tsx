interface AuvrenMarkProps {
  size?: number;
  className?: string;
}

/**
 * Original AUVREN emblem: angular open-A with sloping outer legs,
 * horizontal bridge, and inner architectural peak.
 */
export function AuvrenMark({ size = 24, className }: AuvrenMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M11 49 32 13 53 49" />
      <path d="M19 36h26" />
      <path d="M25 49l7-12 7 12" />
    </svg>
  );
}
