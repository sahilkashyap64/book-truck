# Booktruck

A website that shows where the book truck is this week, with a private page for its owner to update it.

- `/` is the public site: seven books, one for each day, a poster to share for each stop, and a form to invite the truck.
- `/update#<OWNER_KEY>` is the owner's private link. It publishes stops, makes the story poster and lists invitations. Anyone with this link can change the site, so treat it like a password.

## Run it locally

```bash
npm install
```
```bash
cp .dev.vars.example .dev.vars
```
```bash
npm run dev
```

The first time, with the server running, create the tables and add the sample stops:

```bash
npm run db:local
```
```bash
npm run db:sample
```

`npm test` runs the tests and `npm run types` checks types.

## Live site

The site is at https://booktruck.sahilkashyap64.workers.dev. The owner's key is in `.env.production.local`, which is never committed.

To publish changes:

```bash
npx cf deploy --secrets-file .env.production.local
```

If you add a file to `migrations/`, find the database ID with `npx cf d1 list`, then run `npx cf d1 migrations apply <DATABASE_ID>`.

To replace a leaked key, change `OWNER_KEY` in that file (at least 20 characters) and publish again. The old private link then stops working.

`seed/starter.sql` adds three example stops and saved places for a new owner. Visitors stop seeing the examples once a real stop or day off is published. `seed/sample.sql` is only for local use; do not load it on the live site.

## How it works

Stops, saved spots and invitations are stored in Cloudflare D1. `src/week.ts` holds the schedule rules used by the server and both pages; all times are Delhi time. `site/looks.ts` holds the seven book designs and `site/poster.ts` draws the posters. `demos/` keeps the three early design demos and is not published.
