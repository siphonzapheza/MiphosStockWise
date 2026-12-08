# Deploying StockWise

Beginner-friendly instructions for building, running, and deploying the app.

> Deployment status: this guide prepares and validates the container. Publishing a public URL requires an external hosting account and repository access. Do not report a deployment as complete until the URL is opened in a private/incognito window.

## How StockWise is put together

- **The screens (frontend):** a React app that runs in your browser. When we build it,
  it becomes a folder of static files (HTML, CSS, JavaScript).
- **The data (backend):** Supabase in the cloud — accounts, products, sales, and all the
  security rules. The frontend talks to it directly over the internet.
- **Docker:** packages the frontend and a small web server (Nginx) into one "image" —
  a self-contained box that can run the same way on your laptop or in the cloud.

```
Browser ──> Nginx (inside the container) ──> serves the app's static files
    └────────────> Supabase (cloud) <──── the app reads/writes data directly
```

## Which values are public, and why that's safe

The frontend uses two values from environment variables:

- `VITE_SUPABASE_URL` — your project's address.
- `VITE_SUPABASE_ANON_KEY` — the **publishable** browser key.

Both are **safe to expose**. They only identify your project; they don't unlock data.
Every read/write is checked by Row Level Security *inside the database*, so a copy of
these two values gives an attacker nothing without a signed-in account.

The **service-role key** (the powerful one) is never used in this app's frontend and
must never be committed to Git or placed in `.env` for the browser.

### How Vite embeds environment variables

When you run `npm run build` (or the Docker build), Vite takes every variable that
starts with `VITE_` and **copies its value into the built files**. That's why:

- Changing a value requires a **rebuild** — editing `.env` alone does nothing to an
  already-built app.
- Never put a secret in a `VITE_` variable — it *will* end up in the browser.

## Prerequisites: install Docker

1. Go to https://docs.docker.com/get-docker/ and install **Docker Desktop** for your
   operating system (Windows, macOS, or Linux).
2. Start Docker Desktop and wait until it says "running".
3. Check it works — in a terminal: `docker --version`

## Local development

Copy the safe template and add only the public Supabase values:

```bash
cp .env.example .env
```

On Windows Command Prompt, use `copy .env.example .env` instead.

Then start the Vite development container:

```bash
docker compose up --build
```

Open http://localhost:5173. Stop with `Ctrl+C`, or run it in the background:

```bash
docker compose up -d --build
docker compose down
```

The Compose configuration uses the `development` Dockerfile stage. Source changes in
`src/`, `public/`, and `index.html` are visible without rebuilding the container.

(You can also skip Docker locally: `npm install && npm run dev`.)

## Build and run the production image

Read the values from `.env`, then pass them as build arguments. Example for macOS/Linux:

```bash
set -a
source .env
set +a
docker build \
  --build-arg VITE_SUPABASE_URL="$VITE_SUPABASE_URL" \
  --build-arg VITE_SUPABASE_ANON_KEY="$VITE_SUPABASE_ANON_KEY" \
  -t stockwise:local .
```

Example PowerShell:

```powershell
docker build `
  --build-arg "VITE_SUPABASE_URL=$env:VITE_SUPABASE_URL" `
  --build-arg "VITE_SUPABASE_ANON_KEY=$env:VITE_SUPABASE_ANON_KEY" `
  -t stockwise:local .
```

Run the production container:

```bash
docker run -d --name stockwise -p 8080:8080 stockwise:local
```

Open http://localhost:8080. The container serves Vite's static files through Nginx
and listens on port `8080`, which also matches common cloud container platforms.

## Useful commands

```bash
docker logs stockwise         # view startup/request logs
docker logs --tail 100 stockwise
docker ps                     # list running containers
docker inspect stockwise      # inspect health and configuration
docker stop stockwise         # stop the container
docker rm stockwise           # remove a stopped container
docker compose down           # stop anything started with Docker Compose
```

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| Page is blank after deploy | Frontend env values missing at build time. Rebuild with the right `VITE_` variables (see below). |
| "Cannot reach the server" in the app | Wrong `VITE_SUPABASE_URL`, or your Supabase project is paused. Check the Supabase dashboard. |
| A refresh on /products gives "404 Not found" | The Nginx config isn't being used. Ensure `nginx.conf` was copied (it's in the image). |
| Port already in use | Change the left side of the port mapping: `-p 8081:80`. |
| Changed `.env` but the app behaves the same | Environment values are baked in at build time — rebuild the image. |

## Rebuilding when configuration changes

Because `VITE_` values are embedded at build time, after changing `.env` you must rebuild:

```bash
docker compose up --build     # if using compose
# or
docker build -t stockwise . && docker rm -f stockwise && docker run -d -p 8080:80 --name stockwise stockwise
```

## Deploying to the internet

### Recommended no-cost option: Render Free Web Service

As checked from Render's official current documentation, **Render** is the recommended
no-cost starting point. A free Web Service builds this repository's `Dockerfile`, gets
an HTTPS URL, and does not require a credit card. It includes 750 free instance-hours
per calendar month, but spins down after 15 minutes without traffic. The next request
can take about a minute while it starts. Free services have limited scaling and no
persistent disk and are not suitable for serious production.

For container-specific hosting, alternatives include Google Cloud Run and Railway,
but their billing, trial, and account requirements may change. Cloud Run generally needs
billing-enabled Google Cloud access. Railway offers a small free/no-card plan with usage
limits; paid usage begins after included credits or plan limits. Railway and Cloud Run
can run the same Docker image, but neither requires Docker Compose.

### Step-by-step (Render)

1. Push this project to a **GitHub** repository (commit everything except `.env` —
   it's already in `.gitignore`).
2. On https://render.com, sign in with GitHub and click **New → Web Service**.
3. Connect the repository. Render detects the `Dockerfile` automatically — keep that
   setting.
4. Under **Environment variables**, add:
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_ANON_KEY` = your publishable key
   Render must receive these as Docker build arguments. Configure your service build
   command or Docker build environment in the Render dashboard so they are available
   during `docker build`. Rebuild the service after every environment change.
5. Choose the **Free** instance type and click **Create Web Service**.
6. Wait for the build; your public URL appears (e.g. `https://stockwise.onrender.com`).

### Connecting the deployed frontend to Supabase

Nothing extra is needed — the built app talks to Supabase from any domain. But do this
one thing: in the Supabase dashboard under **Authentication → URL Configuration**, add
your Render URL to the allowed redirect list (e.g.
`https://stockwise.onrender.com`). This keeps password-reset links pointing at the
right site. Also update the reset redirect in the app if it hardcodes a domain —
StockWise uses `window.location.origin`, so it adjusts automatically.

## Verification checklist for the live app

Do all of these in a **private/incognito window**:

- [ ] The public URL loads with the StockWise sign-in screen, and the padlock shows HTTPS.
- [ ] Refreshing while on the Products or Reports page reloads the same page (SPA routing works).
- [ ] You can register a business account and land on the dashboard.
- [ ] Adding a product works and it appears in the list.
- [ ] Recording a sale reduces the stock count immediately.
- [ ] The movement history shows the initial stock and the sale.
- [ ] Signing out returns you to the sign-in screen; the back button doesn't restore the session.
- [ ] All of the above still work after the container sleeps and cold-starts.
