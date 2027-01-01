interface LoadingScreenProps {
  visible: boolean;
}

const DIAL_TICKS = Array.from({ length: 12 }, (_, index) => {
  const angle = index * 30;
  const isMajor = index % 3 === 0;
  return { angle, isMajor };
});

export function LoadingScreen({ visible }: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Загрузка магазина"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-500 ease-out ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg
          viewBox="0 0 100 100"
          className="h-24 w-24"
          fill="none"
          aria-hidden="true"
        >
          {/* Outer minimalist bezel ring */}
          <circle
            cx="50"
            cy="50"
            r="44"
            stroke="#e5e5e2"
            strokeWidth="1.25"
          />
          <circle
            cx="50"
            cy="50"
            r="39"
            stroke="#f3f3f1"
            strokeWidth="0.75"
          />

          {/* 12 dial indices */}
          {DIAL_TICKS.map(({ angle, isMajor }) => (
            <line
              key={angle}
              x1="50"
              y1={isMajor ? '11' : '13'}
              x2="50"
              y2={isMajor ? '18' : '17'}
              stroke={isMajor ? '#141413' : '#9a9a95'}
              strokeWidth={isMajor ? '1.5' : '1'}
              strokeLinecap="round"
              transform={`rotate(${angle} 50 50)`}
            />
          ))}

          {/* Hour hand */}
          <g transform="rotate(-60 50 50)">
            <line
              className="watch-loader-hour"
              x1="50"
              y1="50"
              x2="50"
              y2="30"
              stroke="#141413"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </g>

          {/* Minute hand */}
          <g transform="rotate(60 50 50)">
            <line
              className="watch-loader-minute"
              x1="50"
              y1="50"
              x2="50"
              y2="21"
              stroke="#141413"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>

          {/* Sweeping second hand */}
          <line
            className="watch-loader-second"
            x1="50"
            y1="56"
            x2="50"
            y2="17"
            stroke="#6b6b68"
            strokeWidth="0.9"
            strokeLinecap="round"
          />

          {/* Center pinion */}
          <circle cx="50" cy="50" r="2.75" fill="#141413" />
          <circle cx="50" cy="50" r="1" fill="#ffffff" />
        </svg>
      </div>

      <p className="watch-loader-caption mt-5 text-[12px] font-medium tracking-[0.22em] text-[#6b6b68] uppercase">
        Загрузка
      </p>
    </div>
  );
}
