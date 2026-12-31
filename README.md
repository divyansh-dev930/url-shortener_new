# URL Shortener

A short-link service with an explicit destination preview, paired destinations and scheduled expiry.

[Source on GitHub](https://github.com/divyansh-dev930/url-shortener_new)

![URL Shortener interface](docs/preview.png)

## Try it

Open the sample GitHub route. Pause and resume a draft without deleting its counts. Published routes require the owner key to pause or resume. Create a draft with a second HTTPS destination. Open Preview and continue twice, then check Stats. To test a shared route, publish with the owner key and open the copied URL in a private window.

## Run locally

Use Node.js 24 LTS and a current browser. From the directory containing package.json, run the following commands in Windows PowerShell. The first Wrangler run downloads its CLI from npm.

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
