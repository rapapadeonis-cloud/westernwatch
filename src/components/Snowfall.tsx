interface SnowfallProps {
  active: boolean;
}

interface SnowflakeSpec {
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  variant: 'dot' | 'star' | 'gold';
}

// Deterministic positions so snowfall stays calm, evenly spread, and never flickers on re-render.
const SNOWFLAKES: SnowflakeSpec[] = [
  { id: 1, left: '3%', size: 4, duration: 15, delay: -2, drift: 18, opacity: 0.52, variant: 'dot' },
  { id: 2, left: '8%', size: 10, duration: 22, delay: -11, drift: -24, opacity: 0.42, variant: 'star' },
  { id: 3, left: '14%', size: 3, duration: 13, delay: -5, drift: 14, opacity: 0.48, variant: 'gold' },
  { id: 4, left: '19%', size: 5, duration: 18, delay: -8, drift: -16, opacity: 0.5, variant: 'dot' },
  { id: 5, left: '25%', size: 12, duration: 25, delay: -14, drift: 26, opacity: 0.36, variant: 'star' },
  { id: 6, left: '31%', size: 4, duration: 16, delay: -3, drift: -20, opacity: 0.46, variant: 'dot' },
  { id: 7, left: '36%', size: 3, duration: 14, delay: -9, drift: 15, opacity: 0.42, variant: 'gold' },
  { id: 8, left: '42%', size: 5, duration: 19, delay: -1, drift: -18, opacity: 0.5, variant: 'dot' },
  { id: 9, left: '48%', size: 11, duration: 24, delay: -16, drift: 22, opacity: 0.34, variant: 'star' },
  { id: 10, left: '53%', size: 4, duration: 17, delay: -6, drift: -14, opacity: 0.48, variant: 'dot' },
  { id: 11, left: '59%', size: 3, duration: 13.5, delay: -10, drift: 19, opacity: 0.44, variant: 'gold' },
  { id: 12, left: '64%', size: 6, duration: 20, delay: -4, drift: -22, opacity: 0.45, variant: 'dot' },
  { id: 13, left: '70%', size: 10, duration: 23, delay: -13, drift: 20, opacity: 0.4, variant: 'star' },
  { id: 14, left: '76%', size: 4, duration: 15.5, delay: -7, drift: -15, opacity: 0.5, variant: 'dot' },
  { id: 15, left: '81%', size: 3, duration: 14.5, delay: -12, drift: 16, opacity: 0.42, variant: 'gold' },
  { id: 16, left: '87%', size: 5, duration: 18.5, delay: -2.5, drift: -19, opacity: 0.48, variant: 'dot' },
  { id: 17, left: '92%', size: 11, duration: 26, delay: -15, drift: -24, opacity: 0.36, variant: 'star' },
  { id: 18, left: '96%', size: 4, duration: 16.5, delay: -9.5, drift: 12, opacity: 0.5, variant: 'dot' },
  { id: 19, left: '11%', size: 3, duration: 21, delay: -17, drift: 22, opacity: 0.38, variant: 'dot' },
  { id: 20, left: '28%', size: 4, duration: 19.5, delay: -11.5, drift: -12, opacity: 0.44, variant: 'dot' },
  { id: 21, left: '45%', size: 3, duration: 15, delay: -13.5, drift: 16, opacity: 0.4, variant: 'dot' },
  { id: 22, left: '67%', size: 4, duration: 21.5, delay: -18, drift: -17, opacity: 0.42, variant: 'dot' },
  { id: 23, left: '79%', size: 10, duration: 24.5, delay: -6.5, drift: 18, opacity: 0.35, variant: 'star' },
  { id: 24, left: '90%', size: 3, duration: 14, delay: -4.5, drift: -14, opacity: 0.45, variant: 'gold' },
];

export function Snowfall({ active }: SnowfallProps) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="snowfall-layer pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="snowflake-item"
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              ['--snow-drift' as string]: `${flake.drift}px`,
            } as React.CSSProperties
          }
        >
          {flake.variant === 'star' ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              className="h-full w-full text-[#8fa4ae]"
            >
              <line x1="12" y1="2" x2="12" y2="22" />
              <line x1="3.34" y1="7" x2="20.66" y2="17" />
              <line x1="20.66" y1="7" x2="3.34" y2="17" />
            </svg>
          ) : (
            <span
              className={`block h-full w-full rounded-full ${
                flake.variant === 'gold'
                  ? 'bg-[#c4a46a]/85 shadow-[0_0_4px_rgba(196,164,106,0.45)]'
                  : 'bg-[#9bb1bc]/80 shadow-[0_0_3px_rgba(255,255,255,0.9)]'
              }`}
            />
          )}
        </span>
      ))}
    </div>
  );
}
