# Gym Management: Back-end

Express REST API, JWT login, PostgreSQL with Prisma. Start this **before** the front-end.

You need Node.js 22 or newer, and either Docker or your own PostgreSQL.

```bash
docker compose up -d      # start PostgreSQL (skip if you have your own)
cp .env.example .env      # Windows: copy .env.example .env
                          # then set JWT_SECRET and your admin password in .env
npm install
npm run db:migrate        # create the tables
npm run db:seed           # admin + sample data
npm run dev               # http://localhost:4000/api
```

- Admin login: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (default `admin@forge.test` / `ChangeMe123!`).
- Sample member: `anan@example.test` / `Member123!`.
- Real gym with no sample data: on an empty database, `npm run db:seed -- --admin-only`.
- Tests: `npm test` (needs the seeded database). Postman: import the file in `postman/`.
- `CLIENT_ORIGIN` in `.env` must match the address of the front-end.

## API

| Method | URL (after `/api`) | Who |
|---|---|---|
| GET | `/health` | anyone |
| POST | `/auth/register`, `/auth/login` | anyone |
| GET | `/auth/me` | logged in |
| GET | `/public/plans`, `/public/classes/today`, `/public/trainers` | anyone |
| GET | `/admin/dashboard` | admin |

Before going live, change every sample password and use HTTPS.
