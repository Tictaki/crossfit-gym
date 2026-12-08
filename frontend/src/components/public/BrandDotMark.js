'use client';

/**
 * Signature dotted matrix emblem inspired by the reference design,
 * rendered in the system's default red (#f50707) and crisp white.
 */
export default function BrandDotMark({ size = 28, className = '' }) {
  const dots = [
    // outer ring / diamond accents (white)
    { cx: 16, cy: 3, r: 1.7, accent: false },
    { cx: 23, cy: 5.5, r: 1.6, accent: false },
    { cx: 27.5, cy: 11, r: 1.6, accent: false },
    { cx: 29, cy: 16, r: 1.7, accent: false },
    { cx: 27.5, cy: 21, r: 1.6, accent: false },
    { cx: 23, cy: 26.5, r: 1.6, accent: false },
    { cx: 16, cy: 29, r: 1.7, accent: false },
    { cx: 9, cy: 26.5, r: 1.6, accent: false },
    { cx: 4.5, cy: 21, r: 1.6, accent: false },
    { cx: 3, cy: 16, r: 1.7, accent: false },
    { cx: 4.5, cy: 11, r: 1.6, accent: false },
    { cx: 9, cy: 5.5, r: 1.6, accent: false },
    // inner core cluster (brand red #f50707)
    { cx: 16, cy: 9.5, r: 1.8, accent: true },
    { cx: 21.5, cy: 12.5, r: 1.8, accent: true },
    { cx: 21.5, cy: 19.5, r: 1.8, accent: true },
    { cx: 16, cy: 22.5, r: 1.8, accent: true },
    { cx: 10.5, cy: 19.5, r: 1.8, accent: true },
    { cx: 10.5, cy: 12.5, r: 1.8, accent: true },
    { cx: 16, cy: 16, r: 2.1, accent: true },
  ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {dots.map((dot, idx) => (
        <circle
          key={idx}
          cx={dot.cx}
          cy={dot.cy}
          r={dot.r}
          fill={dot.accent ? '#f50707' : '#ffffff'}
          fillOpacity={dot.accent ? 1 : 0.85}
        />
      ))}
    </svg>
  );
}

