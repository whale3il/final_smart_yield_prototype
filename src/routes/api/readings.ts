import { createFileRoute } from "@tanstack/react-router";

// ============================================================================
// /api/readings
// ============================================================================
// POST -- called by the NodeMCU/ESP32 device to push a new sensor reading.
// GET  -- called by the dashboard (polling) to fetch the latest reading for
//         a given device/crop key.
//
// Storage: Upstash Redis REST API. Chosen because Vercel/Netlify serverless
// functions are stateless -- each request gets a fresh instance with no
// shared memory -- so the POST from your NodeMCU and the GET from a
// browser tab would never see the same data without an external store.
// Upstash's REST API needs no persistent TCP connection and no SDK, which
// keeps this endpoint dependency-free -- just two environment variables.
//
// Required environment variables (set in Vercel/Netlify project settings):
//   UPSTASH_REDIS_REST_URL
//   UPSTASH_REDIS_REST_TOKEN
//   DEVICE_API_KEY          -- shared secret the NodeMCU sends in a header,
//                              so random internet traffic can't write fake
//                              readings into your dashboard.
//
// See docs/REDIS_SETUP.md and docs/NODEMCU_SETUP.md for how to obtain/wire
// these up end to end.
// ============================================================================

interface SensorReading {
  temp: number;
  humidity: number;
  moisture: number;
  ph: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  deviceId?: string;
  timestamp?: number;
}

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const DEVICE_API_KEY = process.env.DEVICE_API_KEY;

async function redisSet(key: string, value: unknown) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error("Redis not configured");
  const res = await fetch(`${REDIS_URL}/set/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  if (!res.ok) throw new Error(`Redis SET failed: ${res.status}`);
  return res.json();
}

async function redisGet(key: string) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error("Redis not configured");
  const res = await fetch(`${REDIS_URL}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
  });
  if (!res.ok) throw new Error(`Redis GET failed: ${res.status}`);
  const data = await res.json();
  return data.result ? JSON.parse(data.result) : null;
}

function isValidReading(body: unknown): body is SensorReading {
  if (typeof body !== "object" || body === null) return false;
  const r = body as Record<string, unknown>;
  const numFields = ["temp", "humidity", "moisture", "ph", "nitrogen", "phosphorus", "potassium"];
  return numFields.every((f) => typeof r[f] === "number" && Number.isFinite(r[f] as number));
}

export const Route = createFileRoute("/api/readings")({
  server: {
    handlers: {
      // NodeMCU calls this every N seconds with its latest sensor values
      POST: async ({ request }) => {
        if (!REDIS_URL || !REDIS_TOKEN) {
          return Response.json(
            { error: "Server not configured: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN missing" },
            { status: 503 },
          );
        }

        // Simple shared-secret auth so random internet traffic can't write fake readings
        if (DEVICE_API_KEY) {
          const key = request.headers.get("x-device-key");
          if (key !== DEVICE_API_KEY) {
            return Response.json({ error: "Unauthorized" }, { status: 401 });
          }
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        if (!isValidReading(body)) {
          return Response.json(
            { error: "Body must include numeric temp, humidity, moisture, ph, nitrogen, phosphorus, potassium" },
            { status: 400 },
          );
        }

        const deviceId = typeof (body as SensorReading).deviceId === "string" ? (body as SensorReading).deviceId! : "default";
        const reading: SensorReading = { ...body, deviceId, timestamp: Date.now() };

        try {
          await redisSet(`reading:${deviceId}`, reading);
          return Response.json({ ok: true, stored: reading });
        } catch (err) {
          return Response.json({ error: String(err) }, { status: 502 });
        }
      },

      // Dashboard polls this to display the latest live reading
      GET: async ({ request }) => {
        if (!REDIS_URL || !REDIS_TOKEN) {
          return Response.json({ configured: false, reading: null });
        }
        const url = new URL(request.url);
        const deviceId = url.searchParams.get("deviceId") ?? "default";

        try {
          const reading = await redisGet(`reading:${deviceId}`);
          return Response.json({ configured: true, reading });
        } catch (err) {
          return Response.json({ error: String(err) }, { status: 502 });
        }
      },
    },
  },
});
