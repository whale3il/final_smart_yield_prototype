// ============================================================================
// CROP CONFIGURATIONS (TypeScript port of crop_configs.py)
// ============================================================================
// Numbers marked SOURCED came from a Nigerian/West African field-research
// literature pass; numbers marked ESTIMATED are reasoned placeholders that
// should be checked against a dedicated trial before being trusted beyond a
// prototype. See defense_nutrient_science_reference.md for the full
// biological reasoning behind every parameter here.
// ============================================================================

import type { CropConfig } from "./engine";

// ----------------------------------------------------------------------------
// MAIZE
// ----------------------------------------------------------------------------
export const MAIZE: CropConfig = {
  name: "Maize",
  maximumYield: 10.0, // t/ha, matches GYGA Nigeria potential estimate
  nOptimal: 140,
  nCurv: [0.0003, 0.00004], // SOURCED optimum; above-side curvature loosened (fixes N-excess collapse bug)
  pOptimal: 60,
  pCurv: [0.0003, 0.00006],
  kOptimal: 110,
  kCurv: [0.0003, 0.00005],
  weightN: 0.5,
  weightP: 0.3,
  weightK: 0.2,
  phOptimalN: 6.5,
  phOptimalP: 6.2,
  phOptimalK: 6.5,
  phCurv: 0.2,
  moistureOptimal: 65.0,
  moistureCurv: [0.0035, 0.0035],
  tempOptimal: 28.0,
  tempCurv: [0.0006, 0.0006],
  interactionPOnN: 0.35,
  interactionKOnN: 0.2,
  interactionKOnP: 0.1,
  criticalUptake: 0.3,
  mitscherlichShape: 2.3,
};

// ----------------------------------------------------------------------------
// CASSAVA
// ----------------------------------------------------------------------------
export const CASSAVA: CropConfig = {
  name: "Cassava",
  maximumYield: 35.0, // t/ha fresh root -- SOURCED: NRCRI improved-variety potential (30-35 t/ha)
  nOptimal: 110,
  nCurv: [0.0003, 0.00005], // ESTIMATED, bounded by Cameroon trial + still-rising Nigerian trial data
  pOptimal: 50,
  pCurv: [0.0004, 0.00007],
  kOptimal: 130,
  kCurv: [0.00025, 0.00004],
  weightN: 0.42,
  weightP: 0.17,
  weightK: 0.41, // SOURCED: Nutrient Expert West Africa calibration ratio (0.50:0.21:0.49)
  phOptimalN: 6.0,
  phOptimalP: 5.7,
  phOptimalK: 6.0,
  phCurv: 0.15, // SOURCED range: field sites measured pH 5.18-6.27
  moistureOptimal: 60.0,
  moistureCurv: [0.0012, 0.0025], // asymmetric: gentle below (drought tolerant), firmer above (root rot risk)
  tempOptimal: 27.0,
  tempCurv: [0.0004, 0.0004],
  interactionPOnN: 0.2,
  interactionKOnN: 0.15,
  interactionKOnP: 0.15,
  criticalUptake: 0.25,
  mitscherlichShape: 2.0,
};

// ----------------------------------------------------------------------------
// TOMATO
// ----------------------------------------------------------------------------
export const TOMATO: CropConfig = {
  name: "Tomato",
  maximumYield: 28.0, // t/ha, open-field good-management ceiling (sourced range)
  nOptimal: 140,
  nCurv: [0.00035, 0.00005], // ESTIMATED -- verify against a dedicated N trial
  pOptimal: 90,
  pCurv: [0.00025, 0.00006], // SOURCED: Kano Sudan-savanna trial optimum
  kOptimal: 180,
  kCurv: [0.0002, 0.00004], // ESTIMATED -- K-dominant fruiting crop
  weightN: 0.3,
  weightP: 0.25,
  weightK: 0.45,
  phOptimalN: 6.5,
  phOptimalP: 6.3,
  phOptimalK: 6.5,
  phCurv: 0.12, // SOURCED range 6.0-7.0
  moistureOptimal: 65.0,
  moistureCurv: [0.0055, 0.0055], // tighter than maize -- consistency matters (blossom-end rot)
  tempOptimal: 25.0,
  tempCurv: [0.0004, 0.008], // mild below, sharp above -- fruit-set heat failure
  interactionPOnN: 0.25,
  interactionKOnN: 0.15,
  interactionKOnP: 0.2,
  criticalUptake: 0.28,
  mitscherlichShape: 2.2,
};

// ----------------------------------------------------------------------------
// GROUNDNUT -- nitrogen-fixing legume. Low N optimum (starter dose only),
// STEEP penalty above optimum -- the opposite correction from maize/tomato/
// cassava, because excess soil N suppresses rhizobial nodulation rather than
// just being wasteful.
// ----------------------------------------------------------------------------
export const GROUNDNUT: CropConfig = {
  name: "Groundnut",
  maximumYield: 3.0, // t/ha -- SOURCED: widely-cited Nigerian potential yield (3000 kg/ha)
  nOptimal: 18,
  nCurv: [0.0015, 0.0004], // SOURCED optimum (starter-dose range); steep above -- nodulation suppression, not a hard collapse
  pOptimal: 60,
  pCurv: [0.00035, 0.00006], // SOURCED: Jos Plateau Nigeria P-rate trial optimum
  kOptimal: 50,
  kCurv: [0.0003, 0.00006], // ESTIMATED
  weightN: 0.2,
  weightP: 0.4,
  weightK: 0.4, // N weight deliberately low -- fixation covers most of it
  phOptimalN: 6.0,
  phOptimalP: 6.0,
  phOptimalK: 6.0,
  phCurv: 0.13, // SOURCED range 5.5-7.0
  moistureOptimal: 50.0,
  moistureCurv: [0.0022, 0.0045], // semi-arid crop; dislikes waterlogging (pods need well-drained soil)
  tempOptimal: 29.0,
  tempCurv: [0.0005, 0.0005], // SOURCED range 25-35C
  interactionPOnN: 0.45,
  interactionKOnN: 0.1,
  interactionKOnP: 0.15, // P->N boosted: P is essential for nodulation itself
  criticalUptake: 0.28,
  mitscherlichShape: 2.1,
};

// ----------------------------------------------------------------------------
// WATERMELON -- vine/fruit crop. A THIRD pattern on the N-curvature
// spectrum: moderate tightening above optimum (vine-vs-fruit resource
// trade-off), between the loosened cereal/root curves and groundnut's steep
// legume collapse.
// ----------------------------------------------------------------------------
export const WATERMELON: CropConfig = {
  name: "Watermelon",
  maximumYield: 30.0, // t/ha -- SOURCED: Osun State, Nigeria trial measured result
  nOptimal: 150,
  nCurv: [0.00035, 0.00015], // SOURCED optimum (Osun State trial); moderately steep above -- vine/fruit trade-off
  pOptimal: 45,
  pCurv: [0.0003, 0.00007], // ESTIMATED, bounded by conflicting Nigerian trials + global guidance
  kOptimal: 110,
  kCurv: [0.00022, 0.00005], // ESTIMATED -- K critical for fruit sizing/sugar
  weightN: 0.3,
  weightP: 0.2,
  weightK: 0.5, // K-dominant, even more than tomato
  phOptimalN: 6.4,
  phOptimalP: 6.2,
  phOptimalK: 6.4,
  phCurv: 0.13, // ESTIMATED from general cucurbit guidance
  moistureOptimal: 58.0,
  moistureCurv: [0.0028, 0.0048], // moderate drought tolerance, firm penalty above (fungal disease risk)
  tempOptimal: 28.0,
  tempCurv: [0.0006, 0.0012], // warm-season, moderately heat-tolerant
  interactionPOnN: 0.3,
  interactionKOnN: 0.15,
  interactionKOnP: 0.2,
  criticalUptake: 0.28,
  mitscherlichShape: 2.2,
};

// ----------------------------------------------------------------------------
// SOYBEAN -- the most structurally distinct crop in this set. Unlike
// groundnut/cowpea (indigenous, "promiscuous" legumes), soybean was
// introduced from Asia and Nigerian soils generally lack effective native
// rhizobia for it -- so it needs TWO curve shapes, not one, depending on
// whether the seed was inoculated. See defense_nutrient_science_reference.md
// Section 3 for the full sourced reasoning.
// ----------------------------------------------------------------------------
export const SOYBEAN_INOCULATED: CropConfig = {
  name: "Soybean (inoculated)",
  maximumYield: 3.0, // t/ha -- SOURCED: IITA Northern Nigeria production guide
  nOptimal: 20,
  nCurv: [0.0015, 0.00045], // low starter dose (like groundnut); steep above -- fixation suppression
  pOptimal: 40,
  pCurv: [0.0003, 0.00006], // SOURCED: Kamara et al. northern Nigeria savanna trial
  kOptimal: 55,
  kCurv: [0.00025, 0.00005], // ESTIMATED
  weightN: 0.2,
  weightP: 0.42,
  weightK: 0.38, // P dominant -- documented prerequisite for BNF benefit
  phOptimalN: 6.3,
  phOptimalP: 6.1,
  phOptimalK: 6.3,
  phCurv: 0.14, // ESTIMATED, general legume tolerance 6.0-6.8
  moistureOptimal: 58.0,
  moistureCurv: [0.0025, 0.0035], // ESTIMATED
  tempOptimal: 27.0,
  tempCurv: [0.0005, 0.0006], // ESTIMATED
  interactionPOnN: 0.55,
  interactionKOnN: 0.12,
  interactionKOnP: 0.15, // highest P->N in this set -- sourced justification
  criticalUptake: 0.27,
  mitscherlichShape: 2.1,
};

export const SOYBEAN_NONINOCULATED: CropConfig = {
  name: "Soybean (not inoculated)",
  maximumYield: 1.3, // t/ha -- DERIVED from documented ~2-2.6x inoculated:control yield ratio, not independently sourced
  nOptimal: 90,
  nCurv: [0.00035, 0.00006], // fixation unreliable -> behaves like a non-legume; GENTLE above-optimum, like maize
  pOptimal: 40,
  pCurv: [0.0003, 0.00006], // P still matters for normal uptake even without effective fixation
  kOptimal: 55,
  kCurv: [0.00025, 0.00005],
  weightN: 0.42,
  weightP: 0.33,
  weightK: 0.25, // N weight jumps to near-maize levels -- no fixation shortcut anymore
  phOptimalN: 6.3,
  phOptimalP: 6.1,
  phOptimalK: 6.3,
  phCurv: 0.14,
  moistureOptimal: 58.0,
  moistureCurv: [0.0025, 0.0035],
  tempOptimal: 27.0,
  tempCurv: [0.0005, 0.0006],
  interactionPOnN: 0.3,
  interactionKOnN: 0.15,
  interactionKOnP: 0.15, // lower -- no longer gates a fixation process
  criticalUptake: 0.3,
  mitscherlichShape: 2.2,
};

export const CROP_CONFIGS = {
  maize: MAIZE,
  cassava: CASSAVA,
  tomato: TOMATO,
  groundnut: GROUNDNUT,
  watermelon: WATERMELON,
  soybean_inoculated: SOYBEAN_INOCULATED,
  soybean_noninoculated: SOYBEAN_NONINOCULATED,
} as const;

export type CropSlug = "maize" | "cassava" | "tomato" | "groundnut" | "watermelon" | "soybean";
