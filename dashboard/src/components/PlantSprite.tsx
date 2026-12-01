import type { HealthTier } from "../plantHealth";

const OUTLINE = "#5a3a2e";

type Pose = {
  lean: number; // whole-plant lean in degrees
  side: number; // side-leaf angle (negative = droop)
  bud: number; // top-leaf bend
  leaf: string;
  leafLight: string;
  stem: string;
  pot: string;
  soil: string;
};

const POSES: Record<HealthTier, Pose> = {
  thriving: { lean: 0, side: 10, bud: 0, leaf: "#86e07f", leafLight: "#b0f0a4", stem: "#4fa84f", pot: "#ffb59a", soil: "#7a4e3a" },
  okay: { lean: 0, side: 0, bud: 0, leaf: "#7acd78", leafLight: "#9bdd94", stem: "#4f9f4f", pot: "#f9b394", soil: "#7a4e3a" },
  thirsty: { lean: -6, side: -38, bud: 22, leaf: "#c3cf6a", leafLight: "#d8e08e", stem: "#9aa84f", pot: "#f0ba9f", soil: "#b58a66" },
  stressed: { lean: -14, side: -68, bud: 55, leaf: "#bba76c", leafLight: "#d0bf8a", stem: "#8c7d4f", pot: "#e2bcab", soil: "#c4a07c" },
};

const LEFT_LEAF = "M0 0 C-10 -2 -34 -10 -42 -34 C-20 -36 -4 -22 0 0Z";
const BUD_LEAF = "M0 0 C-13 -8 -15 -26 0 -40 C15 -26 13 -8 0 0Z";
const STAR = "M0 -9 Q1.5 -1.5 9 0 Q1.5 1.5 0 9 Q-1.5 1.5 -9 0 Q-1.5 -1.5 0 -9Z";

function at(x: number, y: number, extra = "") {
  return `translate(${x}px, ${y}px) ${extra}`.trim();
}

export function PlantSprite({ tier }: { tier: HealthTier }) {
  const p = POSES[tier];

  return (
    <svg className="sprite" viewBox="0 0 200 232" aria-hidden="true">
      {tier === "thriving" && (
        <g fill="#ffd54a" stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round">
          <path className="twinkle t1" d={STAR} transform="translate(30 70)" />
          <path className="twinkle t2" d={STAR} transform="translate(172 52) scale(0.8)" />
          <path className="twinkle t3" d={STAR} transform="translate(166 120) scale(0.6)" />
          <path className="twinkle t2" d={STAR} transform="translate(24 128) scale(0.55)" />
        </g>
      )}

      {/* Plant */}
      <g className="tx" style={{ transform: at(100, 132, `rotate(${p.lean}deg) translate(-100px, -132px)`) }}>
        <path d="M100 134 Q100 100 100 74" fill="none" stroke={OUTLINE} strokeWidth="9" strokeLinecap="round" />
        <path className="tx" d="M100 134 Q100 100 100 74" fill="none" style={{ stroke: p.stem }} strokeWidth="4" strokeLinecap="round" />

        <g className="tx" style={{ transform: at(100, 116, `rotate(${p.side}deg)`) }}>
          <path className="tx" d={LEFT_LEAF} style={{ fill: p.leaf }} stroke={OUTLINE} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M-6 -6 C-14 -10 -24 -18 -30 -26" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="tx" style={{ transform: at(100, 104, `scale(-1, 1) rotate(${p.side}deg)`) }}>
          <path className="tx" d={LEFT_LEAF} style={{ fill: p.leaf }} stroke={OUTLINE} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M-6 -6 C-14 -10 -24 -18 -30 -26" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="tx" style={{ transform: at(100, 76, `rotate(${p.bud}deg)`) }}>
          <path className="tx" d={BUD_LEAF} style={{ fill: p.leafLight }} stroke={OUTLINE} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M0 -6 L0 -28" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Flower, thriving only */}
        <g className="flower" style={{ opacity: tier === "thriving" ? 1 : 0 }} transform="translate(100 30)">
          <g fill="#ff9fb8" stroke={OUTLINE} strokeWidth="2.5">
            <circle cy="-9" r="6.5" />
            <circle cx="8.6" cy="-2.8" r="6.5" />
            <circle cx="5.3" cy="7.3" r="6.5" />
            <circle cx="-5.3" cy="7.3" r="6.5" />
            <circle cx="-8.6" cy="-2.8" r="6.5" />
          </g>
          <circle r="5.5" fill="#ffd54a" stroke={OUTLINE} strokeWidth="2.5" />
        </g>
      </g>

      {/* Pot */}
      <path className="tx" d="M52 150 H148 L138 214 Q100 228 62 214 Z" style={{ fill: p.pot }} stroke={OUTLINE} strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 160 L66 206" stroke="#fff" strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" />
      <rect className="tx" x="40" y="128" width="120" height="26" rx="13" style={{ fill: p.pot }} stroke={OUTLINE} strokeWidth="4" />
      <ellipse className="tx" cx="100" cy="133" rx="46" ry="6" style={{ fill: p.soil }} stroke={OUTLINE} strokeWidth="2.5" />

      {/* Cheeks */}
      <g fill="#ff8f9c" opacity={tier === "stressed" ? 0.25 : tier === "thirsty" ? 0.4 : 0.7}>
        <ellipse cx="66" cy="187" rx="8" ry="5" />
        <ellipse cx="134" cy="187" rx="8" ry="5" />
      </g>

      {/* Eyes */}
      {tier !== "stressed" && (
        <g className="eyes">
          {[80, 120].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="176" rx={tier === "thirsty" ? 6 : 7} ry={tier === "thirsty" ? 6 : 9} fill={OUTLINE} />
              <circle cx={x - 2.4} cy={tier === "thirsty" ? 173.5 : 172} r="2.8" fill="#fff" />
              <circle cx={x + 2.4} cy={tier === "thirsty" ? 178 : 180} r="1.3" fill="#fff" />
            </g>
          ))}
          {tier === "thirsty" && (
            <g fill="none" stroke={OUTLINE} strokeWidth="2.5" strokeLinecap="round">
              <path d="M72 163 L88 167" />
              <path d="M128 163 L112 167" />
            </g>
          )}
        </g>
      )}
      {tier === "stressed" && (
        <g fill="none" stroke={OUTLINE} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M74 169 L88 177 L74 185" />
          <path d="M126 169 L112 177 L126 185" />
        </g>
      )}

      {/* Mouth */}
      {tier === "thriving" && (
        <g>
          <path d="M91 189 Q100 205 109 189 Z" fill="#d6495a" stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M95 197 Q100 192 105 197 Q100 202 95 197Z" fill="#ff8f9c" />
        </g>
      )}
      {tier === "okay" && (
        <path d="M92 190 Q100 198 108 190" fill="none" stroke={OUTLINE} strokeWidth="3" strokeLinecap="round" />
      )}
      {tier === "thirsty" && (
        <path d="M91 194 Q95.5 189 100 194 T109 194" fill="none" stroke={OUTLINE} strokeWidth="3" strokeLinecap="round" />
      )}
      {tier === "stressed" && (
        <path d="M91 199 Q100 188 109 199" fill="none" stroke={OUTLINE} strokeWidth="3" strokeLinecap="round" />
      )}

      {/* Extras */}
      {tier === "thirsty" && (
        <path className="sweat" d="M146 160 Q138 172 146 178 Q154 172 146 160Z" fill="#8fd3ff" stroke={OUTLINE} strokeWidth="2.5" strokeLinejoin="round" />
      )}
      {tier === "stressed" && (
        <>
          <path className="tear" d="M72 186 Q66 196 72 201 Q78 196 72 186Z" fill="#8fd3ff" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          <path className="tear t2" d="M128 186 Q122 196 128 201 Q134 196 128 186Z" fill="#8fd3ff" stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
          <path d="M150 226 C158 216 172 216 180 224 C170 232 158 232 150 226Z" fill={p.leaf} stroke={OUTLINE} strokeWidth="3" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
