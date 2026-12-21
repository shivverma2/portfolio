# Shiv Kumar Portfolio — Netlify

This project is independent of XAMPP and PHP. Netlify publishes the two static pages from `public/` and runs the Gmail contact endpoint as a serverless function.

## Pages

- `public/index.html` — primary portfolio
- `public/3d.html` — 3D portfolio

## Deploy to Netlify

1. Push this project folder to a Git provider and import that repository into Netlify. Keep the project root as the base directory; `netlify.toml` configures the publish and functions folders.
2. In the Netlify site settings, add these environment variables and make sure they are available to Functions:
   - `GMAIL_USER` — the Gmail address used to send messages
   - `GMAIL_APP_PASSWORD` — a Gmail App Password, not the normal account password
   - `CONTACT_RECIPIENT` — the inbox that should receive contact messages
3. Turn on Google 2-Step Verification and create an App Password. Add it only in Netlify's environment-variable settings; never put it in this repository.
4. Trigger a new deploy after setting or changing environment variables.

The contact forms on both pages post to the same Netlify Function. Gmail delivery cannot work until the environment variables are set. Gmail sending limits and Netlify plan limits apply.

## Local preview

Install Node.js 22 or newer, run `npm install`, copy `.env.example` to `.env`, and set the Gmail variables locally. Then run `npx netlify dev` to preview both pages and the function together. `.env` is ignored by Git.

The 3D page uses browser CDNs for Tailwind CSS and Three.js; those visual resources require an internet connection.

## Contact message database

Every contact-form submission is saved to Netlify Database (managed Postgres) in the `contact_messages` table before any email is sent, so messages are kept even when Gmail is not configured or delivery fails. The `email_status` column records the outcome: `sent`, `failed`, `not_configured`, or `pending`.

- Schema: `db/schema.ts` (Drizzle ORM)
- Migrations: `netlify/database/migrations/` — Netlify applies them automatically on deploy
- After changing the schema, run `npx drizzle-kit generate --name <change_name>`
- Read saved messages with `npx netlify db connect --query "SELECT * FROM contact_messages ORDER BY created_at DESC"`
