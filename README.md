# UMBB University Portal

## Introduction

This is a web portal we built for **University M'Hamed Bougara of Boumerdès (UMBB)** for our **Cloud Computing** project (Master Applied Artificial Intelligence). It lets visitors browse university news, announcements, events, and faculties, and gives admins a dashboard to add, edit, and delete posts with images.

In production, Express serves both the REST API and the built React app from one container, backed by PostgreSQL. We deployed the exact same codebase in two places to compare managing our own server against a PaaS:

- **Ubuntu VM + Docker:** Two containers (`umbb-university-portal-app` and `umbb-university-portal-postgres`) running in VirtualBox with persistent volumes (`pgdata` and `uploads`).
- **Render:** A Docker web service with a managed PostgreSQL database configured in [`render.yaml`](render.yaml), live at https://umbb-university-portal-xvv1.onrender.com.

You can read the full write-up and comparison in [`report/umbb-report.pdf`](report/umbb-report.pdf).

## Stack

- **Frontend:** React 19, React Router, Vite
- **Backend:** Node.js 22, Express 5
- **Database:** PostgreSQL 16
- **Security:** `helmet`, `express-session` (stored in PostgreSQL), `bcryptjs`, login rate limiting, CSRF tokens, and parameterized SQL queries

## Project layout

```text
umbb-university-portal/
|-- client/       React app (pages, header/footer, auth context)
|-- src/          Express server, config, DB init, routes, middleware
|-- db/           SQL schema and sample seed data
|-- public/       Static assets and uploads folder
|-- report/       Project report (umbb-report.pdf)
|-- tests/        API tests
|-- Dockerfile
|-- docker-compose.yml
`-- render.yaml
```

## Run with Docker

Add a `.env` file with the variables below, then start the containers:

```bash
git clone https://github.com/Htdz1809/umbb-university-portal.git
cd umbb-university-portal
docker compose up -d --build
```

The portal will be available at `http://<VM-IP>:3001` (or `http://localhost:3001` locally), with the admin login at `/admin/login`. PostgreSQL stays on the internal Docker `backend` network and is not exposed outside.

- Logs: `docker compose logs -f`
- Stop and keep data: `docker compose down`
- Stop and wipe volumes: `docker compose down -v`

## Render deployment

[`render.yaml`](render.yaml) sets up the PostgreSQL database (`umbb-university-portal-db`) and Docker web service (`umbb-university-portal`) in Frankfurt with `/healthz` health checks and `TRUST_PROXY=1`.

On Render's free plan, the service sleeps after inactivity (so the first request takes a bit to wake up) and uploaded images are lost when the container restarts, though all posts stay saved in PostgreSQL.

## Environment variables

| Variable | What it's for |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database name and credentials for Docker Compose |
| `DATABASE_URL` | PostgreSQL connection string (auto-built in Compose, set on Render) |
| `SESSION_SECRET` | Secret for signing login cookies (required in production) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Admin login credentials |
| `TRUST_PROXY` | `1` behind Render's proxy, `0` on the local VM |
| `PORT` | Server port (defaults to `3001`) |

## Tests

```bash
npm install
npm run check
npm test
```
