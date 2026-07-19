// ============================================================================
// RECOMMENDATION ENGINE
// ============================================================================
// For each of the six input parameters (N, P, K, moisture, temperature, pH),
// classifies the current reading as too low / optimal / too high FOR THIS
// SPECIFIC CROP (using the same Gaussian response curve the yield engine
// uses, not an independent arbitrary threshold), then returns:
//   - what that level does biologically to the plant (the "effect")
//   - what to actually do about it (the "action")
//
// The content here is drawn directly from defense_nutrient_science_reference.md
// -- nitrogen's role in chlorophyll/vegetative growth, phosphorus's role in
// energy transfer/roots/reproduction (and nodulation for legumes), potassium's
// role in water regulation/transport/fruit quality, and the crop-specific
// mechanism differences (legume nodulation suppression, vine/fruit trade-off,
// heat-driven fruit-set failure, drought tolerance, etc).
// ============================================================================

import { CropYieldModel, type CropConfig, type YieldPrediction } from "./engine";

export type FactorKey = "nitrogen" | "phosphorus" | "potassium" | "moisture" | "temperature" | "ph";
export type FactorStatus = "very_low" | "low" | "optimal" | "high" | "very_high";

export interface FactorAssessment {
  factor: FactorKey;
  label: string;
  value: number;
  optimal: number;
  unit: string;
  status: FactorStatus;
  score: number; // 0-1 raw response score
  effect: string; // what this level does to the plant biologically
  action: string; // what to actually do about it
}

// A crop "family" used to select which override text applies. Every crop
// slug maps to exactly one family for each factor that has crop-specific
// biology; factors without an override just use the generic text.
type LegumeType = "fixing_promiscuous" | "fixing_needs_inoculation" | "fixing_noninoculated" | null;
type FruitType = "cereal" | "root_tuber" | "vine_fruit" | "legume" | null;

interface CropBiologyProfile {
  legume: LegumeType;
  fruitType: FruitType;
  droughtTolerant: boolean; // gentle below-optimum moisture curve
  heatFragile: boolean; // sharp above-optimum temperature curve (fruit-set failure)
}

const CROP_PROFILES: Record<string, CropBiologyProfile> = {
  maize: { legume: null, fruitType: "cereal", droughtTolerant: false, heatFragile: false },
  cassava: { legume: null, fruitType: "root_tuber", droughtTolerant: true, heatFragile: false },
  tomato: { legume: null, fruitType: "vine_fruit", droughtTolerant: false, heatFragile: true },
  groundnut: {
    legume: "fixing_promiscuous",
    fruitType: "legume",
    droughtTolerant: true,
    heatFragile: false,
  },
  watermelon: { legume: null, fruitType: "vine_fruit", droughtTolerant: true, heatFragile: false },
  soybean_inoculated: {
    legume: "fixing_needs_inoculation",
    fruitType: "legume",
    droughtTolerant: false,
    heatFragile: false,
  },
  soybean_noninoculated: {
    legume: "fixing_noninoculated",
    fruitType: "legume",
    droughtTolerant: false,
    heatFragile: false,
  },
};

function classify(score: number, value: number, optimal: number): FactorStatus {
  const below = value < optimal;
  if (score >= 0.85) return "optimal";
  if (score >= 0.5) return below ? "low" : "high";
  return below ? "very_low" : "very_high";
}

// ----------------------------------------------------------------------------
// NITROGEN
// ----------------------------------------------------------------------------
function nitrogenEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low";
  const severe = status === "very_low" || status === "very_high";

  if (profile.legume === "fixing_promiscuous" || profile.legume === "fixing_needs_inoculation") {
    if (low) {
      return {
        effect:
          "Nitrogen deficiency matters less here than in a cereal, since biological nitrogen fixation via Rhizobium bacteria should supply most of this crop's nitrogen. Persistent deficiency more often signals poor nodulation than a fertilizer gap -- watch for pale, stunted growth as a sign fixation isn't working well.",
        action:
          profile.legume === "fixing_needs_inoculation"
            ? "Prioritize a rhizobium inoculant (e.g. NoduMax) at planting rather than heavy nitrogen fertilizer. Ensure adequate phosphorus, since P deficiency is a documented cause of nodulation failure, and avoid waterlogged or very acidic soil, which also suppresses rhizobia."
            : "Apply only a small starter dose of nitrogen (15-20 kg/ha) and rely on natural nodulation. If nodules are pale/absent when roots are checked, soil rhizobia may be poor -- consider an inoculant.",
      };
    }
    return {
      effect: severe
        ? "Excess applied nitrogen actively suppresses this crop's own rhizobial nodulation -- the plant senses ample nitrogen already available and down-regulates the energetically expensive fixation symbiosis. This can paradoxically reduce yield even though more fertilizer was applied."
        : "Nitrogen is running a bit high, which nudges the plant to rely less on its own nitrogen fixation than it otherwise would.",
      action:
        "Avoid blanket cereal-style NPK application on this crop -- it over-supplies nitrogen for a legume. Stick to a small starter dose and let inoculated rhizobia handle the rest.",
    };
  }

  if (profile.legume === "fixing_noninoculated") {
    if (low) {
      return {
        effect:
          "Without effective inoculation, this crop can't rely on biological nitrogen fixation, so it behaves much more like a non-legume -- low nitrogen here directly limits chlorophyll production, vegetative growth, and yield, the same as it would in a cereal.",
        action:
          "Either apply nitrogen fertilizer at cereal-like rates to compensate, or -- the better long-term fix -- switch to using a rhizobium inoculant at planting, which would put this crop back into the low-nitrogen-need inoculated profile.",
      };
    }
    return {
      effect:
        "Excess nitrogen here is mostly just wasteful (no fixation process to suppress), though it can still promote excessive leafy growth at the expense of pod fill.",
      action:
        "Reduce nitrogen application and redirect the budget toward phosphorus and potassium, or toward a rhizobium inoculant for next season.",
    };
  }

  if (profile.fruitType === "vine_fruit") {
    if (low) {
      return {
        effect:
          "Nitrogen deficiency limits chlorophyll production and canopy growth, reducing the plant's photosynthetic capacity and, in turn, the energy available to fill fruit.",
        action:
          "Apply nitrogen fertilizer (urea or an NPK blend) in split doses through early vegetative growth, tapering off as flowering begins.",
      };
    }
    return {
      effect: severe
        ? "Excess nitrogen pushes the plant into heavy vine/leaf growth at the expense of flowering and fruit set -- lush, leafy plants with disappointing fruit yield ('all vine, no fruit')."
        : "Nitrogen is a little high, favoring vegetative growth somewhat more than fruiting than is ideal.",
      action:
        "Cut back nitrogen once flowering begins; prioritize potassium and phosphorus during fruit development instead of continuing to push nitrogen.",
    };
  }

  // Default: cereal / root-tuber
  if (low) {
    return {
      effect:
        "Nitrogen deficiency limits chlorophyll and protein synthesis, causing yellowing that starts on older leaves (the plant cannibalizes nitrogen from old growth to keep new growth alive) and reduced vegetative vigor overall.",
      action:
        "Apply nitrogen fertilizer (urea, ammonium sulphate, or an NPK blend), split across early vegetative stages rather than all at once, and consider composted manure to build longer-term soil nitrogen reserves.",
    };
  }
  return {
    effect: severe
      ? "Excess nitrogen promotes excessive vegetative growth and delayed maturity, and in cereals specifically increases lodging risk (weak, overly tall stalks that fall over before harvest)."
      : "Nitrogen is running a bit high -- mostly wasted rather than actively harmful at this level.",
    action:
      "Reduce or split future nitrogen applications, and make sure phosphorus and potassium are adequate to balance vegetative and reproductive growth.",
  };
}

// ----------------------------------------------------------------------------
// PHOSPHORUS
// ----------------------------------------------------------------------------
function phosphorusEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low";

  if (low) {
    const legumeNote =
      profile.fruitType === "legume"
        ? " This is especially costly for a legume: nodule formation and the nitrogen-fixation process itself are highly energy-demanding, so a P-starved plant can't fix nitrogen well even with healthy rhizobia present -- phosphorus deficiency effectively causes a nitrogen deficiency too."
        : "";
    return {
      effect:
        "Phosphorus deficiency stunts root development (root growth is energy-intensive and P is central to that energy currency), delays flowering/fruiting and maturity, and limits the plant's ability to take up other nutrients, since a small root system can't reach the nitrogen or potassium it needs even if the soil has plenty." +
        legumeNote,
      action:
        "Apply phosphorus fertilizer (single superphosphate, triple superphosphate, or DAP) at or before planting, placed near the root zone -- phosphorus moves very little in soil. On acidic soil, add agricultural lime or organic matter first, since acidic soils chemically lock up phosphorus onto iron/aluminum oxides.",
    };
  }
  return {
    effect:
      "Very high phosphorus rarely damages the crop directly, but it's often a sign of fertilizer waste, can interfere with zinc and iron uptake, and contributes to nutrient runoff.",
    action:
      "Reduce future phosphorus applications and redirect the budget toward whichever nutrient is currently most limiting for this crop.",
  };
}

// ----------------------------------------------------------------------------
// POTASSIUM
// ----------------------------------------------------------------------------
function potassiumEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low";
  const isKDominant = profile.fruitType === "root_tuber" || profile.fruitType === "vine_fruit";

  if (low) {
    return {
      effect:
        "Potassium deficiency shows up as scorched or yellowing leaf margins (starting on older leaves), weak stalks, poor drought and disease tolerance, and -- since potassium governs sugar/starch transport to the harvested part of the plant -- smaller, lower-quality fruit, tubers, or grain fill." +
        (isKDominant
          ? " This is usually the single most limiting nutrient for this crop once nitrogen and phosphorus are adequate."
          : ""),
      action:
        "Apply muriate of potash (KCl) or sulphate of potash, timed to peak demand during fruit/tuber bulking or grain-fill stages rather than only at planting.",
    };
  }
  return {
    effect:
      "Excess potassium rarely harms the plant directly, but it can interfere with magnesium and calcium uptake (watch for interveinal yellowing, a magnesium-deficiency sign) and represents wasted fertilizer cost.",
    action:
      "Cut back future potassium applications and monitor for magnesium deficiency symptoms if K has been heavily over-applied.",
  };
}

// ----------------------------------------------------------------------------
// MOISTURE
// ----------------------------------------------------------------------------
function moistureEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low";
  const severe = status === "very_low" || status === "very_high";

  if (low) {
    const toleranceNote = profile.droughtTolerant
      ? " This crop tolerates dry spells better than most thanks to deep rooting, but yield still declines under sustained drought."
      : "";
    return {
      effect:
        "Water stress closes stomata to conserve water, which also shuts down CO2 intake and photosynthesis, reduces nutrient uptake (nutrients move to roots dissolved in soil water), and can trigger flower or fruit abortion under severe stress." +
        toleranceNote,
      action: severe
        ? "Irrigate promptly -- this is a critical deficit, not a minor one. Mulch to reduce evaporation between waterings."
        : "Schedule irrigation within the next day or two; mulching will help maintain moisture between rainfall/irrigation events.",
    };
  }
  const qualityNote =
    profile.fruitType === "vine_fruit"
      ? " For this crop specifically, inconsistent watering (not just low average moisture) is a direct trigger for fruit-quality problems like blossom-end rot or hollow heart -- consistency matters as much as the average level."
      : "";
  return {
    effect:
      "Waterlogged soil starves roots of oxygen and creates favorable conditions for root-rot fungal disease; for tuber/pod crops specifically, excess moisture directly damages the harvested underground part of the plant." +
      qualityNote,
    action: severe
      ? "Improve drainage immediately (raised beds, drainage channels) and hold off on any further irrigation until excess water recedes."
      : "Reduce irrigation frequency and monitor drainage; avoid adding more water until levels come back down.",
  };
}

// ----------------------------------------------------------------------------
// TEMPERATURE
// ----------------------------------------------------------------------------
function temperatureEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low";
  const severe = status === "very_low" || status === "very_high";

  if (low) {
    return {
      effect:
        "Cold stress slows metabolic activity and enzyme function, delaying growth and, in sensitive crops, causing chilling injury to leaves and flowers.",
      action: severe
        ? "Delay planting/transplanting until temperatures rise, or use row covers/mulch to buffer against further cold."
        : "Growth will be a little slower than ideal; no urgent action needed unless temperatures keep dropping.",
    };
  }
  if (profile.heatFragile) {
    return {
      effect: severe
        ? "Heat above roughly 32-35C causes fruit-set failure in this crop -- flowers and young fruit abort. This is a sharp, real biological limit, not a gradual stress response, so yield loss can be substantial even from a short heat spell at this stage."
        : "Temperature is trending toward the range where fruit-set problems begin for this crop -- watch closely if it continues to rise.",
      action:
        "Provide shade cloth during the hottest part of the day if possible, ensure irrigation is not limiting (heat stress compounds with drought stress), and time flowering-stage transplanting to avoid the hottest weeks of the season where feasible.",
    };
  }
  return {
    effect: severe
      ? "Heat stress reduces photosynthetic efficiency and increases the plant's water demand, compounding any existing moisture deficit."
      : "Temperature is a bit above optimal but within a range this crop generally tolerates reasonably well.",
    action:
      "Ensure irrigation keeps pace with the increased water demand that comes with higher temperatures; heat stress and drought stress compound each other.",
  };
}

// ----------------------------------------------------------------------------
// pH
// ----------------------------------------------------------------------------
function phEffect(
  status: FactorStatus,
  profile: CropBiologyProfile,
): { effect: string; action: string } {
  const low = status === "low" || status === "very_low"; // low pH = acidic

  if (low) {
    const legumeNote = profile.legume
      ? " Acidic soil also suppresses beneficial soil microbes, including the nitrogen-fixing rhizobia this crop depends on."
      : "";
    return {
      effect:
        "Acidic soil chemically locks up phosphorus onto iron and aluminum oxide particles, making it unavailable to roots even if enough was applied, and can create aluminum/manganese toxicity at very low pH." +
        legumeNote,
      action:
        "Apply agricultural lime to raise soil pH, and incorporate organic matter, which both buffers pH swings and independently reduces phosphorus fixation by competing for the same binding sites.",
    };
  }
  return {
    effect:
      "Alkaline soil reduces the availability of iron, zinc, manganese, and phosphorus, which often shows up as yellowing between leaf veins even when soil nutrient levels are otherwise adequate.",
    action:
      "Apply elemental sulfur or an acidifying fertilizer (e.g. ammonium sulphate) to gradually lower pH, and incorporate organic matter to help buffer the soil.",
  };
}

// ----------------------------------------------------------------------------
// PUBLIC API
// ----------------------------------------------------------------------------

export function assessFactors(
  cropSlug: string,
  config: CropConfig,
  inputs: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    moisture: number;
    temperature: number;
    ph: number;
  },
): FactorAssessment[] {
  const profile = CROP_PROFILES[cropSlug] ?? {
    legume: null,
    fruitType: null,
    droughtTolerant: false,
    heatFragile: false,
  };
  const model = new CropYieldModel(config);
  const scores = model.getFactorScores(
    inputs.nitrogen,
    inputs.phosphorus,
    inputs.potassium,
    inputs.moisture,
    inputs.temperature,
    inputs.ph,
  );

  const nStatus = classify(scores.nitrogen.score, scores.nitrogen.value, scores.nitrogen.optimal);
  const pStatus = classify(
    scores.phosphorus.score,
    scores.phosphorus.value,
    scores.phosphorus.optimal,
  );
  const kStatus = classify(
    scores.potassium.score,
    scores.potassium.value,
    scores.potassium.optimal,
  );
  const mStatus = classify(scores.moisture.score, scores.moisture.value, scores.moisture.optimal);
  const tStatus = classify(
    scores.temperature.score,
    scores.temperature.value,
    scores.temperature.optimal,
  );
  const phStatus = classify(scores.ph.score, scores.ph.value, scores.ph.optimal);

  const n = nitrogenEffect(nStatus, profile);
  const p = phosphorusEffect(pStatus, profile);
  const k = potassiumEffect(kStatus, profile);
  const m = moistureEffect(mStatus, profile);
  const t = temperatureEffect(tStatus, profile);
  const ph = phEffect(phStatus, profile);

  return [
    {
      factor: "nitrogen",
      label: "Nitrogen",
      value: inputs.nitrogen,
      optimal: scores.nitrogen.optimal,
      unit: "kg/ha",
      status: nStatus,
      score: scores.nitrogen.score,
      ...n,
    },
    {
      factor: "phosphorus",
      label: "Phosphorus",
      value: inputs.phosphorus,
      optimal: scores.phosphorus.optimal,
      unit: "kg/ha",
      status: pStatus,
      score: scores.phosphorus.score,
      ...p,
    },
    {
      factor: "potassium",
      label: "Potassium",
      value: inputs.potassium,
      optimal: scores.potassium.optimal,
      unit: "kg/ha",
      status: kStatus,
      score: scores.potassium.score,
      ...k,
    },
    {
      factor: "moisture",
      label: "Soil Moisture",
      value: inputs.moisture,
      optimal: scores.moisture.optimal,
      unit: "%",
      status: mStatus,
      score: scores.moisture.score,
      ...m,
    },
    {
      factor: "temperature",
      label: "Temperature",
      value: inputs.temperature,
      optimal: scores.temperature.optimal,
      unit: "°C",
      status: tStatus,
      score: scores.temperature.score,
      ...t,
    },
    {
      factor: "ph",
      label: "Soil pH",
      value: inputs.ph,
      optimal: scores.ph.optimal,
      unit: "",
      status: phStatus,
      score: scores.ph.score,
      ...ph,
    },
  ];
}

export function limitingNutrientNote(prediction: YieldPrediction, cropSlug: string): string {
  const profile = CROP_PROFILES[cropSlug] ?? {
    legume: null,
    fruitType: null,
    droughtTolerant: false,
    heatFragile: false,
  };
  const nutrient = prediction.limitingNutrient;

  if (profile.legume && nutrient === "Nitrogen") {
    return "Nitrogen is the current limiting factor -- for this crop that most often points to a nodulation problem (missing/ineffective inoculant, low phosphorus, waterlogging, or very acidic soil) rather than a straightforward fertilizer gap.";
  }
  if (nutrient === "Phosphorus") {
    return "Phosphorus is the current limiting factor. Because phosphorus barely moves through soil, this is usually fixed by placing fertilizer directly in the root zone at planting, not by increasing the total amount applied.";
  }
  if (nutrient === "Potassium") {
    return "Potassium is the current limiting factor -- for a fruit, tuber, or root crop this typically shows up first as smaller size and poorer storage/eating quality before total yield collapses.";
  }
  return "Nitrogen is the current limiting factor, restricting vegetative growth and overall photosynthetic capacity.";
}
