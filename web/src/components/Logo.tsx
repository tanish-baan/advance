/** The Advance mark: an "A" whose crossbar runs on as a forward arrow. `inverse` for dark grounds. */
export function Logo({ inverse = false, size = 26 }: { inverse?: boolean; size?: number }) {
  const tile = inverse ? "#f7f9f8" : "#06525c",
    ink = inverse ? "#06525c" : "#f7f9f8",
    arrow = inverse ? "#0b8a73" : "#7fd6bf";
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={tile} />
      <path d="M8.5 24.5 16 7.5l7.5 17" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path className="logo-arrow" d="M11.6 18.6H26M22.4 15l3.6 3.6-3.6 3.6" fill="none" stroke={arrow} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
