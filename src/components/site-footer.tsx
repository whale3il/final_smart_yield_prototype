import { Sprout, BadgeCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer id="about" className="mt-24 border-t border-border/60 bg-secondary/40">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Sprout className="h-5 w-5" />
            </span>
            <span className="font-semibold">Smart Agricultural Yield Prediction System</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              Machine Learning-Based Crop Yield Prediction Using Real-Time Soil and Environmental Parameters Acquired from an ESP32-Based Sensing System          </p>
        </div>
        <div className="text-sm">
          <h4 className="font-semibold text-foreground">Developed By</h4>
          <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
            <span>Isiaka Sheriffdeen Olawale</span>
            <span
              title="Original creator of this project"
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
            >
              <BadgeCheck className="h-3 w-3" />
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
            <span>Abdulganiy Abdusobur Adesina</span>
            <span
              title="Original creator of this project"
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
            >
              <BadgeCheck className="h-3 w-3" />
            </span>
          </p>
          {/* <p className="text-muted-foreground">Abdulganiy Abdusobur Adesina </p> */}
          <p className="mt-2 text-muted-foreground">Final Year Project</p>
          <p className="text-muted-foreground">Department of Computer Engineering</p>
        </div>
        <div className="text-sm">
          <h4 className="font-semibold text-foreground">Technology Stack</h4>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li>ESP-32 Devkit</li>
            <li>Soil & Environmental IoT Sensors</li>
            <li>Machine Learning Regression Model</li>
            <li>React Dashboard · Real-time Analytics</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Smart Agricultural Yield Prediction System · Academic Project ·{" "}
        <span className="inline-flex items-center gap-1">
          Designed by Cloudflare D.whale  <BadgeCheck className="h-3 w-3 text-primary" />
        </span>
      </div>
    </footer>
  );
}
