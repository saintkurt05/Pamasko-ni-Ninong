# Pamasko ni Ninong 🎁

A small web app for ninongs and ninangs who send their Christmas *pamasko* through GCash. Keep a list of your inaanak, send each one a private gift link, and track who has already received their gift.

## How it works

1. You add an inaanak on the admin page with a name, an amount and an optional note.
2. The app makes a private gift link, which you send to the family.
3. They open the link, unwrap the box and enter their GCash details.
4. The amount and your note stay hidden until the release date you set.
5. You send the money yourself in GCash, then mark the gift as sent.

**The app never moves money.** It only keeps the list and the details you need to send each gift.

## Features

- Animated gift page in Filipino, with music made in the browser
- Admin page with totals, status filters, custom messages and a release date in Philippine time
- Replace a gift link at any time; the old one stops working
- Delete the GCash details of sent gifts in one step

## Tech stack

- [Cloudflare Workers](https://developers.cloudflare.com/workers/) with static assets
- [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite) for storage
- Plain HTML, CSS and JavaScript, with no build step
- [GSAP](https://gsap.com) for animation
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) for local development and deployment

## Run it locally

You need a current version of [Node.js](https://nodejs.org).

```bash
npm install
cp .dev.vars.example .dev.vars
```

Open `.dev.vars` and fill in both values:

| Name | What it does | Rule |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Logs you in to the admin page | At least 12 characters |
| `DATA_KEY` | Encrypts gift links and GCash details | 32 random bytes in base64, from `openssl rand -base64 32` |

Then create the local database and start the app:

```bash
npm run db:local
npm run dev
```

Open <http://localhost:8787/admin> and log in.

## Deploy to Cloudflare

1. Log in and create the database:

   ```bash
   npx wrangler login
   npx wrangler d1 create pamasko-db
   ```

2. Copy the database ID it prints into `database_id` in `wrangler.jsonc`.

3. Create the tables, then deploy:

   ```bash
   npm run db:remote
   npm run deploy
   ```

4. Generate a data key and save a copy in your password manager:

   ```bash
   openssl rand -base64 32
   ```

5. Set both secrets. Each command asks you for the value:

   ```bash
   npx wrangler secret put DATA_KEY
   npx wrangler secret put ADMIN_PASSWORD
   ```

6. Open `/admin` on your new site, then set your name, messages and release date.

### Before you change a secret

- **`ADMIN_PASSWORD` must have at least 12 characters.** With a shorter one, the gift links stop working too, not only the admin page.
- **Never change `DATA_KEY` once you have real data.** Saved links and GCash details cannot be read without the original key.
- Changing `ADMIN_PASSWORD` is safe. It logs out every open admin session.

## Privacy and security

- Gift links and GCash details are encrypted in the database with AES-GCM.
- **Names, amounts and notes are not encrypted.** Anyone with access to your Cloudflare account can read them.
- Anyone who has a gift link can open it, so send each one privately.
- Login attempts are rate-limited, and pages ask search engines not to index them.
- Never commit `.dev.vars`, database exports or real gift links.

## Project structure

```text
migrations/     Database tables and starting settings
public/         Gift page, admin page, styles, scripts and fonts
src/worker.js   Routes, admin login and gift logic
src/crypto.js   Encryption and hashing
wrangler.jsonc  Cloudflare configuration
```

## License

The code in this project is available under the [MIT License](LICENSE). These bundled files are not covered by it and keep their own licenses:

- **GSAP** (`public/vendor/`): [GSAP standard license](https://gsap.com/standard-license)
- **Baloo 2 and Shrikhand fonts** (`public/fonts/`): SIL Open Font License, from Google Fonts ([Baloo 2](https://fonts.google.com/specimen/Baloo+2), [Shrikhand](https://fonts.google.com/specimen/Shrikhand))
