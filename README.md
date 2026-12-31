# URL Shortener

Publish preview-first aliases, alternate between two destinations and inspect daily traffic by variant.

![Application walkthrough](docs/system.png)

## Reproduce the counting test

For the local API, set a temporary owner key in PowerShell before starting the server. Use a local demo key only. Never reuse a GitHub password or a deployed credential.

```powershell
$env:OWNER_KEY = [guid]::NewGuid().ToString("N")
$env:OWNER_KEY
npm.cmd start
```

Enter the displayed key in your own local page to publish an alias. Set a second HTTPS destination, open Preview and click Continue. Visit again in a fresh tab. Select Stats to inspect UTC counts. Compose forwards the same environment variable.

One transaction updates the route counter, daily aggregate and optional retry receipt. A repeated visit ID for the same alias within 24 hours returns the original assignment. Pausing or expiring the route still blocks replays. Receipts are cleaned during visits that include an ID. This counts Continue requests, not unique people. The API has no public abuse protection. Use a trusted local environment.

The integration suite issues 12 concurrent duplicate visits and checks the totals. The benchmark measures independent visit writes without retry IDs.

## Run the integrated service

Use Node.js 24.12 or newer. There are no application packages to install. Run the commands from the repository root.

```powershell
npm.cmd test
npm.cmd run bench
npm.cmd start
```

Open http://127.0.0.1:8080/ locally. Inspect /health and /metrics for status and Prometheus-format process counters. Alternatively, run `docker compose up --build` with Docker running. Use one project at a time on port 8080. Docker stores SQLite state on a named volume, separate from the Node application's local.sqlite file.

The TypeScript API uses Node's built-in SQLite with write-ahead logging. All requests in one process share a synchronous connection. Run only on a trusted development machine. Key limitations include a single coordinator and no tenant isolation, public rate controls or global storage cap. The benchmark uses a temporary database, 10 warm-ups and 320 checked requests across eight clients. It reports throughput and p50/p95/p99 latency. Reproduce locally before citing any numbers.

## Browser and Cloudflare edition

The existing Worker deployment is separate. It does not host the Node process, SQLite file or Docker containers. The following sections describe that edition.

## Try it

Open the sample GitHub route. Pause and resume a draft without deleting its counts. Published routes require the owner key to pause or resume. Create a draft with a second HTTPS destination. Open Preview and continue twice, then check Stats. To test a shared route, publish with the owner key and open the copied URL in a private window.

## Run the web edition locally

Use Node.js 24.12 or newer and a current browser. From the directory containing package.json, run the following commands in Windows PowerShell. The first Wrangler run downloads its CLI from npm.

```powershell
npm.cmd test
npm.cmd run dev
```

Open the localhost URL printed in the terminal. Stop with Ctrl+C. For a static-only preview use `py -m http.server 8080 --directory public` and open http://localhost:8080/ instead. Use a separate port for each project when previewing multiple sites. Avoid opening the HTML file directly.

## How it works

The fragment identifies a route. A Durable Object serializes visits for that alias. Previews are read-only. A visit chooses the less-used destination by alternating on the total visit count. An expiry check runs on the server. Drafts live in localStorage. A real published URL still needs the Worker and the stored route.

## Deploy

Use Cloudflare Workers Free. Review the unique service name in wrangler.toml before deploying. Sign in with `npx.cmd wrangler@4 login`, verify your account with `npx.cmd wrangler@4 whoami`, then run `npm.cmd run deploy`. Only deploy to an unused service name or this project's previous deployment.

After deployment run `npx.cmd wrangler@4 secret put OWNER_KEY` inside this folder. Paste a unique random password of at least 32 characters from your password manager when prompted. Save it privately. For local testing only, create a file named `.dev.vars` beside wrangler.toml with `OWNER_KEY="your-local-only-value"` and restart the dev server. Use a different value in production.

Copy the printed HTTPS URL to the GitHub About website field and add it above the Try it section after checking it on another device. Keep the same Worker name and account for updates. Pushing changes to GitHub alone does not refresh a CLI deployment.

## Boundaries

Visits count Continue requests, including retries and cancelled destination changes. This is round robin, not sticky traffic allocation. Aliases cannot be reused even after expiry. Stats are public to people with the link. The route list is local and exported history is not a server backup. The sample is a fixed destination. Never enter an owner key on an unfamiliar origin.

Free hosting has quotas. Monitor usage and retain the source archive. No external analytics or third-party application code is required at runtime.
