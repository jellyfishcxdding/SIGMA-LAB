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

Set `SITE_ADDRESS` to the public hostname, for example `https://sigma.example.com`; set `CLIENT_URL` to that exact HTTPS origin and `NODE_ENV=production`. Set `HTTP_PORT=80` and `HTTPS_PORT=443`, point the hostname's DNS to the Docker host, and allow inbound TCP ports 80/443 and UDP port 443. Caddy obtains and renews TLS certificates automatically. Use strong, unique values for both MySQL passwords and `JWT_SECRET`; do not commit `docker.env`.

The Google OAuth client ID is a frontend build-time value and is also passed to the API. Configure the OAuth client to allow the deployed web origin. Configure a real SMTP server to enable email verification and password recovery.

## Database initialization

On its first start with an empty `db_data` volume, MySQL imports `server/database/sigma.sql`. This schema includes the current auth, project, portfolio, and request tables. Initialization scripts do not run again for an existing volume; back up existing data and apply any required migrations explicitly before deploying updates. Do not remove `db_data` to apply schema changes.
