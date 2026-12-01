import type { GrowthStage } from "../growth";
import type { HealthTier } from "../plantHealth";

const INK = "#5a3a2e";
const LEAF = "M0 0 C-8 -2 -26 -8 -32 -26 C-15 -28 -3 -16 0 0Z";
const STAR = "M0 -8 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z";

// Leaf colours follow health, like the grown plant.
const COLORS: Record<HealthTier, { leaf: string; seedLeaf: string; stem: string; droop: number }> = {
  thriving: { leaf: "#86e07f", seedLeaf: "#a8e89a", stem: "#4fa84f", droop: 0 },
  okay: { leaf: "#7acd78", seedLeaf: "#a8e89a", stem: "#5aaa55", droop: 0 },
  thirsty: { leaf: "#c3cf6a", seedLeaf: "#d4dc8a", stem: "#9aa84f", droop: 18 },
  stressed: { leaf: "#bba76c", seedLeaf: "#cbbb88", stem: "#8c7d4f", droop: 32 },
};

const PEBBLES: [number, number, number][] = [
  [-40, 18, 11], [-17, 14, 11], [6, 17, 11], [29, 13, 11], [47, 20, 9],
  [-44, 40, 10], [-22, 37, 11], [1, 40, 11], [24, 36, 11], [44, 42, 9],
];

function Cup() {
  return (
    <g>
      <path d="M-60 0 H60 L50 100 Q0 112 -50 100 Z" fill="#e4f6ff" fillOpacity="0.85" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <g fill="#b0703f" stroke={INK} strokeWidth="2">
        {PEBBLES.map(([x, y, r]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <g fill="#fff" opacity="0.5">
        <circle cx="-44" cy="14" r="3" />
        <circle cx="2" cy="13" r="3" />
        <circle cx="25" cy="9" r="3" />
        <circle cx="-26" cy="33" r="3" />
      </g>
      <path d="M-50 30 L-44 88" stroke="#fff" strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
      <rect x="-66" y="-8" width="132" height="14" rx="7" fill="#f2fbff" stroke={INK} strokeWidth="4" />
    </g>
  );
}

function Face({ stage, tier }: { stage: GrowthStage; tier: HealthTier }) {
  const cheeks = tier === "stressed" ? 0.25 : tier === "thirsty" ? 0.4 : 0.6;
  const sleepy = stage === "seed" && (tier === "thriving" || tier === "okay");
  return (
    <g>
      <g fill="#ff8f9c" opacity={cheeks}>
        <ellipse cx="-32" cy="76" rx="7" ry="4" />
        <ellipse cx="32" cy="76" rx="7" ry="4" />
      </g>
      {sleepy && (
        <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round">
          <path d="M-24 64 Q-18 68 -12 64" />
          <path d="M12 64 Q18 68 24 64" />
          <path d="M-6 78 Q0 81 6 78" />
        </g>
      )}
      {!sleepy && tier !== "stressed" && (
        <g>
          <g fill={INK}>
            <ellipse cx="-18" cy="64" rx="5.5" ry="6.5" />
            <ellipse cx="18" cy="64" rx="5.5" ry="6.5" />
          </g>
          <g fill="#fff">
            <circle cx="-19.5" cy="62" r="2" />
            <circle cx="16.5" cy="62" r="2" />
          </g>
        </g>
      )}
      {tier === "stressed" && (
        <g fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-26 58 L-14 64 L-26 70" />
          <path d="M26 58 L14 64 L26 70" />
        </g>
      )}
      {!sleepy && tier === "thriving" && (
        <path d="M-9 74 Q0 88 9 74 Z" fill="#d6495a" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      )}
      {!sleepy && tier === "okay" && (
        <path d="M-8 76 Q0 84 8 76" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      )}
      {tier === "thirsty" && (
        <>
          <path d="M-9 80 Q-4.5 75 0 80 T9 80" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path className="sweat" d="M46 52 Q39 63 46 68 Q53 63 46 52Z" fill="#8fd3ff" stroke={INK} strokeWidth="2.5" />
        </>
      )}
      {tier === "stressed" && <path d="M-9 84 Q0 74 9 84" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
    </g>
  );
}

function Stem({ height, color }: { height: number; color: string }) {
  return (
    <g>
      <path d={`M0 -6 V${-height}`} stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d={`M0 -6 V${-height}`} stroke={color} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function SeedLeaves({ y, color, droop }: { y: number; color: string; droop: number }) {
  return (
    <g>
      <ellipse cx="-17" cy={y} rx="17" ry="9" transform={`rotate(${-18 + droop} -17 ${y})`} fill={color} stroke={INK} strokeWidth="3" />
      <ellipse cx="17" cy={y} rx="17" ry="9" transform={`rotate(${18 - droop} 17 ${y})`} fill={color} stroke={INK} strokeWidth="3" />
    </g>
  );
}

function LeafPair({ y, scale, color, droop }: { y: number; scale: number; color: string; droop: number }) {
  return (
    <g>
      <path d={LEAF} transform={`translate(0 ${y}) rotate(${10 - droop}) scale(${scale})`} fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d={LEAF} transform={`translate(0 ${y}) scale(${-scale} ${scale}) rotate(${10 - droop})`} fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
}

function Seed() {
  return (
    <g>
      <ellipse cx="0" cy="-10" rx="15" ry="11" fill="#c98b4b" stroke={INK} strokeWidth="3" />
      <path d="M-6 -14 Q0 -18 6 -14" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Plant({ stage, tier }: { stage: GrowthStage; tier: HealthTier }) {
  const c = COLORS[tier];
  switch (stage) {
    case "seed":
      return (
        <g>
          <Seed />
          <text x="18" y="-34" fontSize="16" fontWeight="800" fill={INK}>z</text>
          <text x="30" y="-50" fontSize="12" fontWeight="800" fill={INK}>z</text>
        </g>
      );
    case "sprouting":
      return (
        <g>
          <path d="M2 -18 Q10 -34 2 -44 Q-4 -50 -8 -44" fill="none" stroke={c.stem} strokeWidth="7" strokeLinecap="round" />
          <path d="M2 -18 Q10 -34 2 -44 Q-4 -50 -8 -44" fill="none" stroke="#b8f0a4" strokeWidth="3" strokeLinecap="round" />
          <Seed />
          <path d="M-4 -20 L0 -12 L-3 -5" fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    case "sprout":
      return (
        <g>
          <Stem height={48} color={c.stem} />
          <SeedLeaves y={-52} color={c.seedLeaf} droop={c.droop} />
        </g>
      );
    case "seedling":
      return (
        <g>
          <Stem height={80} color={c.stem} />
          <SeedLeaves y={-38} color={c.seedLeaf} droop={c.droop} />
          <LeafPair y={-70} scale={1} color={c.leaf} droop={c.droop} />
        </g>
      );
    case "grown":
      return (
        <g>
          <Stem height={104} color={c.stem} />
          <LeafPair y={-30} scale={1.15} color={c.leaf} droop={c.droop} />
          <LeafPair y={-62} scale={1.05} color={c.leaf} droop={c.droop} />
          <path d="M0 -100 C-11 -108 -12 -124 0 -136 C12 -124 11 -108 0 -100Z" fill={c.seedLeaf} stroke={INK} strokeWidth="3" />
        </g>
      );
  }
}

/** The plant at its growth stage, in a glass cup of clay pebbles. */
export function GrowthSprite({ stage, tier }: { stage: GrowthStage; tier: HealthTier }) {
  return (
    <svg className="sprite" viewBox="0 0 200 232" aria-hidden="true">
      {tier === "thriving" && (
        <g fill="#ffd54a" stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
          <path className="twinkle t1" d={STAR} transform="translate(32 76)" />
          <path className="twinkle t2" d={STAR} transform="translate(170 60) scale(0.8)" />
          <path className="twinkle t3" d={STAR} transform="translate(164 116) scale(0.6)" />
        </g>
      )}
      <g transform="translate(100 120)">
        <Plant stage={stage} tier={tier} />
        <Cup />
        <Face stage={stage} tier={tier} />
      </g>
    </svg>
  );
}
