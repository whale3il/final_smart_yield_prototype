// ============================================================================
// GENERALIZED CROP YIELD MODEL ENGINE (TypeScript port)
// ============================================================================
// Ported directly from the validated Python engine (crop_yield_model.py) used
// to build every crop's synthetic dataset. This is a deterministic,
// physics/agronomy-based model -- Gaussian response curves around each
// factor's optimum, pH availability modifiers, nutrient interactions, Liebig
// co-limitation (harmonic mean), and Mitscherlich diminishing returns -- NOT
// a trained statistical/ML model. No .pkl or scikit-learn artifact exists for
// any crop; this is the real, tested calculation the rest of the project was
// built and validated against, ported so it can run client-side without a
// Python backend.
//
// Every crop-specific number lives in a CropConfig (see configs.ts) -- this
// file should not need to change when a new crop is added.
// ============================================================================

export interface CropConfig {
  name: string;
  maximumYield: number; // t/ha ceiling for this crop

  // Nutrient optima (kg/ha) and asymmetric curvature [below, above]
  nOptimal: number;
  nCurv: [number, number];
  pOptimal: number;
  pCurv: [number, number];
  kOptimal: number;
  kCurv: [number, number];

  // Nutrient weights (relative importance; should sum to roughly 1.0)
  weightN: number;
  weightP: number;
  weightK: number;

  // pH optima per nutrient + shared curvature
  phOptimalN: number;
  phOptimalP: number;
  phOptimalK: number;
  phCurv: number;

  // Moisture (asymmetric: some crops tolerate excess better than deficit or vice versa)
  moistureOptimal: number;
  moistureCurv: [number, number];

  // Temperature (asymmetric: e.g. tomato fails sharply above optimum)
  tempOptimal: number;
  tempCurv: [number, number];
  tempClipRange?: [number, number]; // physically plausible bounds, default [5, 50]

  // Nutrient interactions (re-derive per crop physiology, don't reuse blindly)
  interactionPOnN?: number;
  interactionKOnN?: number;
  interactionKOnP?: number;

  // Liebig / Mitscherlich calibration
  criticalUptake?: number;
  mitscherlichShape?: number;
}

export interface YieldPrediction {
  yield: number; // observed yield including spatial variability
  yieldUnderlying: number; // yield before spatial variability
  limitingNutrient: "Nitrogen" | "Phosphorus" | "Potassium";
  nitrogenUptake: number;
  phosphorusUptake: number;
  potassiumUptake: number;
  liebigValue: number;
  environmentMultiplier: number;
  moistureEffect: number;
  temperatureEffect: number;
}

export class CropYieldModel {
  constructor(private config: CropConfig) {}

  /** Core asymmetric Gaussian: separate curvature below vs above optimum. */
  private asymGaussian(value: number, optimal: number, curv: [number, number]): number {
    const [curvBelow, curvAbove] = curv;
    const diff = value - optimal;
    const curvature = diff < 0 ? curvBelow : curvAbove;
    return Math.exp(-curvature * diff * diff);
  }

  private phFactor(ph: number, phOptimal: number): number {
    return Math.exp(-this.config.phCurv * (ph - phOptimal) ** 2);
  }

  private moistureFactor(moisture: number): number {
    const moistureCapped = Math.min(moisture, 100);
    return this.asymGaussian(moistureCapped, this.config.moistureOptimal, this.config.moistureCurv);
  }

  private temperatureFactor(temperature: number): number {
    const [lo, hi] = this.config.tempClipRange ?? [5, 50];
    const tempClipped = Math.min(Math.max(temperature, lo), hi);
    return this.asymGaussian(tempClipped, this.config.tempOptimal, this.config.tempCurv);
  }

  private nutrientUptake(nitrogen: number, phosphorus: number, potassium: number, ph: number) {
    const c = this.config;
    const rawN = this.asymGaussian(nitrogen, c.nOptimal, c.nCurv);
    const rawP = this.asymGaussian(phosphorus, c.pOptimal, c.pCurv);
    const rawK = this.asymGaussian(potassium, c.kOptimal, c.kCurv);

    const nPh = this.phFactor(ph, c.phOptimalN);
    const pPh = this.phFactor(ph, c.phOptimalP);
    const kPh = this.phFactor(ph, c.phOptimalK);

    const nAv = rawN * nPh;
    const pAv = rawP * pPh;
    const kAv = rawK * kPh;

    const pHelpN = (c.interactionPOnN ?? 0) * pAv * (1 - nAv);
    const kHelpN = (c.interactionKOnN ?? 0) * kAv * (1 - nAv);
    const kHelpP = (c.interactionKOnP ?? 0) * kAv * (1 - pAv);

    const nInteraction = 1 + pHelpN + kHelpN;
    const pInteraction = 1 + kHelpP;

    const adjN = nAv * c.weightN * nInteraction;
    const adjP = pAv * c.weightP * pInteraction;
    const adjK = kAv * c.weightK;

    return { adjN, adjP, adjK };
  }

  private environmentMultiplier(moisture: number, temperature: number): number {
    return this.moistureFactor(moisture) * this.temperatureFactor(temperature);
  }

  private liebigHarmonic(
    n: number,
    p: number,
    k: number,
  ): { limitingValue: number; limitingNutrient: YieldPrediction["limitingNutrient"] } {
    const eps = 1e-8;
    const nu = Math.max(n, eps);
    const pu = Math.max(p, eps);
    const ku = Math.max(k, eps);
    const reciprocalSum = 1 / nu + 1 / pu + 1 / ku;
    const limitingValue = 3 / reciprocalSum;

    const uptakes: [number, YieldPrediction["limitingNutrient"]][] = [
      [n, "Nitrogen"],
      [p, "Phosphorus"],
      [k, "Potassium"],
    ];
    uptakes.sort((a, b) => a[0] - b[0]);
    return { limitingValue, limitingNutrient: uptakes[0][1] };
  }

  /**
   * Public helper for the recommendation engine: returns each factor's raw
   * 0-1 response score (independent of the other factors) plus which side
   * of the optimum it's on. Used to classify inputs as low/optimal/high
   * without duplicating the Gaussian math elsewhere.
   */
  getFactorScores(
    nitrogen: number,
    phosphorus: number,
    potassium: number,
    moisture: number,
    temperature: number,
    ph: number,
  ) {
    const c = this.config;
    return {
      nitrogen: {
        score: this.asymGaussian(nitrogen, c.nOptimal, c.nCurv),
        value: nitrogen,
        optimal: c.nOptimal,
      },
      phosphorus: {
        score: this.asymGaussian(phosphorus, c.pOptimal, c.pCurv),
        value: phosphorus,
        optimal: c.pOptimal,
      },
      potassium: {
        score: this.asymGaussian(potassium, c.kOptimal, c.kCurv),
        value: potassium,
        optimal: c.kOptimal,
      },
      moisture: {
        score: this.moistureFactor(moisture),
        value: moisture,
        optimal: c.moistureOptimal,
      },
      temperature: {
        score: this.temperatureFactor(temperature),
        value: temperature,
        optimal: c.tempOptimal,
      },
      ph: { score: this.phFactor(ph, c.phOptimalN), value: ph, optimal: c.phOptimalN },
    };
  }

  predict(
    nitrogen: number,
    phosphorus: number,
    potassium: number,
    moisture: number,
    temperature: number,
    ph: number,
    spatialVariability = 1.0,
  ): YieldPrediction {
    const { adjN, adjP, adjK } = this.nutrientUptake(nitrogen, phosphorus, potassium, ph);
    const env = this.environmentMultiplier(moisture, temperature);

    const fnu = adjN * env;
    const fpu = adjP * env;
    const fku = adjK * env;

    const { limitingValue, limitingNutrient } = this.liebigHarmonic(fnu, fpu, fku);

    const criticalUptake = this.config.criticalUptake ?? 0.3;
    const mitscherlichShape = this.config.mitscherlichShape ?? 2.3;

    const normalizedLimit = limitingValue / criticalUptake;
    const underlyingYield =
      this.config.maximumYield * (1 - Math.exp(-mitscherlichShape * normalizedLimit));
    const observedYield = underlyingYield * spatialVariability;

    return {
      yield: observedYield,
      yieldUnderlying: underlyingYield,
      limitingNutrient,
      nitrogenUptake: fnu,
      phosphorusUptake: fpu,
      potassiumUptake: fku,
      liebigValue: limitingValue,
      environmentMultiplier: env,
      moistureEffect: this.moistureFactor(moisture),
      temperatureEffect: this.temperatureFactor(temperature),
    };
  }
}
