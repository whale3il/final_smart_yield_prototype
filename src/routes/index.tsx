import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Cpu, LineChart, Sprout, Wifi, Droplets, Sun } from "lucide-react";
import heroImage from "@/assets/hero-farm.jpg";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 pt-16 pb-20 sm:px-6 md:pt-24 lg:grid-cols-2 lg:px-8">
          <div className="flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              <Wifi className="h-3.5 w-3.5" /> IoT · Machine Learning · Real-time
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] text-foreground sm:text-5xl lg:text-6xl">
              Smart <span className="text-primary">Agricultural</span>  Yield <span className="text-primary">&nbsp; Prediction</span> System
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
              Machine Learning based crop yield prediction using real-time soil and
              environmental parameters captured by Arduino Nano and NodeMCU sensors.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/crops"
                className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90"
              >
                Start Prediction
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center rounded-full border border-border bg-card px-6 py-3 text-sm font-medium text-foreground transition hover:bg-secondary"
              >
                How it works
              </a>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-border/60 pt-8">
              {[
                { k: "97%", v: "Model Accuracy" },
                { k: "6", v: "Supported Crops" },
                { k: "4", v: "Live Sensors" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="text-2xl font-bold text-foreground">{s.k}</dt>
                  <dd className="text-xs text-muted-foreground">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div className="relative overflow-hidden rounded-3xl border border-border soft-shadow">
              <img
                src={heroImage}
                alt="Smart farming field with IoT sensors and AI overlays"
                width={1600}
                height={1000}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-background/85 p-4 backdrop-blur">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Live Sensor Feed</span>
                  <span className="flex items-center gap-1.5 text-primary">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" /> Streaming
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  {[
                    { i: <Sun className="h-4 w-4" />, l: "Temp", v: "28°C" },
                    { i: <Droplets className="h-4 w-4" />, l: "Humidity", v: "72%" },
                    { i: <Sprout className="h-4 w-4" />, l: "Soil", v: "pH 6.7" },
                  ].map((x) => (
                    <div key={x.l} className="rounded-xl bg-secondary/70 p-2">
                      <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        {x.i}
                      </div>
                      <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{x.l}</div>
                      <div className="text-sm font-semibold text-foreground">{x.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { i: <Wifi className="h-5 w-5" />, t: "Real-time IoT Sensors", d: "Arduino Nano and NodeMCU stream soil moisture, temperature, humidity, and pH continuously." },
            { i: <Cpu className="h-5 w-5" />, t: "ML Prediction Engine", d: "A trained regression model estimates yield per hectare with high accuracy." },
            { i: <LineChart className="h-5 w-5" />, t: "Actionable Insights", d: "Weather-style dashboard with recommendations for irrigation, fertilizer, and soil health." },
          ].map((f) => (
            <div key={f.t} className="rounded-3xl border border-border bg-card p-6 soft-shadow">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                {f.i}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-foreground">{f.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
