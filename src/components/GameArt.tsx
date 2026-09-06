/**
 * Miniature artwork for each game.
 *
 * Drawn as inline SVG rather than shipped as images: the tiles are the first
 * thing on the home screen, and waiting on four image requests to find out what
 * a game looks like undercuts the whole "it starts straight away" promise.
 *
 * Each piece is a recognisable moment from its own game — a 2048 board mid-merge,
 * a snake about to eat — rather than an abstract mark, so the grid reads at a
 * glance without relying on the caption underneath.
 */

const VIEW_BOX = "0 0 160 80";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** A board mid-merge: two 8s about to become 16. */
function Art2048() {
  const tile = (
    x: number,
    y: number,
    fill: string,
    label?: string,
    color = "#3b1f66",
  ) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={26} height={26} rx={6} fill={fill} />
      {label ? (
        <text
          x={x + 13}
          y={y + 18}
          textAnchor="middle"
          fontSize={13}
          fontWeight="800"
          fill={color}
          fontFamily="system-ui, sans-serif"
        >
          {label}
        </text>
      ) : null}
    </g>
  );

  return (
    <Frame>
      <rect width={160} height={80} fill="#f6efff" />
      <rect x={51} y={5} width={58} height={70} rx={9} fill="#e6d8f7" />
      {tile(56, 10, "#f7ecff", "2")}
      {tile(84, 10, "#f0d9fb", "4")}
      {tile(56, 38, "#ef85c4", "8", "#ffffff")}
      {tile(84, 38, "#ef85c4", "8", "#ffffff")}
    </Frame>
  );
}

/** A snake curling toward its food. */
function ArtSnake() {
  const cell = 12;
  const body: Array<[number, number]> = [
    [3, 4],
    [4, 4],
    [5, 4],
    [6, 4],
    [6, 3],
    [6, 2],
  ];
  return (
    <Frame>
      <rect width={160} height={80} fill="#2a1f4a" />
      {Array.from({ length: 13 }, (_, i) => (
        <line
          key={`v${i}`}
          x1={i * cell + 2}
          y1={0}
          x2={i * cell + 2}
          y2={80}
          stroke="#ffffff"
          strokeOpacity={0.06}
        />
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <line
          key={`h${i}`}
          x1={0}
          y1={i * cell + 4}
          x2={160}
          y2={i * cell + 4}
          stroke="#ffffff"
          strokeOpacity={0.06}
        />
      ))}
      {body.map(([x, y], index) => (
        <rect
          key={`${x}-${y}`}
          x={x * cell + 4}
          y={y * cell + 6}
          width={cell - 2}
          height={cell - 2}
          rx={index === body.length - 1 ? 5 : 3}
          fill={index === body.length - 1 ? "#b892ff" : "#7c3aed"}
        />
      ))}
      {/* Eyes on the head, looking the way it is travelling (upward here). */}
      <g fill="#1a1524">
        <circle cx={6 * cell + 7} cy={2 * cell + 9} r={1.6} />
        <circle cx={6 * cell + 12} cy={2 * cell + 9} r={1.6} />
      </g>
      <circle cx={6 * cell + 9} cy={0 * cell + 11} r={4.5} fill="#fb7a28" />
    </Frame>
  );
}

/** A bird threading a gap between two pipes. */
function ArtFlappy() {
  const pipe = (x: number, gapY: number, gap: number) => (
    <g key={x}>
      <rect x={x} y={0} width={18} height={gapY - gap / 2} rx={3} fill="#4ade9f" />
      <rect
        x={x}
        y={gapY + gap / 2}
        width={18}
        height={80 - (gapY + gap / 2)}
        rx={3}
        fill="#4ade9f"
      />
    </g>
  );
  return (
    <Frame>
      <rect width={160} height={80} fill="#7fd2f5" />
      <rect x={0} y={66} width={160} height={14} fill="#f5d97f" />
      {pipe(62, 34, 30)}
      {pipe(114, 46, 30)}
      {/* Bird facing its direction of travel: tail feathers behind, wing on the
          body, beak in front. The previous version put a fin at the back and
          nothing at the front, which read as a fish. */}
      <g transform="translate(34 38)">
        <path d="M-7 -5 l-7 -2 l1 5 l-1 5 l7 -2 z" fill="#fb7a28" />
        <ellipse cx={0} cy={0} rx={10} ry={9} fill="#fb7a28" />
        <path d="M-6 -1 Q0 -10 5 -2 Q0 3 -6 -1 Z" fill="#ffffff" fillOpacity={0.85} />
        <path d="M8 -2 l8 2 l-8 3 z" fill="#f5b301" />
        <circle cx={4} cy={-4} r={3.2} fill="#ffffff" />
        <circle cx={5.2} cy={-4} r={1.6} fill="#1a1524" />
      </g>
    </Frame>
  );
}

/** The Ludo cross with a token from each colour. */
function ArtLudo() {
  return (
    <Frame>
      <rect width={160} height={80} fill="#e7dfd0" />
      <g transform="translate(50 0)">
        <rect x={0} y={0} width={24} height={24} rx={4} fill="#e0413f" />
        <rect x={36} y={0} width={24} height={24} rx={4} fill="#1f9d55" />
        <rect x={0} y={56} width={24} height={24} rx={4} fill="#2f6fd0" />
        <rect x={36} y={56} width={24} height={24} rx={4} fill="#d99500" />
        <rect x={24} y={0} width={12} height={80} fill="#ffffff" />
        <rect x={0} y={24} width={60} height={32} fill="#ffffff" />
        <rect x={24} y={28} width={12} height={24} rx={2} fill="url(#ludoCentre)" />
        <circle cx={12} cy={12} r={6} fill="#ffffff" stroke="#e0413f" strokeWidth={2.4} />
        <circle cx={48} cy={12} r={6} fill="#ffffff" stroke="#1f9d55" strokeWidth={2.4} />
        <circle cx={12} cy={68} r={6} fill="#ffffff" stroke="#2f6fd0" strokeWidth={2.4} />
        <circle cx={48} cy={68} r={6} fill="#ffffff" stroke="#d99500" strokeWidth={2.4} />
      </g>
      <defs>
        <linearGradient id="ludoCentre" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#be1f7a" />
        </linearGradient>
      </defs>
    </Frame>
  );
}

/** A partially solved word row. */
function ArtDaily() {
  const tile = (i: number, fill: string, letter: string) => (
    <g key={i}>
      <rect x={22 + i * 24} y={26} width={20} height={28} rx={4} fill={fill} />
      <text
        x={32 + i * 24}
        y={46}
        textAnchor="middle"
        fontSize={14}
        fontWeight="800"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
      >
        {letter}
      </text>
    </g>
  );
  return (
    <Frame>
      <rect width={160} height={80} fill="#1b1530" />
      {tile(0, "#3a3357", "P")}
      {tile(1, "#0a7355", "L")}
      {tile(2, "#8a5300", "A")}
      {tile(3, "#0a7355", "Y")}
      {tile(4, "#3a3357", "S")}
    </Frame>
  );
}

const ART: Record<string, () => React.ReactElement> = {
  "2048": Art2048,
  snake: ArtSnake,
  flappy: ArtFlappy,
  ludo: ArtLudo,
  daily: ArtDaily,
};

/** Falls back to a gradient block for a game with no art yet. */
export function GameArt({ gameId }: { gameId: string }) {
  const Art = ART[gameId];
  if (Art) return <Art />;
  return (
    <div
      aria-hidden="true"
      className="h-full w-full [background-image:var(--gradient-cta)]"
    />
  );
}

export function hasGameArt(gameId: string): boolean {
  return gameId in ART;
}
