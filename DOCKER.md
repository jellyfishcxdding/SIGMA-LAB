# Docker deployment

The Compose stack contains the React frontend, Express API, MySQL, and Caddy. Caddy routes `/api` to Express and all other paths to Nginx; Nginx serves the Vite build with an SPA fallback. MySQL is not published to the host.

## Run locally

1. Copy `docker.env.example` to `docker.env`.
2. Replace the example database passwords and `JWT_SECRET`. Configure Google OAuth and SMTP if those features are needed.
3. Start the stack:

   ```powershell
   docker compose --env-file docker.env up --build -d
   ```

4. Open `http://localhost:8080`. Check service status and logs with:

   ```powershell
   docker compose --env-file docker.env ps
   docker compose --env-file docker.env logs -f
   ```

To stop the stack without deleting persistent data, run `docker compose --env-file docker.env down`. Database contents live in the `db_data` volume.

## Deploy with HTTPS

Copy `docker.env.production.example` to `docker.env`, then replace every placeholder. The regular `.env.example` and `server/.env.example` are for local development and intentionally use `localhost`.

Set `SITE_ADDRESS` and `CLIENT_URL` to the same public HTTPS origin, such as `https://sigma.example.com`; set `NODE_ENV=production`. `VITE_API_URL` is the frontend build-time API origin and must not include `/api`, because the frontend adds that path to its requests. For the same-origin Caddy setup, set it to the same public origin as `SITE_ADDRESS`. Set `HTTP_PORT=80` and `HTTPS_PORT=443`, point the hostname's DNS to the Docker host, and allow inbound TCP ports 80/443 and UDP port 443. Caddy obtains and renews TLS certificates automatically.

Generate a unique JWT secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Use unique MySQL passwords and real SMTP credentials. The API refuses to start in production if required database, HTTPS origin, JWT, or SMTP settings are missing or invalid. `GOOGLE_CLIENT_ID` is optional; when enabled, use the same client ID for frontend and API and allow the deployed origin in Google OAuth settings. Never commit `docker.env`.

The Google OAuth client ID is a frontend build-time value and is also passed to the API. Configure the OAuth client to allow the deployed web origin. Configure a real SMTP server to enable email verification and password recovery.

## Database initialization

On its first start with an empty `db_data` volume, MySQL imports `server/database/sigma.sql`, including the current auth, project, portfolio, request tables, and migration history. At API startup, the migration runner applies any unapplied SQL files in `server/database/migrations` in filename order and records them in `schema_migrations`. Migrations use a MySQL advisory lock and can safely resume the current migration files if a prior run stopped partway through.

Existing volumes are preserved and are not reinitialized from `sigma.sql`; the API applies pending migrations to their existing schema. Back up production data before deploying schema changes. Do not remove `db_data` to apply migrations.
