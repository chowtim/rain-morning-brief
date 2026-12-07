type PlotSlope = {
  id: string;
  rank: number | null;
  easting: number;
  northing: number;
  fixture: boolean;
};

type PlotWork = {
  id: string;
  rank: number;
  distanceM: number | null;
};

export function Schematic({
  radiusM,
  originEasting,
  originNorthing,
  slopes,
  works,
}: {
  radiusM: number;
  originEasting: number;
  originNorthing: number;
  slopes: PlotSlope[];
  works: PlotWork[];
}) {
  const size = 320;
  const center = size / 2;
  const scale = 132 / radiusM;

  return (
    <figure className="sheet rounded-lg p-3">
      <figcaption className="mb-2 text-sm">
        <span className="font-medium">Pin sketch</span>
        <span className="mt-1 block text-xs text-muted-foreground">
          The circle is the search radius. Catalogue slopes use grid coordinates. Temporary works have no bearing, so they sit on a ring at the distance you entered.
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-sm" role="img" aria-label="Sketch of the site pin and nearby items">
        <rect width={size} height={size} fill="#f7f3ea" rx="8" />
        <circle cx={center} cy={center} r={132} fill="none" stroke="#1e4d6b" strokeDasharray="4 4" strokeWidth="1" />
        <path d={`M ${center - 8} ${center} H ${center + 8} M ${center} ${center - 8} V ${center + 8}`} stroke="#1c2430" strokeWidth="1.6" />
        {slopes.map((slope) => {
          const x = center + (slope.easting - originEasting) * scale;
          const y = center - (slope.northing - originNorthing) * scale;
          if (x < 8 || y < 8 || x > size - 8 || y > size - 8) return null;
          return (
            <g key={slope.id}>
              <circle cx={x} cy={y} r="7" fill={slope.fixture ? "#c4b49a" : "#1e4d6b"} />
              <text x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="#f7f3ea">
                {slope.rank ?? "·"}
              </text>
            </g>
          );
        })}
        {works.map((work, index) => {
          const angle = ((-90 + index * 36) * Math.PI) / 180;
          const distance = work.distanceM ?? Math.min(radiusM * 0.15, 20);
          const x = center + Math.cos(angle) * distance * scale;
          const y = center + Math.sin(angle) * distance * scale;
          return (
            <g key={work.id}>
              <rect x={x - 7} y={y - 7} width="14" height="14" transform={`rotate(45 ${x} ${y})`} fill="#8a5a12" />
              <text x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="#fffaf3">
                {work.rank}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li>Cross: site pin</li>
        <li>Dot: catalogue slope</li>
        <li>Diamond: temporary work{works.length === 0 ? " (none)" : ""}</li>
      </ul>
    </figure>
  );
}
