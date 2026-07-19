import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { CROPS } from "@/lib/crops";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/crops")({
  head: () => ({
    meta: [
      { title: "Select a Crop · Smart Crop Yield Prediction" },
      { name: "description", content: "Choose from six supported crops to generate a machine learning yield prediction from live sensor data." },
    ],
  }),
  component: CropsPage,
});

function CropsPage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            Step 1 of 2
          </span>
          <h1 className="mt-4 text-3xl font-bold text-foreground sm:text-4xl">Select a crop</h1>
          <p className="mt-2 text-muted-foreground">
            Pick the crop you're growing. The model will use the latest live sensor readings to predict yield.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CROPS.map((c) => {
            const active = selected === c.slug;
            return (
              <button
                key={c.slug}
                onClick={() => setSelected(c.slug)}
                className={`group relative overflow-hidden rounded-3xl border bg-card text-left transition-all duration-200 soft-shadow hover:-translate-y-1 hover:shadow-xl ${
                  active ? "border-primary ring-2 ring-primary" : "border-border"
                }`}
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={c.image}
                    alt={`${c.name} crop`}
                    width={800}
                    height={600}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  {active && (
                    <span className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
                      <Check className="h-4 w-4" />
                    </span>
                  )}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-foreground">
                      <span className="mr-2">{c.emoji}</span>{c.name}
                    </h3>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="sticky bottom-4 mt-10 flex justify-end">
          <button
            disabled={!selected}
            onClick={() => selected && navigate({ to: "/predict/$crop", params: { crop: selected } })}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
          >
            Continue to Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
