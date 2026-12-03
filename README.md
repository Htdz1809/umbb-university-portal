# UMBB University Portal

A small university website to read news, announcements and faculties, with an admin area to add, edit and delete announcements.

Built with **React** (frontend), **Express / Node.js** (backend) and **PostgreSQL** (database). It runs in two places:

1. **Ubuntu VM + Docker:** two containers, `umbb-university-portal-app` and `umbb-university-portal-postgres`, started with Docker Compose under the project name `umbb-university-portal`.
2. **Render (PaaS):** a web service and a managed PostgreSQL database, described in `render.yaml`.

## Project structure

```
umbb-university-portal/
|-- client/               React frontend
|   `-- src/
|       |-- App.jsx       list of pages
|       |-- context/      login state (AuthContext)
|       |-- components/   Header, Footer, messages
|       `-- pages/        Home, Departments, News, admin pages
|-- src/                  Express backend
|   |-- app.js            creates the Express app
|   |-- config.js         reads the environment variables
|   |-- db.js             connects to PostgreSQL and creates the tables
|   |-- routes/
|   |   |-- public.js     /api/home, /api/departments, /api/news
|   |   |-- auth.js       /api/auth/login, /api/auth/logout, /api/auth/me
|   |   `-- admin.js      /api/admin/... (create, edit, delete)
|   |-- middleware/       CSRF check, error handler
|   `-- utils/            form validation, image upload
|-- db/
|   |-- schema.sql        tables
|   `-- seed.sql          sample data
|-- public/               images, video, uploaded files
|-- tests/                automated tests
|-- Dockerfile            builds the app image
|-- docker-compose.yml    app + postgres containers
`-- render.yaml           Render deployment
```

## Run with Docker (Ubuntu VM)

```bash
git clone https://github.com/Htdz1809/univ_portal_v2.git
cd univ_portal_v2
cp .env.example .env
nano .env
docker compose up -d --build
docker compose ps
```

Open `http://<VM-IP>:3001` from the host. The admin login is at `/admin/login`.

| Item | Role |
| --- | --- |
| `umbb-university-portal-app` | Express API and React site, port 3001 published |
| `umbb-university-portal-postgres` | PostgreSQL 16, no published port (only the app can reach it) |
| `pgdata` volume | database files, kept when the container is removed |
| `uploads` volume | uploaded images |

The app waits until PostgreSQL is ready, then creates the tables and the sample data.

Logs: `docker compose logs -f`

`docker compose down` keeps the data. `docker compose down -v` deletes the volumes and all data.

## Environment variables

| Variable | Meaning |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | database name, user and password |
| `SESSION_SECRET` | secret used to sign the login cookie |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | admin account |
| `DATABASE_URL` | set automatically by Docker Compose and by Render |
| `TRUST_PROXY` | `1` on Render (the app is behind a proxy) |

## Tests

```bash
npm install
npm test
```

## Security

- Passwords are checked with bcrypt; the admin password is never stored in the database.
- Admin pages need a login session; changes also need a CSRF token sent in the `X-CSRF-Token` header.
- 5 failed logins per IP are allowed every 15 minutes.
- All SQL queries use parameters (`$1`, `$2`...) to prevent SQL injection.
- Only PNG, JPG and WebP images up to 8 MB can be uploaded.
- The database port is not published in Docker.

## Known limitation

On Render's free plan, uploaded images are lost when the service restarts or redeploys. The announcements themselves are kept in the database.
