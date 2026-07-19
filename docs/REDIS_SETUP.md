# Redis Setup (Upstash) — for storing live sensor readings

## Why this is needed

Vercel and Netlify serverless functions are **stateless**: every request your
NodeMCU or your browser makes spins up a fresh function instance with no
memory of the previous one. Without an external store, a reading your
NodeMCU POSTs would vanish immediately — the dashboard's next GET request
would have no way to see it.

Upstash Redis solves this with a tiny **REST API** (not a normal Redis
connection), which means:
- No persistent TCP connection needed (works fine from a serverless function)
- No SDK/package to install — the API route in this project talks to it with
  plain `fetch()`
- A generous free tier (10,000 commands/day) that's more than enough for a
  device reporting every 5–10 seconds

## Step 1 — Create a free Upstash account and database

1. Go to https://upstash.com and sign up (GitHub login works)
2. Click **Create Database**
3. Name it something like `smart-agri-readings`
4. Choose the region closest to where your Vercel/Netlify functions run
   (e.g. if your Vercel project deploys to `iad1` / Washington D.C., pick a
   US East region)
5. Type: **Regional** (not Global — you don't need multi-region for this)
6. Click Create

## Step 2 — Get your REST credentials

On the database's detail page, scroll to the **REST API** section. You'll see:

```
UPSTASH_REDIS_REST_URL   = https://xxxxx-xxxxx.upstash.io
UPSTASH_REDIS_REST_TOKEN = AXXXaBcD1234...
```

Copy both — you'll paste them into your hosting provider in the next step.

## Step 3 — Add the environment variables to your deployment

### On Vercel
1. Go to your project → **Settings** → **Environment Variables**
2. Add:
   | Key | Value |
   |---|---|
   | `UPSTASH_REDIS_REST_URL` | (paste from Upstash) |
   | `UPSTASH_REDIS_REST_TOKEN` | (paste from Upstash) |
   | `DEVICE_API_KEY` | any long random string you make up — this is the shared secret your NodeMCU will send to prove it's really your device |
3. Redeploy the project (Vercel → Deployments → ⋯ → Redeploy) so the new
   variables take effect

### On Netlify
1. Go to your site → **Site configuration** → **Environment variables**
2. Add the same three variables as above
3. Trigger a redeploy

## Step 4 — Verify it's working

Once deployed, test the endpoint directly with `curl` (replace the URL and
key with your own):

```bash
curl -X POST https://your-site.vercel.app/api/readings \
  -H "Content-Type: application/json" \
  -H "x-device-key: YOUR_DEVICE_API_KEY" \
  -d '{"temp":27.5,"humidity":68,"moisture":62,"ph":6.4,"nitrogen":130,"phosphorus":85,"potassium":170}'
```

Expected response:
```json
{"ok": true, "stored": {"temp": 27.5, "humidity": 68, ..., "deviceId": "default", "timestamp": 1737...}}
```

Then confirm the dashboard can read it back:

```bash
curl https://your-site.vercel.app/api/readings?deviceId=default
```

Expected response:
```json
{"configured": true, "reading": {"temp": 27.5, ...}}
```

If you get `{"configured": false, "reading": null}`, the environment
variables aren't set correctly yet — double check Step 3.

## What "deviceId" is for

If you ever run more than one NodeMCU (e.g. one per crop plot), give each a
different `deviceId` in its POST payload, and pass the matching `?deviceId=`
on the dashboard. If you only have one device, you can leave this out
entirely — it defaults to `"default"`, which is what the crop dashboard
polls automatically.

## Cost

Upstash's free tier: 10,000 commands/day, 256MB storage. A single NodeMCU
posting every 10 seconds uses about 8,640 requests/day (well under the
limit) even with the dashboard polling on top of that.
