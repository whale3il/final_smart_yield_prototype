import { useMemo } from "react";
import type { FactorAssessment, FactorStatus } from "@/lib/crop-model";

// ============================================================================
// PLANT HEALTH VISUAL
// ============================================================================
// An ORIGINAL SVG illustration (not a stock photo) that reacts live to the
// model's output. No image-generation or stock-photo tool was available to
// build this, and pulling real photos off the web into a deliverable raises
// copyright problems anyway -- so this is a deliberately stylized, hand-built
// visualization driven directly by your data, which is arguably more useful
// for a defense than a static photo would be: it visibly changes when you
// change the inputs.
//
// Visual logic (grounded in defense_nutrient_science_reference.md):
//   - Base leaf color: green -> yellow-green -> yellow, driven by overall
//     yield tier and specifically by nitrogen status (chlorosis -- nitrogen
//     deficiency yellows OLDER/LOWER leaves first, since nitrogen is mobile
//     within the plant).
//   - Scorched/brown leaf margins: potassium deficiency (K governs water
//     regulation and cell wall strength; deficiency shows as necrotic edges,
//     also starting on older leaves).
//   - Purple/dull tinge + smaller size: phosphorus deficiency (P drives
//     energy-intensive growth -- stunted, sometimes anthocyanin-purpled).
//   - Wilting / drooping posture: low soil moisture (stomatal closure,
//     turgor loss).
//   - Dark spotting + slumped stems: excess moisture / waterlogging (root
//     rot, fungal risk).
//   - Crop-family accent icon: a small badge indicating what's actually
//     harvested (grain head for cereals, root swell for tubers, fruit for
//     vine crops, pods for legumes) since the six crops aren't botanically
//     interchangeable even though they share this illustration engine.
// ============================================================================

export type CropFamily = "cereal" | "root_tuber" | "vine_fruit" | "legume";

interface PlantHealthVisualProps {
  cropFamily: CropFamily;
  yieldRatio: number; // predicted yield / maximum yield, 0-1+
  assessments: FactorAssessment[];
  className?: string;
}

function worstStatus(assessments: FactorAssessment[], factor: string): FactorStatus | null {
  const a = assessments.find((x) => x.factor === factor);
  return a ? a.status : null;
}

function isLowish(s: FactorStatus | null) {
  return s === "low" || s === "very_low";
}
function isHighish(s: FactorStatus | null) {
  return s === "high" || s === "very_high";
}

// Interpolate leaf color across the green -> yellow -> brown spectrum
function leafColor(
  yieldRatio: number,
  nStatus: FactorStatus | null,
): { fill: string; stroke: string } {
  const nLow = isLowish(nStatus);
  const severity = nStatus === "very_low" ? 1 : nStatus === "low" ? 0.55 : 0;
  const overall = Math.max(0, Math.min(1, 1 - yieldRatio));
  const t = Math.max(severity, overall * 0.6); // 0 = healthy green, 1 = yellow

  if (!nLow && overall < 0.15) return { fill: "#4c9a4c", stroke: "#2f6b2f" };

  // Green (#4c9a4c) -> Yellow-green (#9bbf3f) -> Yellow (#e0c53d)
  const stops: [number, string, string][] = [
    [0, "#4c9a4c", "#2f6b2f"],
    [0.5, "#9bbf3f", "#748a2a"],
    [1, "#e0c53d", "#a68a1f"],
  ];
  let lo = stops[0],
    hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }
  const span = hi[0] - lo[0] || 1;
  const localT = (t - lo[0]) / span;
  const mix = (colorA: string, colorB: string) => {
    const ah = parseInt(colorA.slice(1), 16),
      bh = parseInt(colorB.slice(1), 16);
    const ar = (ah >> 16) & 255,
      ag = (ah >> 8) & 255,
      ab = ah & 255;
    const br = (bh >> 16) & 255,
      bg = (bh >> 8) & 255,
      bb = bh & 255;
    const r = Math.round(ar + (br - ar) * localT);
    const g = Math.round(ag + (bg - ag) * localT);
    const b = Math.round(ab + (bb - ab) * localT);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };
  return { fill: mix(lo[1], hi[1]), stroke: mix(lo[2], hi[2]) };
}

function Leaf({
  d,
  transform,
  fill,
  stroke,
  scorched,
  purpled,
}: {
  d: string;
  transform: string;
  fill: string;
  stroke: string;
  scorched: boolean;
  purpled: boolean;
}) {
  return (
    <g transform={transform}>
      <path
        d={d}
        fill={purpled ? "#8a6fa0" : fill}
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {scorched && (
        <path
          d={d}
          fill="none"
          stroke="#7a4a24"
          strokeWidth={3}
          strokeLinejoin="round"
          opacity={0.55}
          pathLength={100}
          strokeDasharray="14 86"
          strokeDashoffset={-2}
        />
      )}
    </g>
  );
}

export function PlantHealthVisual({
  cropFamily,
  yieldRatio,
  assessments,
  className,
}: PlantHealthVisualProps) {
  const nStatus = worstStatus(assessments, "nitrogen");
  const pStatus = worstStatus(assessments, "phosphorus");
  const kStatus = worstStatus(assessments, "potassium");
  const mStatus = worstStatus(assessments, "moisture");
  const tStatus = worstStatus(assessments, "temperature");

  const wilted = isLowish(mStatus);
  const waterlogged = isHighish(mStatus);
  const scorched = isLowish(kStatus);
  const purpled = isLowish(pStatus) && pStatus === "very_low";
  const stunted = isLowish(pStatus);
  const heatStressed = isHighish(tStatus);
  const coldStressed = isLowish(tStatus);

  const { fill, stroke } = useMemo(() => leafColor(yieldRatio, nStatus), [yieldRatio, nStatus]);

  const scale = stunted ? 0.82 : 1;
  const droopAngle = wilted ? 22 : waterlogged ? 14 : 0;
  const stemBow = wilted ? "M100,190 Q95,140 100,90" : "M100,190 Q100,140 100,90";

  const leafPaths = [
    {
      d: "M0,0 C-28,-10 -38,-38 -22,-58 C-6,-42 4,-16 0,0 Z",
      x: 68,
      y: 118,
      rot: -35 - droopAngle,
    },
    { d: "M0,0 C28,-10 38,-38 22,-58 C6,-42 -4,-16 0,0 Z", x: 132, y: 118, rot: 35 + droopAngle },
    {
      d: "M0,0 C-30,-6 -42,-32 -26,-54 C-8,-40 2,-14 0,0 Z",
      x: 62,
      y: 88,
      rot: -28 - droopAngle * 0.7,
    },
    {
      d: "M0,0 C30,-6 42,-32 26,-54 C8,-40 -2,-14 0,0 Z",
      x: 138,
      y: 88,
      rot: 28 + droopAngle * 0.7,
    },
    {
      d: "M0,0 C-14,-30 -6,-58 12,-70 C20,-46 14,-16 0,0 Z",
      x: 100,
      y: 66,
      rot: -6 - droopAngle * 0.4,
    },
    {
      d: "M0,0 C14,-30 6,-58 -12,-70 C-20,-46 -14,-16 0,0 Z",
      x: 100,
      y: 60,
      rot: 6 + droopAngle * 0.4,
    },
  ];

  return (
    <div className={className}>
      <svg
        viewBox="0 0 200 220"
        className="h-full w-full"
        role="img"
        aria-label="Illustrated plant health status based on predicted yield and input parameters"
      >
        <ellipse cx="100" cy="204" rx="52" ry="8" fill="#5b4632" opacity={0.35} />
        <path d="M60,210 C55,195 145,195 140,210 L138,220 L62,220 Z" fill="#7a5a3a" />

        <g
          transform={`translate(0,0) scale(${scale}) translate(${(1 - scale) * 100},${(1 - scale) * 220})`}
        >
          <path
            d={stemBow}
            stroke="#4a7a3a"
            strokeWidth={7}
            fill="none"
            strokeLinecap="round"
            opacity={waterlogged ? 0.6 : 1}
          />

          {leafPaths.map((leaf, i) => (
            <Leaf
              key={i}
              d={leaf.d}
              transform={`translate(${leaf.x},${leaf.y}) rotate(${leaf.rot})`}
              fill={fill}
              stroke={stroke}
              scorched={scorched}
              purpled={purpled}
            />
          ))}

          {/* Crop-family accent: what's actually harvested */}
          {cropFamily === "cereal" && (
            <g transform="translate(100,44)">
              <ellipse
                cx="0"
                cy="0"
                rx="7"
                ry="18"
                fill="#d8b25a"
                stroke="#a8823a"
                strokeWidth={1.2}
              />
              <ellipse
                cx="0"
                cy="-14"
                rx="6"
                ry="9"
                fill="#e2c06a"
                stroke="#a8823a"
                strokeWidth={1}
              />
            </g>
          )}
          {cropFamily === "root_tuber" && (
            <g transform="translate(100,205)" opacity={0.9}>
              <ellipse
                cx="0"
                cy="0"
                rx="20"
                ry="12"
                fill="#c98a4b"
                stroke="#8a5a2a"
                strokeWidth={1.5}
              />
              <ellipse
                cx="-14"
                cy="4"
                rx="10"
                ry="7"
                fill="#c98a4b"
                stroke="#8a5a2a"
                strokeWidth={1.2}
              />
              <ellipse
                cx="14"
                cy="4"
                rx="10"
                ry="7"
                fill="#c98a4b"
                stroke="#8a5a2a"
                strokeWidth={1.2}
              />
            </g>
          )}
          {cropFamily === "vine_fruit" && (
            <g transform="translate(112,80)">
              <circle
                r="14"
                fill={fill === "#4c9a4c" ? "#d84c3c" : "#c9a23c"}
                stroke="#8a2a1a"
                strokeWidth={1.5}
                opacity={0.95}
              />
              <path
                d="M0,-14 L-3,-19 M0,-14 L3,-19"
                stroke="#4a7a3a"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </g>
          )}
          {cropFamily === "legume" && (
            <g transform="translate(88,72) rotate(-15)">
              <path
                d="M-4,-16 C-14,-14 -14,14 -4,16 C-2,16 -2,-16 -4,-16 Z"
                fill="#7aa04a"
                stroke="#4a7a2a"
                strokeWidth={1.2}
              />
              <circle cx="-8" cy="-9" r="2.6" fill="#5a8a3a" />
              <circle cx="-9" cy="0" r="2.6" fill="#5a8a3a" />
              <circle cx="-8" cy="9" r="2.6" fill="#5a8a3a" />
            </g>
          )}

          {waterlogged && (
            <>
              <circle cx="72" cy="150" r="2.5" fill="#3a5a2a" opacity={0.5} />
              <circle cx="126" cy="160" r="2" fill="#3a5a2a" opacity={0.5} />
              <circle cx="95" cy="130" r="2" fill="#3a5a2a" opacity={0.5} />
            </>
          )}
        </g>

        {heatStressed && (
          <g transform="translate(158,28)" opacity={0.85}>
            <path d="M0,-14 C4,-8 4,-2 0,2 C-4,-2 -4,-8 0,-14 Z" fill="#e0592f" />
            <path d="M0,-6 C2,-2 2,2 0,4 C-2,2 -2,-2 0,-6 Z" fill="#f5b23a" />
          </g>
        )}
        {coldStressed && (
          <g transform="translate(158,28)" stroke="#5aa8d8" strokeWidth={2} opacity={0.85}>
            <line x1="0" y1="-10" x2="0" y2="10" />
            <line x1="-9" y1="-5" x2="9" y2="5" />
            <line x1="-9" y1="5" x2="9" y2="-5" />
          </g>
        )}
        {wilted && (
          <g transform="translate(158,28)" opacity={0.85}>
            <path
              d="M0,-10 C6,-4 6,4 0,12 C-6,4 -6,-4 0,-10 Z"
              fill="none"
              stroke="#c9822a"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>
    </div>
  );
}

export const CROP_FAMILY: Record<string, CropFamily> = {
  maize: "cereal",
  cassava: "root_tuber",
  tomato: "vine_fruit",
  watermelon: "vine_fruit",
  groundnut: "legume",
  soybean: "legume",
};
