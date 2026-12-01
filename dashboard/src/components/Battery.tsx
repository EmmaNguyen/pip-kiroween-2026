import { batteryLevel, type BatteryInfo, type BatteryLevel } from "../battery";

const FILL: Record<BatteryLevel, string> = { good: "#5fd36f", mid: "#ff9a4a", low: "#ff6f6f" };

export function BatteryIcon({ info }: { info: BatteryInfo }) {
  const level = batteryLevel(info);
  const width = Math.max(4, Math.round((Math.min(100, Math.max(0, info.level)) / 100) * 66));
  return (
    <svg className="battery-icon" viewBox="0 0 84 34" role="img" aria-label={`Battery ${info.level} percent${info.charging ? ", charging" : ""}`}>
      <rect x="1.5" y="1.5" width="74" height="31" rx="7" fill="#fff" stroke="#5a3a2e" strokeWidth="3" />
      <rect x="76" y="10" width="6.5" height="14" rx="2" fill="#5a3a2e" />
      <rect x="6" y="6" width={width} height="22" rx="4" fill={FILL[level]} />
      <text x="38.5" y="22.5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#5a3a2e">
        {Math.round(info.level)}%
      </text>
      {info.charging === true && (
        <path d="M66 3 l-8 15 h7 l-4 13 12 -18 h-7 l5 -10z" fill="#ffd54a" stroke="#5a3a2e" strokeWidth="1.5" strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function PhoneIcon() {
  return (
    <svg className="phone-icon" viewBox="0 0 22 32" aria-hidden="true">
      <rect x="2" y="2" width="18" height="28" rx="4" fill="#fff" stroke="#5a3a2e" strokeWidth="2.5" />
      <circle cx="11" cy="8" r="2" fill="#5a3a2e" />
    </svg>
  );
}
