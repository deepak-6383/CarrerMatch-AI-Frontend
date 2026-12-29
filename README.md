# CareerMatch AI — Frontend

React + TypeScript single-page app for CareerMatch AI: the dashboard and analytics, resume upload and quality analysis, job description analysis, resume–job matching, the RAG career assistant, the LangGraph career agent, the job application tracker and interview preparation.

For the whole project (backend, Docker, architecture) see the [root README](../README.md).

## Stack

| Tool | Purpose |
|---|---|
| Vite 8 | Dev server and production build; proxies `/api` to the FastAPI backend |
| React 19 + TypeScript 7 | UI and type safety |
| React Router 8 | Pages and navigation |
| TanStack Query 5 | Server data: caching, refetching, polling while the AI analyzes documents |
| Tailwind CSS 4 | Styling |
| Vitest 5 + Testing Library | Tests |

API types in `src/api/schema.d.ts` are generated from the backend's OpenAPI schema, so the frontend always matches the real API.

## Run (Windows PowerShell)

The backend must be running on port 8000 (see `../backend`).

```powershell
npm install
npm run dev          # http://localhost:5173
```

## Checks

```powershell
npm run typecheck    # TypeScript only
npm test             # unit and user-flow tests
npm run lint         # oxlint
npm run build        # type check + production build into dist/
npm run gen:api      # regenerate API types (backend running on port 8000)
```

## Pages

| Route | Page |
|---|---|
| `/` | Dashboard: statistics from `GET /dashboard`, recent activity, follow-ups, service status |
| `/resumes`, `/resumes/:id` | Upload resumes; parsed data and the **resume quality analysis** card |
| `/jobs`, `/jobs/:id` | Add and review job descriptions |
| `/matches`, `/matches/:id` | Resume–job match scores with explanations |
| `/assistant` | Career assistant: questions answered from your documents, with sources |
| `/agent` | Career agent chat (rankings, improvement plans, progress summary; deletes need confirmation) |
| `/applications`, `/applications/:id` | Application tracker with status history |
| `/interviews`, `/interviews/:id` | Interview preparation: generated questions, answer evaluation, topics to prepare |

Pages that wait for the AI (document parsing, interview question generation) poll the API every few seconds until the work is finished.

## Run in Docker

`Dockerfile` builds the app and serves `dist/` with nginx (`nginx.conf`), which also forwards `/api` to the backend container. Use `docker compose up --build` from the project root.

## Structure

```
src/
  api/          client.ts (fetch + errors), endpoints.ts, queries.ts (React Query hooks), types.ts, schema.d.ts (generated)
  components/   Layout, shared UI pieces
  lib/          formatting, safe Markdown rendering, data normalization
  pages/        one file per page
  test/         test setup and helpers
```
