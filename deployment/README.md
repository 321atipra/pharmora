# Pharmora backend: development and deployment

How the backend switches between the local database and Neon, and every step
needed to put it in production.

All commands below run inside the `backend/` folder unless stated otherwise,
and file names (`.env`, `prisma/…`, `src/…`) are relative to `backend/`.

## The rule

| You are…                | Database                        | Env file           | How it is chosen        |
| ----------------------- | ------------------------------- | ------------------ | ----------------------- |
| Developing on your PC   | Local PostgreSQL (`localhost`)  | `.env`             | default                 |
| Deploying / production  | Neon (project `pharmora`)       | `.env.production`  | `NODE_ENV=production`   |

- The app picks the file in [src/app.module.ts](../backend/src/app.module.ts): `.env.production` when
  `NODE_ENV=production`, otherwise `.env`.
- Variables set by the hosting platform always win over either file.
- Both `.env` and `.env.production` are git-ignored. They hold passwords;
  **never commit them**. [.env.example](../backend/.env.example) is the committed template.

## Neon project

| Item          | Value                                   |
| ------------- | --------------------------------------- |
| Project       | `pharmora` (`mute-fire-24413452`)       |
| Organization  | `org-rough-dust-32708169`               |
| Branch        | `production`                            |
| Region        | AWS Asia Pacific (Sydney)               |
| Database      | `neondb`                                |
| Console       | https://console.neon.tech/app/projects/mute-fire-24413452 |

The `backend/.neon` file (git-ignored) links this folder to the project. On a new
machine, recreate it with the steps in "Setting up a new machine".

## Environment variables

| Variable                 | Development (`.env`)        | Production (`.env.production` / host)           |
| ------------------------ | --------------------------- | ----------------------------------------------- |
| `DATABASE_URL`           | local PostgreSQL URL        | Neon **pooled** URL (host contains `-pooler`)   |
| `DATABASE_URL_UNPOOLED`  | same as `DATABASE_URL`      | Neon **direct** URL (used by Prisma migrations) |
| `JWT_SECRET`             | anything                    | long random string, different from dev          |
| `JWT_EXPIRES_IN_SECONDS` | `28800`                     | `28800`                                         |
| `PORT`                   | `3000`                      | usually set by the host                         |
| `CORS_ORIGIN`            | `http://localhost:4200`     | the deployed frontend URL                       |
| `SEED_ADMIN_PASSWORD`    | anything                    | strong password for `admin@pharmora.in`         |
| `NODE_ENV`               | not set                     | `production`                                    |

`NEON_BRANCH`, `NEON_BRANCH_ID` and `NEON_FUNCTION_HOST_SUFFIX` are written by
the Neon CLI and are not used by the app.

Generate a JWT secret:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## npm scripts

| Script                    | Database | What it does                                          |
| ------------------------- | -------- | ----------------------------------------------------- |
| `npm run start:dev`       | local    | run the API with reload                               |
| `npm run db:migrate`      | local    | create a migration from `schema.prisma` and apply it  |
| `npm run db:seed`         | local    | load the admin user and master data                   |
| `npm run db:studio`       | local    | browse data                                           |
| `npm run db:deploy:prod`  | Neon     | apply committed migrations to Neon                    |
| `npm run db:seed:prod`    | Neon     | seed Neon                                             |
| `npm run db:studio:prod`  | Neon     | browse Neon data (careful: this is live data)         |

Rule: **create migrations only locally** (`db:migrate`). Neon only ever
receives them through `db:deploy:prod` (or the host's start command).

## Setting up a new machine

1. `cd backend && npm install`
2. Copy `.env.example` to `.env` and fill in your local PostgreSQL password.
3. `npm run db:migrate` then `npm run db:seed`
4. For production access, install the Neon CLI and link the project:
   ```
   npm i -g neon@latest
   neon login
   neon link --org-id org-rough-dust-32708169 --project-id mute-fire-24413452
   ```
5. Copy `.env.example` to `.env.production`, set the production values from the
   table above, then pull the Neon connection strings into it:
   ```
   neon env pull --file .env.production --env DATABASE_URL,DATABASE_URL_UNPOOLED
   ```
   Always pass `--file .env.production`; without it the CLI writes the Neon
   URLs into `.env` and your local development would start using Neon.

## One-time: first deploy of the database

The repo has no `prisma/migrations` folder yet. Do this once:

1. Make sure the local database works (`npm run start:dev` starts without a
   database error).
2. Create the first migration locally:
   ```
   npm run db:migrate -- --name init
   ```
   If Prisma reports drift (tables were created earlier with `prisma db push`)
   it offers to reset the local database. Accept only if the local data can be
   thrown away.
3. Commit `prisma/migrations/`.
4. Create the tables on Neon and seed it:
   ```
   npm run db:deploy:prod
   npm run db:seed:prod
   ```
5. Check with `npm run db:studio:prod`.

## Changing the schema later

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name <short-description>` (local).
3. Test locally, commit the schema and the new migration folder.
4. Deploy: `npm run db:deploy:prod`, or let the host run it on start (below).

To try a risky migration first, make a Neon branch (a copy of production that
expires after 7 days, see [neon.ts](../backend/neon.ts)):
```
neon checkout test-migration --create --no-env-pull
neon env pull --file .env.production --env DATABASE_URL,DATABASE_URL_UNPOOLED
npm run db:deploy:prod
```
Then switch back with `neon checkout production --no-env-pull` and pull the
URLs again. Always pass `--no-env-pull` to `neon checkout`: without it the CLI
writes the Neon URLs into `.env`.

## Deploying the backend

Any Node host works (Render, Railway, Fly.io, a VPS). Settings:

| Setting        | Value                                                        |
| -------------- | ------------------------------------------------------------ |
| Root directory | `backend`                                                    |
| Node version   | 20 or newer (`--env-file` needs 20.6+)                       |
| Build command  | `npm ci && npx prisma generate && npm run build`             |
| Start command  | `npx prisma migrate deploy && node dist/main`                |
| Env variables  | everything in the production column above                    |

On the host, set the variables in its dashboard; `.env.production` is not
uploaded (it is git-ignored). The start command applies pending migrations
before the API starts.

Pick a host region near Sydney or Singapore so the API is close to the
database.

After deploying, check `https://<your-api>/api` responds and that login works.

## Frontend

The frontend does not call the backend yet. When it does, add an `apiUrl` to
`frontend/src/environments/environment.ts` (`http://localhost:3000/api`) and
`environment.prod.ts` (`https://<your-api>/api`), and set the backend's
`CORS_ORIGIN` to the deployed frontend URL.

## Deploy checklist

- [ ] `prisma/migrations/` committed and applied locally without errors
- [ ] `npm run build` passes
- [ ] Production `JWT_SECRET` and `SEED_ADMIN_PASSWORD` are new strong values
- [ ] Host has `NODE_ENV=production`, `DATABASE_URL` (pooled),
      `DATABASE_URL_UNPOOLED` (direct), `CORS_ORIGIN`
- [ ] `npm run db:deploy:prod` (or host start command) applied migrations
- [ ] Neon seeded once (`npm run db:seed:prod`)
- [ ] Login works on the deployed API

## Troubleshooting

| Problem                                              | Fix                                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------- |
| `P1000 Authentication failed` on `localhost`         | wrong password in `.env` `DATABASE_URL`, or PostgreSQL not running  |
| `Environment variable not found: DATABASE_URL_UNPOOLED` | add it to `.env` (same value as `DATABASE_URL`)                  |
| Migration hangs or fails on Neon                     | `DATABASE_URL_UNPOOLED` must be the URL **without** `-pooler`       |
| First request after a while is slow                  | Neon free tier suspends the database after ~5 min idle; normal      |
| Local dev suddenly uses Neon                         | `neon env pull` without `--file .env.production`, or `neon checkout` without `--no-env-pull`, wrote into `.env`; put the local URLs back |
