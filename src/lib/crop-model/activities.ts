import type { CropConfig } from "./engine";
import type { FactorAssessment } from "./recommendations";

// ============================================================================
// ACTIVITY-BASED RECOMMENDATIONS
// ============================================================================
// The old "Quick Recommendations" cards restated the sensor thresholds in
// prose ("N and P are within optimal range... maintain current program").
// That's not a recommendation, it's a status readout with no research
// behind it. This module replaces it with real, sourced, ACTIVITY-based
// content per crop: what to physically go and do, timed to growth stage,
// grounded in field research and known Nigerian pest/disease pressure --
// not just "is this number in range."
//
// Sources referenced inline where a specific figure is cited (yield-loss
// percentages, split ratios, timing windows). General agronomic practice
// (e.g. "rotate crops") isn't individually cited but reflects standard
// extension guidance repeated across multiple sources found during research.
// ============================================================================

export interface FertilizerSplit {
  stage: string;
  timing: string;
  action: string;
}

export interface PestDiseaseRisk {
  name: string;
  trigger: string; // what environmental condition raises risk
  impact: string; // sourced yield-loss figure where available
  action: string;
}

export interface CropActivityProfile {
  fertilizerSplits: FertilizerSplit[];
  pestsAndDiseases: PestDiseaseRisk[];
  qualityNote: string;
}

export const CROP_ACTIVITIES: Record<string, CropActivityProfile> = {
  maize: {
    fertilizerSplits: [
      {
        stage: "Basal (at planting)",
        timing: "Day 0",
        action:
          "Apply full phosphorus and potassium plus roughly one-quarter of total nitrogen. A Nigerian Middle-belt trial found split application of straight fertilizers (rather than one-shot NPK blends) raised grain yield 22-46% and improved nitrogen-uptake efficiency by up to 52%.",
      },
      {
        stage: "First top-dress",
        timing: "~3-4 weeks after planting (V6-V8, knee-high)",
        action:
          "Apply about half of total nitrogen as urea, banded 5-10cm from the row and covered with soil to reduce volatilization loss.",
      },
      {
        stage: "Second top-dress",
        timing: "~6-7 weeks after planting (pre-tasseling)",
        action:
          "Apply the remaining nitrogen. Late-split nitrogen at this stage specifically improves grain fill rather than just vegetative bulk.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Fall armyworm",
        trigger: "Warm, humid conditions during vegetative growth",
        impact:
          "A major established pest across Nigeria's maize belt capable of severe defoliation if unmanaged",
        action:
          "Scout whorls weekly from emergence; look for ragged leaf feeding and frass. Hand-pick egg masses early; apply an approved insecticide (e.g. emamectin benzoate) only once economic thresholds are crossed, targeting the whorl in early morning or evening.",
      },
      {
        name: "Aflatoxin (Aspergillus flavus)",
        trigger: "Drought stress during grain fill, especially in the savanna belt",
        impact: "A recognized food-safety and market-access risk in Nigerian maize",
        action:
          "Where available, apply a biocontrol product such as Aflasafe before flowering; ensure timely harvest and proper sun-drying to below 13% moisture before storage to prevent post-harvest mould growth.",
      },
      {
        name: "Streak virus / leaf blight",
        trigger: "High humidity, poor field sanitation",
        impact: "Reduces photosynthetic leaf area and grain fill",
        action:
          "Plant certified resistant varieties where available; remove and destroy visibly infected plants early rather than letting them stand through the season.",
      },
    ],
    qualityNote:
      "Grain moisture at harvest should be checked before storage -- grain above 13-14% moisture is at high risk of mould and aflatoxin development even after a good growing season.",
  },

  tomato: {
    fertilizerSplits: [
      {
        stage: "Basal (at transplanting)",
        timing: "Day 0",
        action:
          "Apply full phosphorus (phosphorus barely moves through soil, so it must be placed in the root zone at planting) plus a modest starter dose of N and K.",
      },
      {
        stage: "Vegetative top-dress",
        timing: "2-3 weeks after transplanting",
        action:
          "Apply nitrogen to support canopy development, but avoid over-applying once flowering begins -- excess N at this stage pushes leafy growth at the expense of fruit set.",
      },
      {
        stage: "Flowering/fruiting top-dress",
        timing: "From first flower onward, repeated every 2-3 weeks",
        action:
          "Shift the balance toward potassium, which governs fruit sizing, sugar content, and shelf life during bulking.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Tuta absoluta (tomato leafminer)",
        trigger: "Present across northern and north-central Nigeria's main tomato belt since ~2015",
        impact:
          "Documented to cause 80-100% yield loss in outbreak conditions in Nigeria -- the single most damaging tomato pest in the country",
        action:
          "Scout leaf undersides weekly for mines/tunnels and larvae. Use pheromone traps to monitor moth activity. Apply neem-based biopesticides at first detection rather than waiting for visible damage, since the pest reproduces rapidly and develops insecticide resistance quickly; rotate modes of action if chemical control is used.",
      },
      {
        name: "Blossom-end rot",
        trigger: "Inconsistent soil moisture (not just low average moisture)",
        impact:
          "A calcium-delivery disorder -- since calcium moves with water uptake, irregular watering (not a straightforward calcium deficiency) is usually the real cause",
        action:
          "Prioritize consistent irrigation scheduling over simply increasing total water volume; mulch to buffer moisture swings between waterings.",
      },
      {
        name: "Bacterial wilt / early blight",
        trigger: "Warm, humid conditions with poor airflow",
        impact: "Can cause rapid wilting and plant collapse",
        action:
          "Stake or trellis plants to improve airflow, avoid overhead irrigation that splashes soil onto lower leaves, and rotate out of tomato/pepper/eggplant family for at least 2 seasons in affected beds.",
      },
    ],
    qualityNote:
      "Nigeria is Africa's largest tomato producer but the country still imports large volumes, largely because Tuta absoluta and poor post-harvest handling destroy a large share of the crop between field and market -- harvest timing and pest control matter as much as yield potential.",
  },

  cassava: {
    fertilizerSplits: [
      {
        stage: "Basal (at planting)",
        timing: "Day 0",
        action:
          "Apply full phosphorus as basal dose, since cassava's early root establishment is P-dependent and P doesn't move once applied.",
      },
      {
        stage: "First split",
        timing: "~4-6 weeks after planting",
        action:
          "Apply roughly one-third of total nitrogen and potassium. Cassava is commonly grown with zero fertilizer in Nigeria, but Nutrient Expert calibration trials show meaningful yield response to balanced N-K application.",
      },
      {
        stage: "Second split",
        timing: "~10-12 weeks after planting, before canopy closes",
        action:
          "Apply the remaining nitrogen and potassium. Fertilizing after canopy closure has little effect since access to the root zone becomes difficult.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Cassava mosaic disease (CMD)",
        trigger:
          "Whitefly (Bemisia tabaci) vector activity; spreads through infected planting material",
        impact:
          "The most severe and widespread viral disease limiting cassava production in sub-Saharan Africa -- Nigerian field surveys found average incidence of 52-58% across surveyed farms",
        action:
          "The single most effective control is prevention: source disease-free planting setts (stem cuttings) only from certified or visibly healthy mother plants, and rogue (remove and destroy) any infected plants seen early in the season. No curative chemical treatment exists once a plant is infected -- this is a sourcing and sanitation problem, not a spray problem.",
      },
      {
        name: "Cassava mealybug",
        trigger: "Dry-season stress, moving from infested to new plantings on infected cuttings",
        impact: "Can reduce yield significantly through sap-feeding and stunting",
        action:
          "Hot-water-treat or inspect stem cuttings before planting to disinfest them; encourage or introduce natural predators (e.g. Anagyrus lopezi) where locally available rather than defaulting to broad-spectrum insecticide, which disrupts biological control.",
      },
    ],
    qualityNote:
      "Cassava tolerates poor soil and drought better than almost any other staple in this system, but that resilience does not extend to CMD -- a resistant variety and clean planting material matter more for cassava than fertilizer does for most smallholder outcomes.",
  },

  groundnut: {
    fertilizerSplits: [
      {
        stage: "Basal (at planting)",
        timing: "Day 0",
        action:
          "Apply the full phosphorus dose and a small nitrogen starter (~15-20 kg/ha) at planting. Do not apply nitrogen in later top-dress splits the way cereals require -- groundnut's nitrogen should come predominantly from biological fixation once nodules establish.",
      },
      {
        stage: "Pegging stage (flowering into pod formation)",
        timing: "~5-7 weeks after planting",
        action:
          "Ensure adequate calcium and potassium are available in the top soil layer specifically -- pegs (the structure that pushes the developing pod into the soil) need calcium directly from the surrounding soil, not just from root uptake.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Aflatoxin contamination (Aspergillus flavus)",
        trigger: "Drought stress during pod-fill and poor post-harvest drying",
        impact:
          "A major food-safety and export-market barrier for Nigerian groundnut; biocontrol products (e.g. Aflasafe) are specifically developed for Nigerian maize and groundnut systems",
        action:
          "Avoid moisture stress during pod-fill where irrigation is possible; harvest promptly at maturity rather than leaving pods in dry soil; dry pods thoroughly before storage and keep storage areas dry and ventilated.",
      },
      {
        name: "Groundnut rosette disease",
        trigger: "Aphid vector activity, worse in drought-stressed, late-planted crops",
        impact:
          "One of the most economically damaging groundnut diseases in sub-Saharan Africa, capable of near-total loss in severe outbreaks",
        action:
          "Plant early in the rains (early planting reduces aphid pressure at the vulnerable seedling stage), use resistant varieties where available, and avoid staggered/late planting near older infected fields.",
      },
      {
        name: "Pod rot / stem rot",
        trigger: "High soil nitrogen and phosphorus, waterlogging",
        impact:
          "Documented that high soil N and P levels tend to increase pod rot incidence -- directly relevant here, since over-applying fertilizer to this crop is a specific documented mistake, not just a waste of money",
        action:
          "Resist the urge to apply cereal-style fertilizer rates; ensure well-drained soil and avoid waterlogging around the pegging/pod zone.",
      },
    ],
    qualityNote:
      "Aflatoxin risk in groundnut is driven more by drought stress and post-harvest handling than by any single soil nutrient -- a technically 'good' yield prediction can still carry high aflatoxin risk if the crop was moisture-stressed during pod-fill.",
  },

  watermelon: {
    fertilizerSplits: [
      {
        stage: "Basal (at planting)",
        timing: "Day 0",
        action:
          "Apply phosphorus and about one-third of nitrogen and potassium at planting to establish the root system and early vine growth.",
      },
      {
        stage: "Vining stage",
        timing: "~3-4 weeks after planting, as vines begin to run",
        action:
          "Apply a further split of nitrogen and potassium, but watch vine growth -- if vines are growing vigorously with few flowers, cut back nitrogen at the next split rather than increasing it.",
      },
      {
        stage: "Flowering/fruit-set",
        timing: "From first female flower onward",
        action:
          "Shift decisively toward potassium; this is when excess nitrogen most directly costs yield by favoring vine growth over fruit set.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Fusarium wilt",
        trigger:
          "Continuous cropping of watermelon or other cucurbits on the same land; soilborne, persists indefinitely in soil",
        impact:
          "Described as the most widespread and destructive disease of watermelon in multiple growing regions worldwide",
        action:
          "Rotate out of watermelon and other cucurbits (cantaloupe, cucumber, pumpkin, squash) for at least 2-3 years on affected land; use resistant varieties or grafted transplants onto resistant rootstock where continuous cropping can't be avoided.",
      },
      {
        name: "Anthracnose",
        trigger: "Warm, wet weather; spreads via splashing water",
        impact: "Can render fruit unmarketable even when foliage damage is minor",
        action:
          "Avoid overhead irrigation, or irrigate early in the day so foliage dries quickly; use certified disease-free seed/transplants; remove and destroy infected crop residue after harvest rather than tilling it back in.",
      },
      {
        name: "Fruit flies",
        trigger: "Ripening fruit near harvest",
        impact: "Direct fruit damage and market rejection",
        action:
          "Use pheromone or bait traps to monitor and reduce adult populations; harvest promptly at maturity rather than leaving ripe fruit in the field.",
      },
    ],
    qualityNote:
      "Because watermelon is highly sensitive to inconsistent watering for fruit quality (irregular moisture contributes to hollow heart and cracking), irrigation SCHEDULING consistency is often a bigger lever on marketable yield than total water volume.",
  },

  soybean: {
    fertilizerSplits: [
      {
        stage: "Basal (at planting)",
        timing: "Day 0",
        action:
          "Apply full phosphorus and a small nitrogen starter only. If using a rhizobium inoculant, coat seed with inoculant immediately before planting -- inoculant exposed to sunlight or stored too long loses viability.",
      },
      {
        stage: "Early vegetative check",
        timing: "3-4 weeks after planting",
        action:
          "Dig up a few plants and check root nodules: healthy active nodules are pink/red inside when sliced open. Pale or absent nodules signal a nodulation problem -- addressed by inoculant/phosphorus/drainage, not by adding more nitrogen fertilizer.",
      },
    ],
    pestsAndDiseases: [
      {
        name: "Poor/failed nodulation",
        trigger: "No inoculant used, or inoculant applied without adequate phosphorus",
        impact:
          "A Northern Nigeria study found inoculant + phosphorus treatments yielded 111-162% higher than uninoculated controls -- the single largest yield lever for this crop in the dataset",
        action:
          "Use a rhizobium inoculant (e.g. NoduMax) at planting and ensure phosphorus is adequate -- research shows inoculant alone has little effect without sufficient P present.",
      },
      {
        name: "Soybean rust and leaf spot diseases",
        trigger: "Warm, humid conditions, dense canopy with poor airflow",
        impact: "Can reduce leaf area and pod fill",
        action:
          "Avoid excessive plant density; rotate with non-legume crops season to season; remove volunteer soybean plants near fields between seasons, which can harbor disease over from one season to the next.",
      },
    ],
    qualityNote:
      "For soybean specifically, checking inoculation success (nodule color, not just nodule presence) around 3-4 weeks after planting is the single highest-value field activity -- it's the only way to catch a fixation failure early enough to still correct it with a nitrogen top-dress that season.",
  },
};

/**
 * Picks the two most relevant pest/disease risks to surface right now,
 * based on which environmental factors are currently in a risk-elevating
 * state (matches the "trigger" conditions above against live sensor data).
 */
export function relevantPestRisks(
  cropSlug: string,
  assessments: FactorAssessment[],
  airHumidityPercent: number,
): PestDiseaseRisk[] {
  const profile = CROP_ACTIVITIES[cropSlug];
  if (!profile) return [];

  const moisture = assessments.find((a) => a.factor === "moisture");
  const temp = assessments.find((a) => a.factor === "temperature");

  // Fungal/pest pressure ("humid", "wet") is classically driven by AIR
  // humidity, not soil moisture -- these are different sensors measuring
  // different things (a field can have dry soil under humid, disease
  // -favoring air, or wet soil under dry air). Soil moisture still drives
  // waterlogging-specific risks (root/pod rot) and drought-linked risks
  // (aflatoxin, rosette vector activity in stressed plants).
  const highHumidity = airHumidityPercent >= 75;
  const veryHighHumidity = airHumidityPercent >= 85;
  const lowHumidity = airHumidityPercent <= 45;

  const waterlogged = moisture && (moisture.status === "high" || moisture.status === "very_high");
  const droughtStress = moisture && (moisture.status === "low" || moisture.status === "very_low");
  const heatStress = temp && (temp.status === "high" || temp.status === "very_high");

  const scored = profile.pestsAndDiseases.map((risk) => {
    let score = 0;
    const t = risk.trigger.toLowerCase();
    if (droughtStress && t.includes("drought")) score += 2;
    if (t.includes("humid")) {
      if (veryHighHumidity) score += 3;
      else if (highHumidity) score += 2;
      else if (lowHumidity) score -= 1; // actively de-prioritize humidity-driven risks when air is dry
    }
    if (waterlogged && (t.includes("wet") || t.includes("waterlog"))) score += 2;
    if (heatStress && t.includes("warm")) score += 1;
    return { risk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.risk);
}

export function currentGrowthStageSplit(
  config: CropConfig,
  cropSlug: string,
): FertilizerSplit | null {
  const profile = CROP_ACTIVITIES[cropSlug];
  if (!profile || profile.fertilizerSplits.length === 0) return null;
  // Without a planting-date input, surface the basal/first-split guidance
  // (the highest-value, most commonly missed step) rather than guessing a
  // stage from sensor readings alone.
  return profile.fertilizerSplits[0];
}
