# Among Us private multiplayer

The existing AI match remains entirely local. The **Play with Friends** flow uses a separate Cloudflare Worker and one SQLite-backed Durable Object per private room. Room codes are invite-only; there is no public room list or chat.

## Local test

From the repository root, start the website and Worker in separate terminals:

```sh
npm run dev -- --port 3001
npm run worker:dev
```

Open the Among Us page in two browser sessions. Create a room in one, join with its six-letter code in the other, then have the host start the match. The local Worker is configured for ports 3000 and 3001.

With the Worker running, execute the server integration test:

```sh
npm run test:among-us
```

It checks room creation and joining, host-only start, private role delivery, server-authoritative movement, and meeting/vote resolution.

## Deploy

1. Sign in to Cloudflare and select a Workers Free account:

   ```sh
   npx wrangler login
   ```

2. Edit `workers/among-us/wrangler.jsonc` and set `ALLOWED_ORIGINS` to the exact origins that serve the game (for example, `https://evanlcode.github.io` and any custom domain). Origins contain scheme and hostname, not a path.
3. Deploy the Worker and its Durable Object SQLite migrations:

   ```sh
   npm run worker:deploy
   ```

4. Copy the resulting `workers.dev` URL into `public/among-us/multiplayer-config.js` as the value for `window.AMONG_US_API_URL`, then publish the site. Keep this value as a public endpoint; do not put account credentials or secrets in the frontend.
5. Test from two separate devices or networks using the deployed HTTPS website. Local Worker URLs are only reachable from the machine running Wrangler.

The Worker rate-limits room creation, joining, and socket connections. It assigns roles and tasks server-side, sends each player's role/tasks only to that player's authenticated socket, interpolates shared movement in the browser, and expires idle rooms. Cloudflare account limits and current Workers Free plan terms still apply.
