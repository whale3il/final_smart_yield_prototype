import { OOD_STATS, type OodStats } from "./ood-stats";

// ============================================================================
// THREE-LAYER OUT-OF-DISTRIBUTION DETECTION
// ============================================================================
// Mirrors the architecture in code3_predict_tomato_farm.py:
//   Layer 1 -- Physical bounds check: is each individual value within the
//              range actually observed in the training data for this crop?
//   Layer 2 -- Mahalanobis distance check: even if every value is
//              individually plausible, is this particular COMBINATION of
//              values statistically unusual relative to the training
//              distribution? (e.g. very high N with very low moisture and
//              very high pH together, even if each alone is in-range)
//   Layer 3 -- Only runs if layers 1 and 2 both pass: the actual yield
//              model prediction (CropYieldModel -- see engine.ts).
//
// A sample that fails layer 1 or 2 is REJECTED with a specific, human
// -readable reason -- exactly the "why" the physical-layer-only version of
// this app was missing, and exactly why entering something like N=1600
// kg/ha for tomato should stop the prediction with an explanation instead
// of silently producing a generic "optimal" recommendation.
// ============================================================================

export interface Sample {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  moisture: number;
  temperature: number;
  ph: number;
}

export interface PhysicalCheckResult {
  pass: boolean;
  reason: string | null;
  violations: string[];
}

export interface MahalanobisCheckResult {
  pass: boolean;
  distance: number;
  threshold: number;
}

export interface OodResult {
  physical: PhysicalCheckResult;
  statistical: MahalanobisCheckResult;
  accepted: boolean;
  rejectionReason: string | null;
}

function physicalCheck(sample: Sample, stats: OodStats): PhysicalCheckResult {
  const checks: [number, { min: number; max: number }, string, string][] = [
    [sample.nitrogen, stats.physical.N, "N", "Nitrogen"],
    [sample.phosphorus, stats.physical.P, "P", "Phosphorus"],
    [sample.potassium, stats.physical.K, "K", "Potassium"],
    [sample.moisture, stats.physical.moisture, "moisture", "Soil moisture"],
    [sample.temperature, stats.physical.temp, "temp", "Temperature"],
    [sample.ph, stats.physical.pH, "pH", "Soil pH"],
  ];

  const violations: string[] = [];
  for (const [value, bounds, short, label] of checks) {
    if (value < bounds.min) {
      violations.push(
        `${label} = ${value.toFixed(1)} is below the lowest value ever observed in the ${short === "pH" ? "" : "kg/ha "}training data for this crop (${bounds.min.toFixed(1)})`,
      );
    } else if (value > bounds.max) {
      violations.push(
        `${label} = ${value.toFixed(1)} exceeds the highest value ever observed in the training data for this crop (${bounds.max.toFixed(1)})`,
      );
    }
  }

  return {
    pass: violations.length === 0,
    reason: violations.length > 0 ? violations[0] : null,
    violations,
  };
}

function mahalanobisDistance(sample: Sample, stats: OodStats): number {
  const x = [
    sample.nitrogen,
    sample.phosphorus,
    sample.potassium,
    sample.moisture,
    sample.temperature,
    sample.ph,
  ];
  const diff = x.map((v, i) => v - stats.meanVec[i]);

  // distance^2 = diff^T * invCov * diff
  const n = diff.length;
  let result = 0;
  for (let i = 0; i < n; i++) {
    let rowSum = 0;
    for (let j = 0; j < n; j++) {
      rowSum += stats.invCovMatrix[i][j] * diff[j];
    }
    result += diff[i] * rowSum;
  }
  return Math.sqrt(Math.max(result, 0));
}

function mahalanobisCheck(sample: Sample, stats: OodStats): MahalanobisCheckResult {
  const distance = mahalanobisDistance(sample, stats);
  return { pass: distance <= stats.threshold, distance, threshold: stats.threshold };
}

/**
 * Runs the full three-layer check. Layer 3 (the actual yield prediction) is
 * the caller's responsibility -- this function only decides whether it
 * should run at all, exactly like the Python pipeline's `predict_farm`.
 */
export function checkOutOfDistribution(cropSlug: string, sample: Sample): OodResult {
  const stats = OOD_STATS[cropSlug];
  if (!stats) {
    // No stats computed for this slug (shouldn't happen for the 7 known
    // configs) -- fail open rather than blocking prediction entirely.
    return {
      physical: { pass: true, reason: null, violations: [] },
      statistical: { pass: true, distance: 0, threshold: 0 },
      accepted: true,
      rejectionReason: null,
    };
  }

  const physical = physicalCheck(sample, stats);
  const statistical = mahalanobisCheck(sample, stats);

  let rejectionReason: string | null = null;
  if (!physical.pass) {
    rejectionReason = `Physical bounds check failed: ${physical.reason}`;
  } else if (!statistical.pass) {
    rejectionReason = `Statistical (Mahalanobis) check failed: this combination of values has a distance of ${statistical.distance.toFixed(2)} from the typical training distribution, exceeding the threshold of ${statistical.threshold.toFixed(2)}. Each individual value may look plausible, but this specific combination is unusual -- double-check for a data entry error or an unusual field condition.`;
  }

  return {
    physical,
    statistical,
    accepted: physical.pass && statistical.pass,
    rejectionReason,
  };
}
