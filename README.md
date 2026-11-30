# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Google OAuth setup

1. Create a Google OAuth client ID for a Web application in Google Cloud Console.
2. Add the frontend origin (for local development, `http://localhost:5173`) to its authorized JavaScript origins.
3. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID`.
4. Copy `server/.env.example` to `server/.env` and set `GOOGLE_CLIENT_ID` to the same client ID, plus the database settings and a strong `JWT_SECRET`.
5. Apply `server/database/migrations/20261130_add_google_oauth.sql` to an existing database. New databases can use the updated `server/database/sigma.sql`.
6. Start the frontend and Express server. Google sign-in exchanges the Google ID token at `POST /api/auth/google`, where the server verifies it before issuing the app's JWT.
