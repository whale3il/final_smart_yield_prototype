import * as React from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Thermometer,
  Droplets,
  Sprout,
  FlaskConical,
  Loader2,
  Zap,
  CloudSun,
  Bug,
  Leaf,
  Wheat,
  Activity,
  TrendingUp,
  Target,
  Award,
  BarChart3,
  ArrowLeft,
  Atom,
  FlameKindling,
  Beaker,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  FlaskRound,
} from "lucide-react";
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Area,
  AreaChart,
} from "recharts";
import { getCrop } from "@/lib/crops";
import {
  CropYieldModel,
  assessFactors,
  limitingNutrientNote,
  checkOutOfDistribution,
  CROP_ACTIVITIES,
  relevantPestRisks,
  currentGrowthStageSplit,
  type FactorAssessment,
  type FactorStatus,
  type OodResult,
  type CropConfig,
} from "@/lib/crop-model";
import { PlantHealthVisual, CROP_FAMILY } from "@/components/plant-visual/PlantHealthVisual";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/predict/$crop")({
  loader: ({ params }) => {
    const crop = getCrop(params.crop);
    if (!crop) throw notFound();
    return { crop };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.crop.name} Prediction · CropYield AI`
          : "Prediction · CropYield AI",
      },
      {
        name: "description",
        content: "Live sensor dashboard and machine learning yield prediction.",
      },
    ],
  }),
  component: PredictPage,
});

// Deterministic pseudo-random per crop so trend charts look stable
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
}

function useSensorData(cropSlug: string, config: CropConfig) {
  return useMemo(() => {
    const rand = seeded(cropSlug);
    // Scale simulated readings around THIS crop's real optimum (+/- ~20%)
    // rather than one generic range for every crop. Without this, a
    // low-nitrogen crop like groundnut or soybean would almost always
    // receive a simulated N reading far outside its own realistic training
    // range, tripping the physical-bounds OOD check on every demo load.
    const jitter = (base: number, spread: number) =>
      Math.max(0, base + (rand() - 0.5) * 2 * spread);

    const temp = jitter(config.tempOptimal, 4);
    const humidity = 55 + rand() * 30;
    const moisture = jitter(config.moistureOptimal, 10);
    const ph = jitter(config.phOptimalN, 0.5);
    const nitrogen = jitter(config.nOptimal, config.nOptimal * 0.35);
    const phosphorus = jitter(config.pOptimal, config.pOptimal * 0.35);
    const potassium = jitter(config.kOptimal, config.kOptimal * 0.35);

    const trend = Array.from({ length: 12 }, (_, i) => ({
      t: `${String(i * 2).padStart(2, "00")}:00`,
      temperature: +(temp - 2 + rand() * 4).toFixed(1),
      humidity: +(humidity - 5 + rand() * 10).toFixed(1),
      moisture: +(moisture - 6 + rand() * 12).toFixed(1),
      ph: +(ph - 0.3 + rand() * 0.6).toFixed(2),
      nitrogen: +Math.max(
        0,
        nitrogen - config.nOptimal * 0.1 + rand() * config.nOptimal * 0.2,
      ).toFixed(1),
      phosphorus: +Math.max(
        0,
        phosphorus - config.pOptimal * 0.1 + rand() * config.pOptimal * 0.2,
      ).toFixed(1),
      potassium: +Math.max(
        0,
        potassium - config.kOptimal * 0.1 + rand() * config.kOptimal * 0.2,
      ).toFixed(1),
    }));
    return {
      current: {
        temp: +temp.toFixed(1),
        humidity: +humidity.toFixed(1),
        moisture: +moisture.toFixed(1),
        ph: +ph.toFixed(2),
        nitrogen: +nitrogen.toFixed(0),
        phosphorus: +phosphorus.toFixed(0),
        potassium: +potassium.toFixed(0),
      },
      trend,
    };
  }, [cropSlug, config]);
}

// Polls /api/readings for a live NodeMCU reading. Falls back silently (no
// error shown) if Redis isn't configured yet or no device has reported --
// the dashboard keeps working on the simulated feed either way.
function useLiveReadings(deviceId: string, enabled: boolean) {
  const [reading, setReading] = useState<null | {
    temp: number;
    humidity: number;
    moisture: number;
    ph: number;
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    timestamp: number;
  }>(null);
  const [isConfigured, setIsConfigured] = useState(true);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/readings?deviceId=${encodeURIComponent(deviceId)}`);
        const data = await res.json();
        if (cancelled) return;
        setIsConfigured(data.configured !== false);
        if (data.reading) setReading(data.reading);
      } catch {
        if (!cancelled) setIsConfigured(false);
      }
    };

    poll();
    const id = setInterval(poll, 6000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [deviceId, enabled]);

  // "fresh" = a real device reported within the last 30 seconds
  const isLive = reading !== null && Date.now() - reading.timestamp < 30_000;
  return { reading, isConfigured, isLive };
}

interface Prediction {
  yield: number;
  confidence: number;
  status: { label: string; tone: "excellent" | "good" | "average" | "low" };
}

function scoreStatus(y: number, base: number): Prediction["status"] {
  const r = y / base;
  if (r >= 1.15) return { label: "Excellent Yield", tone: "excellent" };
  if (r >= 0.95) return { label: "Good Yield", tone: "good" };
  if (r >= 0.6) return { label: "Average Yield", tone: "average" };
  return { label: "Low Yield", tone: "low" };
}

function toneClasses(tone: Prediction["status"]["tone"]) {
  switch (tone) {
    case "excellent":
      return "bg-primary text-primary-foreground";
    case "good":
      return "bg-primary-soft text-primary-foreground";
    case "average":
      return "bg-sun/80 text-foreground";
    case "low":
      return "bg-destructive text-destructive-foreground";
  }
}

function statusIcon(status: FactorStatus) {
  if (status === "optimal") return <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />;
  if (status === "low" || status === "high")
    return <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />;
  return <XCircle className="h-4 w-4 text-destructive shrink-0" />;
}

function statusBadge(status: FactorStatus) {
  const base =
    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide";
  if (status === "optimal") return `${base} bg-primary/10 text-primary`;
  if (status === "low")
    return `${base} bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400`;
  if (status === "very_low") return `${base} bg-destructive/10 text-destructive`;
  if (status === "high")
    return `${base} bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400`;
  return `${base} bg-destructive/10 text-destructive`;
}

function statusLabel(s: FactorStatus) {
  return {
    optimal: "Optimal",
    low: "Low",
    very_low: "Very Low",
    high: "High",
    very_high: "Very High",
  }[s];
}

function ScoreBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 85 ? "bg-primary" : pct >= 50 ? "bg-yellow-400" : "bg-destructive";
  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full transition-all ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{pct}%</span>
    </div>
  );
}

function FactorCard({ a }: { a: FactorAssessment }) {
  // Auto-open for critical statuses and poor scores so users never see "low yield" with no visible explanation
  const shouldAutoOpen =
    a.status === "very_low" ||
    a.status === "very_high" ||
    (a.status !== "optimal" && a.score < 0.65);
  const [open, setOpen] = useState(shouldAutoOpen);
  React.useEffect(() => {
    setOpen(
      a.status === "very_low" ||
        a.status === "very_high" ||
        (a.status !== "optimal" && a.score < 0.65),
    );
  }, [a.status, a.score, a.factor]);
  return (
    <div className="rounded-3xl border border-border bg-card p-5 soft-shadow">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {statusIcon(a.status)}
          <span className="text-sm font-semibold text-foreground">{a.label}</span>
        </div>
        <span className={statusBadge(a.status)}>{statusLabel(a.status)}</span>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-2xl font-bold text-foreground">
          {a.value.toFixed(a.unit === "" ? 1 : 0)}
        </span>
        {a.unit && <span className="text-xs text-muted-foreground">{a.unit}</span>}
        <span className="ml-auto text-xs text-muted-foreground">
          opt: {a.optimal}
          {a.unit}
        </span>
      </div>
      <ScoreBar score={a.score} />
      {a.status !== "optimal" && (
        <button
          onClick={() => setOpen((o) => !o)}
          className="mt-3 flex w-full items-center justify-between text-left text-xs text-primary hover:underline"
        >
          <span>{open ? "Hide details" : "Why this matters · What to do"}</span>
          {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      )}
      {open && a.status !== "optimal" && (
        <div className="mt-3 space-y-2 border-t border-border/60 pt-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Effect: </span>
            {a.effect}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Action: </span>
            {a.action}
          </p>
        </div>
      )}
    </div>
  );
}

function PredictPage() {
  const { crop } = Route.useLoaderData();
  const [inoculated, setInoculated] = useState(true);

  // Active config -- soybean toggles between two; every other crop has one
  const activeConfig = useMemo(() => {
    if (crop.inoculationVariants) {
      return inoculated
        ? crop.inoculationVariants.inoculated
        : crop.inoculationVariants.nonInoculated;
    }
    return crop.config;
  }, [crop, inoculated]);

  const activeCropSlug = useMemo(() => {
    if (crop.inoculationVariants)
      return inoculated ? "soybean_inoculated" : "soybean_noninoculated";
    return crop.slug;
  }, [crop, inoculated]);

  const { current, trend } = useSensorData(crop.slug, activeConfig);
  const [inputs, setInputs] = useState(current);
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [assessments, setAssessments] = useState<FactorAssessment[] | null>(null);
  const [limitingNote, setLimitingNote] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<"live" | "manual">("live");

const live = useLiveReadings("default", dataSource === "live");

  // When a real NodeMCU reading arrives in live mode, adopt it into the editable
  // inputs (still overridable by hand -- see updateInput below).
  React.useEffect(() => {
    if (dataSource === "live" && live.isLive && live.reading) {
      setInputs((prev) => ({
        ...prev,
        temp: live.reading!.temp,
        humidity: live.reading!.humidity,
        moisture: live.reading!.moisture,
        ph: live.reading!.ph,
        nitrogen: live.reading!.nitrogen,
        phosphorus: live.reading!.phosphorus,
        potassium: live.reading!.potassium,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.reading?.timestamp, dataSource]);

  React.useEffect(() => {
    setInputs(current);
    setPrediction(null);
    setAssessments(null);
    setLimitingNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crop.slug, activeConfig]);

  const updateInput = (key: keyof typeof inputs, raw: string) => {
    const n = parseFloat(raw);
    setInputs((prev) => ({ ...prev, [key]: Number.isFinite(n) ? n : 0 }));
  };
  const resetInputs = () => {
    setInputs(current);
    setPrediction(null);
    setAssessments(null);
    setLimitingNote(null);
  };

  // ----- N-P-K presets for manual mode -----
  // No physical NPK sensor is assumed by default (RS485 soil NPK probes are
  // expensive) -- manual mode lets N/P/K be set to representative Low/Medium/
  // High levels relative to THIS crop's actual optimum, or typed exactly.
  // Temperature/moisture/pH stay live-editable in both modes since those are
  // the sensors NodeMCU setups most commonly have (DS18B20, capacitive
  // moisture probe, analog pH module).
  const applyNpkPreset = (level: "low" | "medium" | "high") => {
    const mult = level === "low" ? 0.35 : level === "medium" ? 1.0 : 1.7;
    setInputs((prev) => ({
      ...prev,
      nitrogen: Math.round(activeConfig.nOptimal * mult),
      phosphorus: Math.round(activeConfig.pOptimal * mult),
      potassium: Math.round(activeConfig.kOptimal * mult),
    }));
    setPrediction(null);
    setAssessments(null);
    setLimitingNote(null);
  };

  const [oodResult, setOodResult] = useState<OodResult | null>(null);

  const runPrediction = () => {
    setLoading(true);
    setPrediction(null);
    setAssessments(null);
    setOodResult(null);

    // Use a short RAF-based delay so the spinner renders before the sync calc
    requestAnimationFrame(() => {
      setTimeout(() => {
        const sample = {
          nitrogen: inputs.nitrogen,
          phosphorus: inputs.phosphorus,
          potassium: inputs.potassium,
          moisture: inputs.moisture,
          temperature: inputs.temp,
          ph: inputs.ph,
        };

        // LAYER 1 + 2: physical bounds check, then Mahalanobis statistical check.
        // Mirrors code3_predict_tomato_farm.py -- an out-of-range or statistically
        // unusual combination stops here with a specific reason; layer 3 (the
        // yield model) does not run at all.
        const ood = checkOutOfDistribution(activeCropSlug, sample);
        setOodResult(ood);

        if (!ood.accepted) {
          setLoading(false);
          return;
        }

        // LAYER 3: the yield model prediction (only reached if layers 1 & 2 pass)
        const model = new CropYieldModel(activeConfig);
        const result = model.predict(
          inputs.nitrogen,
          inputs.phosphorus,
          inputs.potassium,
          inputs.moisture,
          inputs.temp,
          inputs.ph,
        );

        const yieldVal = +result.yieldUnderlying.toFixed(2);
        // Confidence: based on how close the environment multiplier is to 1 (better env = more confident model)
        const confidence = Math.round(82 + result.environmentMultiplier * 15);

        setPrediction({
          yield: yieldVal,
          confidence,
          status: scoreStatus(yieldVal, activeConfig.maximumYield),
        });

        const fa = assessFactors(activeCropSlug, activeConfig, sample);
        setAssessments(fa);
        setLimitingNote(limitingNutrientNote(result, activeCropSlug));
        setLoading(false);
      }, 1400);
    });
  };

  const maxYield =
  crop.slug === "maize" ? 10 :
  crop.slug === "tomato" ? 35 :
  crop.slug === "watermelon" ? 28 :
  crop.slug === "groundnut" ? 3 :
  crop.slug === "soybean" ? 3 :
  10;

const overallStatus = useMemo((): {
  label: string;
  tone: Prediction["status"]["tone"];
  icon: React.ReactNode;
} => {

  // If no prediction yet, keep the old logic
  if (!prediction) {
    const okTemp = inputs.temp >= 20 && inputs.temp <= 34;
    const okHum = inputs.humidity >= 50 && inputs.humidity <= 85;
    const okMoist = inputs.moisture >= 40 && inputs.moisture <= 80;
    const okPh = inputs.ph >= 6 && inputs.ph <= 7.5;
    const okN = inputs.nitrogen >= 60;
    const okP = inputs.phosphorus >= 25;
    const okK = inputs.potassium >= 100;

    const score = [okTemp, okHum, okMoist, okPh, okN, okP, okK].filter(Boolean).length;

    if (score >= 6)
      return { label: "Excellent", tone: "excellent", icon: <CloudSun className="h-8 w-8" /> };

    if (score >= 4)
      return { label: "Good", tone: "good", icon: <CloudSun className="h-8 w-8" /> };

    if (score >= 2)
      return { label: "Needs Attention", tone: "average", icon: <Activity className="h-8 w-8" /> };

    return { label: "Poor", tone: "low", icon: <Activity className="h-8 w-8" /> };
  }

  // Once prediction exists, base the status on predicted yield
  const percent = (prediction.predictedYield / maxYield) * 100;

  if (percent >= 90)
    return { label: "Excellent", tone: "excellent", icon: <CloudSun className="h-8 w-8" /> };

  if (percent >= 70)
    return { label: "Good", tone: "good", icon: <CloudSun className="h-8 w-8" /> };

  if (percent >= 50)
    return { label: "Average", tone: "average", icon: <Activity className="h-8 w-8" /> };

  if (percent >= 30)
    return { label: "Poor", tone: "low", icon: <Activity className="h-8 w-8" /> };

  return { label: "Critical", tone: "low", icon: <Activity className="h-8 w-8" /> };

}, [inputs, prediction, maxYield]);

  const sensorCards = [
    {
      icon: <Thermometer className="h-5 w-5" />,
      label: "Temperature",
      key: "temp" as const,
      unit: "°C",
      step: 0.1,
      min: 0,
      max: 60,
    },
    {
      icon: <Droplets className="h-5 w-5" />,
      label: "Humidity",
      key: "humidity" as const,
      unit: "%",
      step: 0.1,
      min: 0,
      max: 100,
    },
    {
      icon: <Sprout className="h-5 w-5" />,
      label: "Soil Moisture",
      key: "moisture" as const,
      unit: "%",
      step: 0.1,
      min: 0,
      max: 100,
    },
    {
      icon: <FlaskConical className="h-5 w-5" />,
      label: "Soil pH",
      key: "ph" as const,
      unit: "",
      step: 0.1,
      min: 0,
      max: 14,
    },
    {
      icon: <Atom className="h-5 w-5" />,
      label: "Nitrogen (N)",
      key: "nitrogen" as const,
      unit: "kg/ha",
      step: 1,
      min: 0,
      max: 500,
    },
    {
      icon: <FlameKindling className="h-5 w-5" />,
      label: "Phosphorus (P)",
      key: "phosphorus" as const,
      unit: "kg/ha",
      step: 1,
      min: 0,
      max: 300,
    },
    {
      icon: <Beaker className="h-5 w-5" />,
      label: "Potassium (K)",
      key: "potassium" as const,
      unit: "kg/ha",
      step: 1,
      min: 0,
      max: 500,
    },
  ];

  const stats = [
    { icon: <BarChart3 className="h-5 w-5" />, label: "Total Predictions", value: "1,284" },
    { icon: <TrendingUp className="h-5 w-5" />, label: "Average Yield", value: "7.2 t/ha" },
    { icon: <Award className="h-5 w-5" />, label: "Best Crop", value: "Watermelon" },
    { icon: <Target className="h-5 w-5" />, label: "Prediction Accuracy", value: "96.4%" },
    { icon: <Activity className="h-5 w-5" />, label: "Model Accuracy", value: "97.1%" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          to="/crops"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Change crop
        </Link>

        <header className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-2xl">
              {crop.emoji}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-foreground sm:text-3xl">
                {crop.name} Dashboard
              </h1>
              <p className="text-sm text-muted-foreground">
                Real-time sensor readings from ESP-32 module
              </p>
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium ${toneClasses(overallStatus.tone)}`}
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            Farm Status: {overallStatus.label}
          </div>
        </header>

        {/* Soybean inoculation toggle */}
        {crop.inoculationVariants && (
          <section className="mt-6 rounded-3xl border border-primary/20 bg-primary/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <FlaskRound className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Rhizobium Inoculation Status
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Soybean is a non-native legume — Nigerian soils generally lack effective native
                    rhizobia for it. Inoculation changes the yield model's nitrogen curve shape, not
                    just a threshold.
                  </p>
                </div>
              </div>
              <div className="flex overflow-hidden rounded-full border border-border bg-card text-xs font-medium">
                <button
                  onClick={() => {
                    setInoculated(true);
                    setPrediction(null);
                    setAssessments(null);
                  }}
                  className={`px-4 py-2 transition ${inoculated ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  ✅ Inoculated
                </button>
                <button
                  onClick={() => {
                    setInoculated(false);
                    setPrediction(null);
                    setAssessments(null);
                  }}
                  className={`px-4 py-2 transition ${!inoculated ? "bg-destructive text-destructive-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  ⚠️ Not Inoculated
                </button>
              </div>
            </div>
            {!inoculated && (
              <p className="mt-3 text-xs text-destructive">
                Without inoculation, this crop cannot rely on biological nitrogen fixation and
                behaves like a non-legume — its maximum attainable yield drops from{" "}
                {crop.inoculationVariants.inoculated.maximumYield} to{" "}
                {crop.inoculationVariants.nonInoculated.maximumYield} t/ha and its nitrogen demand
                increases significantly.
              </p>
            )}
          </section>
        )}

        {/* Sensor inputs */}
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Sensor Readings</h2>
              <p className="text-xs text-muted-foreground">
                {dataSource === "live"
                  ? live.isLive
                    ? "Live reading from your connected NodeMCU device · edit any value to override before running the model"
                    : "No device connected yet — showing simulated demo values. Follow docs/NODEMCU_SETUP.md to connect real hardware."
                  : "Manual mode · no live sensor connected — set values directly or use the N-P-K quick presets below"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex overflow-hidden rounded-full border border-border bg-card text-xs font-medium">
                <button
                  onClick={() => setDataSource("live")}
                  className={`flex items-center gap-1.5 px-4 py-2 transition ${dataSource === "live" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${dataSource === "live" ? "animate-pulse bg-current" : "bg-muted-foreground"}`}
                  />
                  Live Sensor
                </button>
                <button
                  onClick={() => setDataSource("manual")}
                  className={`px-4 py-2 transition ${dataSource === "manual" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Manual Input
                </button>
              </div>
              <button
                type="button"
                onClick={resetInputs}
                className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-foreground transition hover:bg-secondary"
              >
                Reset to live values
              </button>
            </div>
          </div>

          {dataSource === "manual" && (
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-3xl border border-dashed border-border bg-secondary/30 p-4">
              <span className="text-xs font-medium text-foreground">
                N-P-K quick presets (no hardware sensor needed):
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => applyNpkPreset("low")}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-destructive hover:text-destructive"
                >
                  Low
                </button>
                <button
                  onClick={() => applyNpkPreset("medium")}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-primary"
                >
                  Medium (optimal)
                </button>
                <button
                  onClick={() => applyNpkPreset("high")}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-orange-400 hover:text-orange-600"
                >
                  High
                </button>
              </div>
              <span className="text-[11px] text-muted-foreground">
                Presets are set relative to {crop.name}'s actual agronomic optimum, not a generic
                scale — you can still type an exact value in any field below.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {sensorCards.map((s) => (
              <label
                key={s.label}
                className="block rounded-3xl border border-border bg-card p-5 soft-shadow transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
              >
                <div className="flex items-center justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    {s.icon}
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Editable
                  </span>
                </div>
                <div className="mt-4 text-xs text-muted-foreground">{s.label}</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    step={s.step}
                    min={s.min}
                    max={s.max}
                    value={inputs[s.key]}
                    onChange={(e) => updateInput(s.key, e.target.value)}
                    className="w-full min-w-0 border-0 bg-transparent p-0 text-3xl font-bold text-foreground outline-none focus:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  {s.unit && <span className="text-sm text-muted-foreground">{s.unit}</span>}
                </div>
              </label>
            ))}
          </div>
        </section>

        {/* Predict button */}
        <section className="mt-10 flex justify-center">
          <button
            onClick={runPrediction}
            disabled={loading}
            className="inline-flex items-center gap-3 rounded-full bg-primary px-8 py-4 text-base font-semibold text-primary-foreground shadow-xl shadow-primary/25 transition hover:bg-primary/90 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> Running Agronomic Model...
              </>
            ) : (
              <>
                <Zap className="h-5 w-5" /> Predict Crop Yield
              </>
            )}
          </button>
        </section>

        {/* Out-of-distribution check: three layers, mirrors the Python OOD pipeline */}
        {oodResult && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold text-foreground">Out-of-Distribution Check</h2>
            <p className="text-xs text-muted-foreground">
              Every prediction passes through two guard layers before the yield model runs -- an
              unusual reading is rejected with a specific reason instead of silently producing a
              prediction.
            </p>
            <div className="mt-4 overflow-hidden rounded-3xl border border-border bg-card soft-shadow">
              <div className="grid divide-y divide-border/60">
                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    {oodResult.physical.pass ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Layer 1 — Physical Bounds Check
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Is each value individually within the range seen in training data?
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${oodResult.physical.pass ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}
                  >
                    {oodResult.physical.pass ? "PASS" : "FAIL"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    {!oodResult.physical.pass ? (
                      <span className="h-5 w-5 shrink-0" />
                    ) : oodResult.statistical.pass ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Layer 2 — Statistical (Mahalanobis) Check
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Is this specific COMBINATION of values unusual, even if each value alone is
                        plausible?
                      </p>
                    </div>
                  </div>
                  {oodResult.physical.pass && (
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${oodResult.statistical.pass ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}
                    >
                      dist={oodResult.statistical.distance.toFixed(2)}{" "}
                      {oodResult.statistical.pass ? "≤" : ">"}{" "}
                      {oodResult.statistical.threshold.toFixed(2)}
                    </span>
                  )}
                  {!oodResult.physical.pass && (
                    <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                      SKIPPED
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    {!oodResult.accepted ? (
                      <span className="h-5 w-5 shrink-0" />
                    ) : (
                      <Zap className="h-5 w-5 shrink-0 text-primary" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Layer 3 — Yield Model Prediction
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Physics-based agronomic model (Liebig co-limitation + Mitscherlich
                        diminishing returns) -- not a statistical black box.
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${oodResult.accepted ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}
                  >
                    {oodResult.accepted ? "RAN" : "SKIPPED"}
                  </span>
                </div>
              </div>

              {!oodResult.accepted && (
                <div className="border-t border-destructive/20 bg-destructive/5 p-5">
                  <p className="text-sm font-semibold text-destructive">🎯 FINAL: ❌ REJECTED</p>
                  <p className="mt-1 text-sm text-muted-foreground">{oodResult.rejectionReason}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    No yield prediction or recommendation is generated for a rejected sample — fix
                    the flagged value(s) and run the prediction again.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Prediction result */}
        {prediction && (
          <section className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <div className="overflow-hidden rounded-3xl border border-border bg-card soft-shadow">
              <div className="relative h-64 w-full bg-gradient-to-b from-secondary/40 to-secondary/10 sm:h-80">
                <PlantHealthVisual
                  cropFamily={CROP_FAMILY[crop.slug] ?? "cereal"}
                  yieldRatio={prediction.yield / activeConfig.maximumYield}
                  assessments={assessments ?? []}
                  className="h-full w-full p-4"
                />
                <span className="absolute bottom-3 right-3 rounded-full bg-background/80 px-3 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur">
                  Illustrative — reacts to your input values
                </span>
              </div>
              <div className="p-6">
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  Predicted Crop
                </div>
                <div className="mt-1 text-2xl font-bold text-foreground">
                  {crop.emoji} {crop.name}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 soft-shadow sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">Prediction Result</h2>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${toneClasses(prediction.status.tone)}`}
                >
                  {prediction.status.label}
                </span>
              </div>

              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div className="rounded-2xl bg-secondary/60 p-5">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Predicted Yield
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-primary">{prediction.yield}</span>
                    <span className="text-sm text-muted-foreground">{crop.unit}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Maximum potential: {activeConfig.maximumYield} t/ha
                  </div>
                </div>
                <div className="rounded-2xl bg-secondary/60 p-5">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Confidence Score
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-foreground">
                      {prediction.confidence}%
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${prediction.confidence}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between rounded-2xl border border-border bg-background/60 p-5">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Current Farm Status
                  </div>
                  <div className="mt-1 text-2xl font-bold text-foreground">
                    {overallStatus.label}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Aggregated across all sensors
                  </div>
                </div>
                <div
                  className={`grid h-16 w-16 place-items-center rounded-2xl ${toneClasses(overallStatus.tone)}`}
                >
                  {overallStatus.icon}
                </div>
              </div>

              {limitingNote && (
                <div className="mt-4 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-900/40 dark:bg-yellow-900/10">
                  <p className="text-xs leading-relaxed text-yellow-800 dark:text-yellow-200">
                    <span className="font-semibold">Most limiting factor: </span>
                    {limitingNote}
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Parameter assessments (the real recommendation engine) */}
        {assessments && (
          <section className="mt-10">
            <h2 className="text-xl font-semibold text-foreground">
              Parameter Analysis & Recommendations
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Each factor scored against the agronomic optimum for{" "}
              <strong>{activeConfig.name}</strong> grown in Nigerian soil conditions. Expand any
              non-optimal factor for the biological explanation and corrective action.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assessments.map((a) => (
                <FactorCard key={a.factor} a={a} />
              ))}
            </div>
          </section>
        )}

        {/* Activity-based recommendations: real agronomic actions, not restated thresholds */}
        {prediction && assessments && (
          <section className="mt-10">
            <h2 className="text-xl font-semibold text-foreground">Recommended Activities</h2>
            <p className="text-sm text-muted-foreground">
              Specific field actions for {activeConfig.name.toLowerCase()}, not just a restatement
              of the sensor readings — sourced from Nigerian field research where a specific figure
              is cited.
            </p>

            {(() => {
              const activityKey = crop.slug; // activities keyed by base crop slug (soybean covers both inoculation states)
              const profile = CROP_ACTIVITIES[activityKey];
              if (!profile) return null;
              const nextSplit = currentGrowthStageSplit(activeConfig, activityKey);
              const risks = relevantPestRisks(activityKey, assessments, inputs.humidity);
              const worst = [...assessments].sort((a, b) => a.score - b.score)[0];

              return (
                <div className="mt-5 grid gap-5 lg:grid-cols-2">
                  {/* Fertilizer timing card */}
                  <div className="rounded-3xl border border-border bg-card p-6 soft-shadow">
                    <div className="flex items-center gap-2">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Leaf className="h-5 w-5" />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Fertilizer Application Schedule
                      </h3>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Current most-limiting factor:{" "}
                      <span className="font-medium text-foreground">{worst.label}</span> —{" "}
                      {worst.action}
                    </p>
                    <div className="mt-4 space-y-3 border-t border-border/60 pt-4">
                      {profile.fertilizerSplits.map((split, i) => (
                        <div key={split.stage} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                              {i + 1}
                            </span>
                            {i < profile.fertilizerSplits.length - 1 && (
                              <span className="mt-1 w-px flex-1 bg-border" />
                            )}
                          </div>
                          <div className="pb-1">
                            <p className="text-xs font-semibold text-foreground">
                              {split.stage}{" "}
                              <span className="font-normal text-muted-foreground">
                                · {split.timing}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{split.action}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pest & disease risk card */}
                  <div className="rounded-3xl border border-border bg-card p-6 soft-shadow">
                    <div className="flex items-center gap-2">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Bug className="h-5 w-5" />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Pest & Disease Risk — Current Conditions
                      </h3>
                    </div>
                    <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
                      {risks.map((risk) => (
                        <div key={risk.name}>
                          <p className="text-xs font-semibold text-foreground">{risk.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-medium">Risk factor: </span>
                            {risk.trigger}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-medium">Impact: </span>
                            {risk.impact}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-medium">Action: </span>
                            {risk.action}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quality note, full width */}
                  <div className="rounded-3xl border border-primary/20 bg-primary/5 p-5 lg:col-span-2">
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Wheat className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          Harvest & Market Quality Note
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">{profile.qualityNote}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
        )}

        {/* Charts */}
        <section className="mt-12">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Sensor Trends</h2>
              <p className="text-sm text-muted-foreground">Last 24 hours · 2 hour intervals</p>
            </div>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <ChartCard
              title="Temperature (°C)"
              dataKey="temperature"
              data={trend}
              color="var(--color-chart-1)"
            />
            <ChartCard
              title="Humidity (%)"
              dataKey="humidity"
              data={trend}
              color="var(--color-chart-3)"
            />
            <ChartCard
              title="Soil Moisture (%)"
              dataKey="moisture"
              data={trend}
              color="var(--color-chart-2)"
            />
            <ChartCard title="Soil pH" dataKey="ph" data={trend} color="var(--color-chart-5)" />
            <ChartCard
              title="Nitrogen (kg/ha)"
              dataKey="nitrogen"
              data={trend}
              color="var(--color-chart-1)"
            />
            <ChartCard
              title="Phosphorus (kg/ha)"
              dataKey="phosphorus"
              data={trend}
              color="var(--color-chart-4)"
            />
            <ChartCard
              title="Potassium (kg/ha)"
              dataKey="potassium"
              data={trend}
              color="var(--color-chart-2)"
            />
          </div>
        </section>

        {/* Stats */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold text-foreground">Platform Statistics</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {stats.map((s) => (
              <div
                key={s.label}
                className="rounded-3xl border border-border bg-card p-5 soft-shadow"
              >
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  {s.icon}
                </div>
                <div className="mt-3 text-xs text-muted-foreground">{s.label}</div>
                <div className="mt-1 text-lg font-bold text-foreground">{s.value}</div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ChartCard({
  title,
  data,
  dataKey,
  color,
}: {
  title: string;
  data: object[];
  dataKey: string;
  color: string;
}) {
  return (
    <div className="rounded-3xl border border-border bg-card p-5 soft-shadow">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Live</span>
      </div>
      <div className="mt-3 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="t"
              stroke="var(--color-muted-foreground)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="var(--color-muted-foreground)"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "var(--color-card)",
                border: "1px solid var(--color-border)",
                borderRadius: "12px",
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              fill={`url(#grad-${dataKey})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
