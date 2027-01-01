interface BulbSpec {
  x: number;
  y: number;
  duration: number;
  delay: number;
  tone: 'warm' | 'soft' | 'pine';
}

const BULBS: BulbSpec[] = [
  { x: 40, y: 12, duration: 3.4, delay: 0.2, tone: 'warm' },
  { x: 115, y: 16, duration: 4.1, delay: 1.4, tone: 'soft' },
  { x: 190, y: 11, duration: 3.6, delay: 0.8, tone: 'warm' },
  { x: 265, y: 16, duration: 4.4, delay: 2.1, tone: 'pine' },
  { x: 340, y: 12, duration: 3.2, delay: 0.5, tone: 'warm' },
  { x: 415, y: 16, duration: 3.9, delay: 1.7, tone: 'soft' },
  { x: 490, y: 11, duration: 3.5, delay: 0.1, tone: 'warm' },
  { x: 565, y: 16, duration: 4.2, delay: 1.2, tone: 'soft' },
  { x: 640, y: 12, duration: 3.7, delay: 2.4, tone: 'warm' },
  { x: 715, y: 16, duration: 4.0, delay: 0.9, tone: 'pine' },
  { x: 790, y: 11, duration: 3.3, delay: 1.6, tone: 'warm' },
  { x: 865, y: 16, duration: 3.8, delay: 0.4, tone: 'soft' },
  { x: 940, y: 12, duration: 4.3, delay: 1.9, tone: 'warm' },
  { x: 1015, y: 16, duration: 3.5, delay: 0.7, tone: 'soft' },
  { x: 1090, y: 11, duration: 4.1, delay: 2.0, tone: 'warm' },
  { x: 1165, y: 16, duration: 3.4, delay: 1.1, tone: 'pine' },
  { x: 1240, y: 12, duration: 3.9, delay: 0.3, tone: 'warm' },
  { x: 1315, y: 16, duration: 3.6, delay: 1.5, tone: 'soft' },
  { x: 1390, y: 12, duration: 4.0, delay: 0.6, tone: 'warm' },
];

const BULB_COLORS: Record<BulbSpec['tone'], { fill: string; glow: string }> = {
  warm: { fill: '#e8c47a', glow: '#f3d89c' },
  soft: { fill: '#f5e6c4', glow: '#faf0d7' },
  pine: { fill: '#5b8a78', glow: '#7aa996' },
};

export function FairyLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[20px] h-[22px] overflow-hidden"
    >
      <svg
        viewBox="0 0 1440 24"
        preserveAspectRatio="xMidYMin slice"
        className="h-full w-full"
        fill="none"
      >
        <path
          d="M0 4 Q75 18 150 6 T300 6 T450 6 T600 6 T750 6 T900 6 T1050 6 T1200 6 T1350 6 T1500 6"
          stroke="#1b342b"
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        {BULBS.map((bulb, idx) => {
          const palette = BULB_COLORS[bulb.tone];
          return (
            <g
              key={idx}
              className="garland-bulb"
              style={{
                animationDuration: `${bulb.duration}s`,
                animationDelay: `${bulb.delay}s`,
              }}
            >
              <line
                x1={bulb.x}
                y1={bulb.y - 4}
                x2={bulb.x}
                y2={bulb.y - 1}
                stroke="#1b342b"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <circle
                cx={bulb.x}
                cy={bulb.y + 1}
                r="5.5"
                fill={palette.glow}
                fillOpacity="0.28"
              />
              <circle
                cx={bulb.x}
                cy={bulb.y + 1}
                r="2.2"
                fill={palette.fill}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
