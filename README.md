# UMBB University Portal

## Introduction

**UMBB University Portal** is a dynamic full-stack web application built for **University M'Hamed Bougara of Boumerdès (UMBB)** as part of the **Cloud Computing** module (Master Applied Artificial Intelligence, Faculty of Sciences).

The portal publishes university news, announcements, events, and faculty/department information, and provides an authenticated admin dashboard to create, edit, and delete announcements with optional image uploads. In production, the same codebase runs as a single web service where Express serves both the REST API and the compiled React bundle, backed by PostgreSQL for persistent storage.

To compare **IaaS** and **PaaS** cloud models, the application is deployed and documented in two environments:

1. **Ubuntu Server VM + Docker (IaaS):** A VirtualBox Ubuntu Server VM running Docker Engine with two containers (`umbb-university-portal-app` and `umbb-university-portal-postgres`) on a private bridge network, persistent volumes (`pgdata`, `uploads`), and NAT + Host-Only networking.
2. **Render (PaaS):** A Docker-based web service connected to a managed PostgreSQL database defined in `render.yaml` (live at `https://umbb-university-portal-xvv1.onrender.com`).

The full project report is available in [`report/umbb-report.pdf`](report/umbb-report.pdf).

---

## Tech Stack

- **Frontend:** React 19, React Router 7, Vite 8
- **Backend:** Node.js 22, Express 5
- **Database:** PostgreSQL 16 (`pg`, `connect-pg-simple`)
- **Security:** `helmet`, `express-session`, `bcryptjs`, `express-rate-limit`, CSRF token validation, parameterized SQL queries

## Project Structure

```text
umbb-university-portal/
|-- client/               # React single-page application
|   `-- src/
|       |-- App.jsx       # Client routes
|       |-- context/      # AuthContext (session & CSRF state)
|       |-- components/   # Header, Footer, FlashNotification, ScrollToTop
|       `-- pages/        # Home, Departments, News, NewsDetail, Admin pages
|-- src/                  # Express API & server logic
|   |-- app.js            # Express app, middleware, /healthz, SPA fallback
|   |-- config.js         # Environment configuration
|   |-- db.js             # PostgreSQL pool, schema & seed initialization
|   |-- routes/
|   |   |-- public.js     # GET /api/home, /api/departments, /api/news, /api/news/:id
|   |   |-- auth.js       # POST /api/auth/login, /logout, GET /api/auth/me
|   |   `-- admin.js      # GET /api/admin/dashboard, CRUD /api/admin/announcements
|   |-- middleware/       # CSRF check and error handlers
|   `-- utils/            # Validation and multer image uploads
|-- db/
|   |-- schema.sql        # departments & announcements tables
|   `-- seed.sql          # Initial sample data (idempotent)
|-- public/               # Static images, video, and uploads directory
|-- report/
|   `-- umbb-report.pdf   # Cloud Computing project report
|-- tests/
|   `-- api.test.js       # Automated API tests
|-- Dockerfile            # Multi-stage Node 22 Alpine build
|-- docker-compose.yml    # App + PostgreSQL containers and volumes
|-- render.yaml           # Render Blueprint configuration
`-- server.js             # Application entrypoint
```

## Run with Docker (Ubuntu VM / Local)

Make sure Docker Engine and Docker Compose are installed, then create a `.env` file with the required variables and start the stack:

```bash
git clone https://github.com/Htdz1809/umbb-university-portal.git
cd umbb-university-portal
docker compose up -d --build
docker compose ps
```

Open `http://<VM-IP>:3001` (or `http://localhost:3001` locally) in your browser. The admin login page is at `/admin/login`.

| Resource | Role |
| --- | --- |
| `umbb-university-portal-app` | Express API + compiled React frontend on port `3001` |
| `umbb-university-portal-postgres` | PostgreSQL 16 (private `backend` network only, no published port) |
| `pgdata` volume | Persistent database storage across container restarts |
| `uploads` volume | Persistent uploaded announcement images |

Useful Docker commands:

- View logs: `docker compose logs -f`
- Stop containers while keeping data: `docker compose down`
- Stop containers and delete volumes: `docker compose down -v`

## Deployment on Render

The [`render.yaml`](render.yaml) Blueprint provisions a free PostgreSQL database (`umbb-university-portal-db`) and a Docker web service (`umbb-university-portal`) in the Frankfurt region with `/healthz` health checks and `TRUST_PROXY=1`.

> **Note:** On Render's free plan, the service spins down after inactivity (with a cold start on the next request) and the container filesystem is ephemeral, so uploaded images are lost on restart/redeploy while announcement records remain persisted in managed PostgreSQL.

## Environment Variables

| Variable | Description |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | PostgreSQL database name, user, and password (used by Docker Compose) |
| `DATABASE_URL` | PostgreSQL connection string (built by Docker Compose or set from Render) |
| `SESSION_SECRET` | Secret used to sign session cookies (required in production) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Administrator credentials (password hashed with bcrypt at startup) |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy such as Render's HTTPS proxy (`0` locally/VM) |
| `PORT` | HTTP server port (defaults to `3001`) |

## Tests & Checks

```bash
npm install
npm run check
npm test
```

## Security

- Admin passwords are verified with `bcryptjs` and are not stored in PostgreSQL.
- Admin and logout endpoints require an active session stored in PostgreSQL and an `X-CSRF-Token` header.
- Login attempts are rate-limited (`express-rate-limit`).
- All SQL queries use parameterized placeholders (`$1`, `$2`, ...).
- Image uploads accept only PNG, JPG, and WebP files up to 8 MB.
- Security headers are configured via `helmet`, and the Docker container runs as the non-root `node` user.
