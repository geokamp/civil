"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type Props = { alt: string; caption: string; replayLabel: string };

const VB = "0 0 800 600";

/*
 * The hero drawing: a blueprint sheet → the front elevation draws itself → a sweep
 * turns it into a colour illustration, leaving faint plan lines on top.
 * Three SVGs share one viewBox and are stacked; timing lives in globals.css (.house-*).
 */
export default function HeroHouse({ alt, caption, replayLabel }: Props) {
  const [run, setRun] = useState(0);
  const [canReplay, setCanReplay] = useState(false);

  useEffect(() => {
    // Replay is pointless when motion is reduced: the finished house shows at once.
    const id = requestAnimationFrame(() => setCanReplay(!prefersReducedMotion()));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <figure className="relative">
      <div
        key={run}
        role="img"
        aria-label={alt}
        className="house relative aspect-[4/3] w-full overflow-hidden rounded-[3px] bg-blueprint shadow-[0_30px_60px_-30px_rgba(31,35,40,0.45)] ring-1 ring-graphite/10"
      >
        <BlueprintSheet />
        <div className="house-colour absolute inset-0">
          <ColourHouse />
        </div>
        <div className="house-sweep absolute inset-y-0 w-px bg-paper shadow-[0_0_24px_6px_rgba(247,247,245,0.55)]" />
        <LineDrawing />
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-4 text-sm text-steel">
        <span>{caption}</span>
        {canReplay && (
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className="rounded-sm px-2 py-1 font-medium text-graphite underline decoration-line underline-offset-4 hover:decoration-blueprint"
          >
            {replayLabel}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

export function BlueprintSheet() {
  return (
    <svg viewBox={VB} className="house-sheet absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="bp-fine" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="#fff" strokeOpacity="0.07" />
        </pattern>
        <pattern id="bp-major" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M100 0H0V100" fill="none" stroke="#fff" strokeOpacity="0.16" />
        </pattern>
      </defs>
      <rect width="800" height="600" fill="#1e3a8a" />
      <rect width="800" height="600" fill="url(#bp-fine)" />
      <rect width="800" height="600" fill="url(#bp-major)" />
      {/* Title block, bottom right, as on a drawing sheet */}
      <g fill="none" stroke="#fff" strokeOpacity="0.35">
        <rect x="610" y="548" width="170" height="36" />
        <path d="M690 548V584" />
      </g>
    </svg>
  );
}

/* Paths of the front elevation, drawn in order. Each gets pathLength=1 for the dash animation. */
const lines: { d: string; w?: number }[] = [
  { d: "M40 500H760", w: 2.5 }, // ground
  { d: "M200 500V262H600V500", w: 2.5 }, // walls
  { d: "M176 262L400 148L624 262Z", w: 2.5 }, // roof
  { d: "M486 212V166H514V226" }, // chimney
  { d: "M200 380H600" }, // floor line
  { d: "M326 372H474V384H326Z" }, // balcony slab
  { d: "M332 372V336M352 372V336M372 372V336M428 372V336M448 372V336M468 372V336M326 336H474" }, // railing
  { d: "M372 296H428V372H372Z" }, // balcony door
  { d: "M240 292H300V352H240ZM270 292V352" }, // upper windows
  { d: "M500 292H560V352H500ZM530 292V352" },
  { d: "M240 412H300V470H240ZM270 412V470" }, // lower windows
  { d: "M500 412H560V470H500ZM530 412V470" },
  { d: "M374 416H426V500H374ZM400 416V500" }, // door
  { d: "M362 500V508H438V500" }, // step
];

function LineDrawing() {
  return (
    <svg viewBox={VB} className="house-lines absolute inset-0 h-full w-full" aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {lines.map((l, i) => (
          <path
            key={i}
            d={l.d}
            pathLength={1}
            strokeWidth={l.w ?? 1.6}
            className="house-line"
            style={{ "--d": `${400 + i * 110}ms` } as React.CSSProperties}
          />
        ))}
      </g>
      {/* Dimension lines */}
      <g className="house-dims" fontSize="13" fontFamily="inherit" textAnchor="middle">
        <g fill="none" strokeWidth="1">
          <path d="M200 540H600M200 532V548M600 532V548M196 544L204 536M596 544L604 536" />
          <path d="M150 262V500M142 262H158M142 500H158M146 266L154 258M146 504L154 496" />
          <path d="M660 148V500M652 148H668M652 500H668M656 152L664 144M656 504L664 496" />
          <path d="M200 520V552M600 520V552M140 262H190M140 500H190M620 148H668" strokeDasharray="3 4" />
        </g>
        <text x="400" y="532" stroke="none">12.00</text>
        <text x="138" y="385" stroke="none" transform="rotate(-90 138 385)">6.40</text>
        <text x="676" y="328" stroke="none" transform="rotate(90 676 328)">9.20</text>
        <text x="650" y="571" stroke="none" fontSize="11">A-01</text>
        <text x="735" y="571" stroke="none" fontSize="11">1:100</text>
      </g>
    </svg>
  );
}

export function ColourHouse() {
  // Street elevation of the 3D hero's house, at 38 px per metre; ground line at y=500.
  const X = (m: number) => 400 + (m - 0.7) * 38;
  const Y = (m: number) => 500 - m * 38;
  const box = (x1: number, y1: number, x2: number, y2: number, fill: string) => (
    <rect x={X(x1)} y={Y(y2)} width={X(x2) - X(x1)} height={Y(y1) - Y(y2)} fill={fill} />
  );
  const frame = (x1: number, y1: number, x2: number, y2: number, cols: number) => {
    const [x, y, w, h] = [X(x1), Y(y2), X(x2) - X(x1), Y(y1) - Y(y2)];
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill="url(#h-glass)" />
        <rect x={x} y={y} width={w} height={h} fill="url(#h-glare)" />
        <rect x={x} y={y} width={w} height={h} fill="none" stroke="#2a2c2f" strokeWidth="3" />
        {Array.from({ length: cols - 1 }, (_, i) => (
          <path key={i} d={`M${x + (w * (i + 1)) / cols} ${y}V${y + h}`} stroke="#2a2c2f" strokeWidth="2" />
        ))}
      </g>
    );
  };
  /** Dark posts and horizontal bars between two x positions, from y to y + 1 m. */
  const railing = (x1: number, x2: number, y: number, step: number) => (
    <g fill="#2a2c2f">
      {Array.from({ length: 5 }, (_, j) => (
        <rect key={`b${j}`} x={X(x1)} y={Y(y + ((j + 1) * 1) / 5)} width={X(x2) - X(x1)} height="2.5" />
      ))}
      {Array.from({ length: Math.round((x2 - x1) / step) + 1 }, (_, i) => (
        <rect key={`p${i}`} x={X(x1 + i * step) - 1.5} y={Y(y + 1)} width="3" height="38" />
      ))}
    </g>
  );
  const sand = "#d8cbb2";
  const white = "#f1f0ec";
  return (
    <svg viewBox={VB} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7d8ea" />
          <stop offset="0.7" stopColor="#eef1f2" />
        </linearGradient>
        <linearGradient id="h-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6c7f8d" />
          <stop offset="1" stopColor="#33424d" />
        </linearGradient>
        <linearGradient id="h-glare" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <pattern id="h-tiles" width="14" height="10" patternUnits="userSpaceOnUse">
          <rect width="14" height="10" fill="#b8643f" />
          <path d="M0 9.5H14M7 0V5M0 5V10M14 5V10" stroke="#7a3a24" strokeOpacity="0.6" />
        </pattern>
      </defs>

      {/* Sky, distant hills, field */}
      <rect width="800" height="600" fill="url(#h-sky)" />
      <ellipse cx="130" cy="430" rx="260" ry="34" fill="#56744a" opacity="0.55" />
      <ellipse cx="640" cy="428" rx="300" ry="30" fill="#56744a" opacity="0.45" />
      <rect y="420" width="800" height="80" fill="#93ad6c" />

      {/* Big trees either side */}
      <g fill="#6c8957">
        <rect x={X(-8.6) - 5} y={Y(5)} width="10" height={5 * 38} fill="#6b5846" />
        <circle cx={X(-8.6)} cy={Y(6.1)} r="62" />
        <circle cx={X(-8.6) + 38} cy={Y(5.4)} r="40" fill="#7b9762" />
        <rect x={X(8.4) - 5} y={Y(4.8)} width="10" height={4.8 * 38} fill="#6b5846" />
        <circle cx={X(8.4)} cy={Y(5.9)} r="58" fill="#5d7b4c" />
        <circle cx={X(8.4) - 36} cy={Y(5.2)} r="38" />
      </g>

      {/* Back wing, set back from the street: three storeys, its roof falling to the right */}
      <path d={`M${X(1.33)} ${Y(0)}H${X(5.17)}V${Y(9.1)}L${X(1.33)} ${Y(9.8)}Z`} fill="#cbbda3" />
      <path d={`M${X(0.9)} ${Y(9.9)}L${X(5.6)} ${Y(9.0)}V${Y(9.28)}L${X(0.9)} ${Y(10.18)}Z`} fill={white} />
      {frame(2.4, 0.4, 4.4, 2.9, 2)}
      {frame(2.6, 4.5, 4.2, 5.9, 2)}
      {/* Right white frame, seen end-on: floor and top bands, the end post and the side railing */}
      {box(5.17, 3.0, 6.9, 3.65, white)}
      {box(5.17, 6.35, 6.9, 7.2, white)}
      {box(6.5, 3.65, 6.9, 6.35, white)}
      {box(5.17, 2.9, 6.9, 3.0, "rgba(0,0,0,0.14)")}
      {railing(5.17, 6.5, 3.65, 0.65)}

      {/* Tall block with its mono-pitch roof rising away from the street */}
      {box(-3.95, 9.68, 1.95, 10.88, "url(#h-tiles)")}
      {box(-3.95, 9.4, 1.95, 9.68, white)}
      {box(-3.67, 6.8, 1.67, 9.4, sand)}
      {/* Main block */}
      {box(-5.17, 0, 1.67, 7.3, sand)}
      {box(-5.45, 0, 1.95, 0.4, "#b9bcb7")}
      {frame(-3.9, 0.4, -0.6, 2.9, 3)}
      {/* Recessed balcony wall, in shade, with a window and glass doors */}
      {box(-5.0, 3.65, 1.17, 6.35, "#c4b69c")}
      {frame(-4.6, 4.5, -3.8, 5.9, 1)}
      {frame(-2.9, 3.6, -1.0, 6.0, 2)}
      {/* Left white frame: floor band, top band, two posts, railing */}
      {box(-5.45, 3.0, 1.67, 3.65, white)}
      {box(-5.45, 6.35, 1.67, 7.2, white)}
      {box(-5.45, 3.65, -5.0, 6.35, white)}
      {box(1.17, 3.65, 1.67, 6.35, white)}
      {box(-5.45, 2.9, 1.67, 3.0, "rgba(0,0,0,0.14)")}
      {railing(-5.0, 1.17, 3.65, 1.4)}

      {/* Patio umbrella behind the wall */}
      <path d={`M${X(4.4)} ${Y(2.35)}L${X(5.9)} ${Y(2.85)}L${X(7.4)} ${Y(2.35)}Z`} fill="#3f8a3c" />
      <rect x={X(5.9) - 1.5} y={Y(2.35)} width="3" height={2.35 * 38} fill="#2a2c2f" />

      {/* Young tree at the corner */}
      <rect x={X(1.0) - 3} y={Y(3.4)} width="6" height={3.4 * 38} fill="#6b5846" />
      <g fill="#8aa95f">
        <circle cx={X(0.4)} cy={Y(3.6)} r="16" />
        <circle cx={X(1.6)} cy={Y(3.8)} r="15" fill="#7f9e55" />
        <circle cx={X(1.0)} cy={Y(4.5)} r="20" />
        <circle cx={X(0.3)} cy={Y(5.0)} r="14" fill="#7f9e55" />
        <circle cx={X(1.7)} cy={Y(5.1)} r="15" />
        <circle cx={X(1.0)} cy={Y(5.6)} r="14" fill="#7f9e55" />
      </g>

      {/* Plot wall with its railing, a gap for the drive, and the pavement */}
      {box(-10, 0, -8.8, 0.6, sand)}
      {box(-5.6, 0, 10, 0.6, sand)}
      {railing(-10, -8.8, 0.6, 1.2)}
      {railing(-5.6, 10, 0.6, 1.8)}
      <g fill="#6c8957">
        <circle cx={X(-3.2)} cy={Y(0.9)} r="16" />
        <circle cx={X(2.6)} cy={Y(0.85)} r="14" fill="#7b9762" />
      </g>
      <rect y="500" width="800" height="100" fill="#dad7cf" />
      <rect y="540" width="800" height="60" fill="#7d8083" />
    </svg>
  );
}
