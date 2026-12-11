# Dunce Derby landing page

The landing page for [Dunce Derby](https://duncederby.com), a pack of tiny browser games in the
making (play solo, with friends on one TV, or against your own chat), and the workbench where the
graphic profile is defined and tested before the games themselves are built.

- `/` is the landing page, always in the Chalkboard palette, with a playable Half Baked demo: cut
  an irregular pixel cake into two equal halves with one vertical cut and watch the pieces land on
  a scale. Below it: the three ways to play (`src/site/content/modes.ts`), the list of games
  (`src/site/content/games.ts`) and an invitation to pitch one.
- `/styleguide/` is the graphic profile: three 16-color palettes and three pixel fonts you can
  switch (and share with `?palette=` and `?font=`), the UI primitives, every sprite, generated
  viewers and cakes, the "Host loses" sequence and stream readability tests.
- `/styleguide/capture/` renders the host stage at exactly 1280 x 720 for capture tests.

The written profile is [docs/graphic-profile.md](docs/graphic-profile.md). It is a static site:
no backend, no cookies, no storage, no requests to third parties.

All artwork must be original. Third-party fonts are permitted under their verified open licenses.

## Run it locally

You need Node.js 22 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # type check + production build into dist/
npm run preview    # serve dist/ on http://localhost:4173
```

## Test on a phone on the same network

The dev server (and `npm run preview`) listen on every network interface.

1. Run `npm run dev` on your computer.
2. Vite prints a `Network:` address, `http://<your computer's local address>:5173/`. Open that
   address on a phone connected to the same Wi-Fi.
3. If the phone cannot connect, allow Node.js through the computer's firewall for private
   networks (Windows asks the first time; otherwise add an inbound rule for TCP port 5173).

Add `?cake=123` to start the demo with a known cake, and `?palette=party-paper&font=jersey-10`
to try another look.

## Replace a sprite with a hand-made PNG

Draw it in the source palette (Party Paper; palette files for Aseprite, GIMP and Krita are in
`assets/palettes/`), save it as `assets/sprites/<sprite id>.png` at exactly the placeholder's size,
and rebuild. The build stops with an error that names the file and the color if a pixel is
outside the source palette. Details: [docs/graphic-profile.md](docs/graphic-profile.md), section 10.

## Deploy as a Portainer stack from this repository

The image is built from this public repository by `docker-compose.yml` (Node build stage, then
nginx:alpine). No registry is needed.

1. In Portainer, open the environment you deploy to and go to **Stacks > Add stack**.
2. Give it a name, for example `duncederby-landing`.
3. Choose **Repository** as the build method.
4. Repository URL: `https://github.com/lundstream/duncederby-landing`. Repository reference:
   `refs/heads/main`. Compose path: `docker-compose.yml`. No authentication is needed for a public
   repository.
5. Under **Environment variables**, add `LANDING_PORT` with the host port to publish (default
   `8080`). Optionally add `SITE_URL` if the site is served from another origin than
   `https://duncederby.com` (it is used in the Open Graph tags).
6. Optional: enable **GitOps updates** (polling or webhook) so pushes to `main` redeploy the stack.
   Turn on **Force redeployment** or **Re-pull image** if Portainer offers it, so the image is
   rebuilt from the new commit.
7. Click **Deploy the stack**. The first build takes a minute or two (it installs dependencies,
   runs the unit tests and builds the site).
8. Check it: `http://<docker host>:<LANDING_PORT>/` shows the page and
   `http://<docker host>:<LANDING_PORT>/healthz` answers `ok`. The container's health status in
   Portainer turns **healthy** after the first check.

To update by hand: open the stack and click **Pull and redeploy** (or **Update the stack** with
"Re-pull image and redeploy").

### TLS and the domain

The container serves plain HTTP on port 80. Put it behind your reverse proxy (Nginx Proxy
Manager, Traefik, Caddy, ...) for `duncederby.com` and terminate TLS there. Add
`Strict-Transport-Security` at the proxy once HTTPS works; the container cannot know whether it
is reached over HTTPS.

### Without Portainer

```sh
docker compose up -d --build          # http://localhost:8080
LANDING_PORT=9000 docker compose up -d --build
```

## Deployed with Portainer

The live site runs as a Portainer stack named `duncederby-landing`:

- **Git-based stack** from this repository: branch `main`, compose file `docker-compose.yml`. The
  image is built on the server, and the unit tests run as part of that build.
- **Automatic updates by polling** the repository every 5 minutes. A push to `main` is built and
  deployed without manual steps; a failing test stops the build and leaves the running site as it
  was. `pull_policy: build` in the compose file keeps Portainer's pre-redeploy image pull from
  failing on the locally built image.
- **Stack environment variables:** `LANDING_PORT` (the host port, default `8080`) and `SITE_URL`
  (the public origin used in the Open Graph tags, default `https://duncederby.com`).
- A reverse proxy in front of the stack terminates TLS for the domain and forwards to the stack's
  host port. `/healthz` answers `ok` for health checks.

## What the server sends

- A Content-Security-Policy that allows same-origin resources only, plus `nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, a restrictive `Permissions-Policy` and
  `Cross-Origin-Opener-Policy`.
- HTML with `Cache-Control: no-cache` (always revalidated, so a deploy shows at once), hashed
  files under `/assets/` cached for a year, the favicon and social image for a day.
- gzip for text files, and `/healthz` for health checks.
