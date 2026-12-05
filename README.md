# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Project and portfolio APIs

- `GET /api/projects` returns `{ "projects": [...] }` with each record's `id`, `title`, `description`, `image`, `status`, and `created_at`.
- `GET /api/portfolios` returns `{ "portfolios": [...] }` with each record's `id`, `name`, `creator`, `image`, `url`, `description`, and `created_at`.

## Admin API

All `/api/admin` endpoints require a valid session cookie for a user whose role is `admin`.

- `GET /api/admin/projects` and `GET /api/admin/portfolios` list records.
- `POST`, `PUT /:id`, and `DELETE /:id` on `/api/admin/projects` manage projects. Project status must be `open`, `in_progress`, or `done`.
- `POST`, `PUT /:id`, and `DELETE /:id` on `/api/admin/portfolios` manage portfolio records.
- `GET /api/admin/project-requests` lists requests. `PATCH /api/admin/project-requests/:id/status` updates status to `pending`, `approved`, or `rejected`.

## Project request API

`POST /api/project-requests` accepts a JSON body with `projectName`, `description`, `name`, and `email`. It creates a pending request and returns `201` with a `requestId`; invalid input returns `400`.
