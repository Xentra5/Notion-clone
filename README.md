# Notion Workspace

A collaborative workspace application built with Next.js 16, React 19, MongoDB, and an optional FastAPI retrieval service. The repository contains a block editor, page and calendar views, AI tools, sharing, billing integrations, and a marketing site. Features that call external services require the corresponding credentials and service configuration.

## Project status

This table describes the implementation in this repository. It is not a production readiness certification.

| Area | Current implementation | Deployment considerations |
| --- | --- | --- |
| Editor and pages | Block editor, page hierarchy, templates, library, trash, revisions, and import/export | Large-document performance and recovery behavior should be checked with production-like data. |
| AI and search | Next.js AI routes, an agent interface, and an optional FastAPI/Chroma RAG service | Gemini and other provider credentials are required for the related features. The RAG service can be unavailable independently of the web app. |
| Local storage | IndexedDB storage and browser multi-tab messaging | Treat offline conflict resolution and retry behavior as areas to verify before relying on offline editing. |
| Collaboration | Server-sent events for presence and live updates | The in-memory collaboration hub is single-instance. Multi-instance deployments need a shared adapter. |
| Cache and rate limits | In-memory fallback with optional Upstash Redis integration | In-memory state is per process. Configure Redis for shared behavior across instances. |
| Billing and email | Stripe, Razorpay, and SMTP integrations | Configure provider keys, webhook secrets, and callback URLs before enabling these flows. |
| CI | GitHub Actions runs lint, type checking, and a production build | The test suite is now included in CI. Deployment is a placeholder and does not publish an artifact. |

## Requirements

- Node.js 22 and npm
- MongoDB
- Python and the packages in `rag_service/requirements.txt` when running the RAG service locally

## Local setup

1. Install JavaScript dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set at least `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `MONGODB_URI`.
3. Install the Python service dependencies in a virtual environment from `rag_service/requirements.txt` if you want the RAG service. The `npm run dev` script starts both Next.js and the Python service; without Python dependencies, Next.js still starts but the RAG process will fail.
4. Start the app with `npm run dev`.

The web app runs on port 3000 and the local RAG service uses port 8000. Keep real credentials out of source control. `.env.example` contains placeholders only.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js app and local RAG service |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Check TypeScript types |
| `npm test` | Run the Node test suite |
| `npm run build` | Create a production build |
| `npm start` | Serve a production build |

## Main directories

- `app/`: App Router pages and API route handlers
- `components/`: UI, dashboard, editor, and marketing components
- `lib/`: database, auth, caching, and service integrations
- `store/`: client workspace state
- `rag_service/`: FastAPI retrieval and indexing service
- `tests/`: Node test suite

## Configuration notes

See `.env.example` for the available settings. Redis, Gemini, OAuth providers, Stripe, Razorpay, SMTP, and Unsplash are optional integrations; configure only the services you use. In-memory cache and rate-limit fallbacks are process-local, so they do not coordinate across multiple server instances.

## CI

GitHub Actions runs lint, TypeScript checks, tests, and a production build for pull requests and pushes to `main` and `staging`. The workflow's deployment step is currently a placeholder; it does not deploy the application.
