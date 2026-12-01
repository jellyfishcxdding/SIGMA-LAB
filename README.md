# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Authentication setup

1. Apply `server/database/migrations/20261130_add_google_oauth.sql` if the database does not already have Google OAuth columns.
2. Apply `server/database/migrations/20261201_auth_security.sql`.
3. Configure the SMTP values in `server/.env` using `server/.env.example`. The SMTP sender is used for email verification and password reset links.
4. Configure `CLIENT_URL` to the frontend origin and use HTTPS in production.

Password registration requires email verification. Authenticated sessions are held in an HTTP-only, SameSite=Lax cookie; login and Google login requests must include credentials. Failed login attempts are limited to five per IP per 15 minutes; email-send actions are limited to three per IP per 15 minutes, and token verification/reset attempts to ten per IP per 15 minutes.

Verification links expire after 24 hours; password reset links expire after 30 minutes. Tokens are stored as hashes and consumed once. Password reset invalidates existing sessions. The in-memory rate-limit store is suitable for a single server instance; use a shared store such as Redis when running multiple instances.
