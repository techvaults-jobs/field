# Shanana 2027: Field reporting & monitoring

Election-day tools for **Ayedun Taiwo "Shanana" (APC)**, House of Representatives candidate for Oshodi–Isolo Federal Constituency I, Lagos. Election day: **16 January 2027**. This sits next to the campaign website at [honshanana.com](https://honshanana.com).

The same day holds three elections, and every polling unit in the constituency reports all three: **House of Representatives** (Oshodi–Isolo Federal Constituency I), **Senate** (Lagos West) and **Presidential**. Each has its own live count, final result and result sheet; figures cover the constituency's polling units only.

APC candidates on the day (built in as defaults; admins can edit them under **Setup → Elections**):

| Election | APC candidate |
|---|---|
| Presidential | Bola Ahmed Tinubu, running mate Kashim Shettima |
| Senate, Lagos West | Abimbola Salu-Hundeyin (replacement primary, 10 Dec 2026, after the death of Sen. Idiat Adebule) |
| House of Representatives | Hon. Taiwo Ayedun “Shanana” (INEC: Aiyedun Taiwo) |

Governorship and State Assembly elections are on a separate day (6 February 2027) and are not part of this app.

One deployment serves two private subdomains:

| Subdomain | Who | What |
|---|---|---|
| `field.honshanana.com` | Polling unit agents / field marshals (phones) | Send the unit's figures, live counts, I-Report pictures and the final result |
| `monitoring.honshanana.com` | Campaign back office | Live totals, per-ward and per-unit figures, flags, pictures, agents, recruits, CSV export |

Neither is meant to be found: `robots.txt` disallows everything, every response sends `X-Robots-Tag: noindex, nofollow`, and every page has a `noindex` meta tag. Both need a sign-in, except the public **"Become an agent"** page (`field.…/join`).

## What an agent reports (per polling unit)

1. **Registered voters**: from the INEC register pasted at the unit. Entered once; it is the same for all three elections, and locks once any final count is sent.
2. **Election switch**: *Reps · Senate · President* at the top of the app, each showing where that count stands (not started / counting / sheet needed / done). Everything below follows the chosen election, and the phone remembers the choice.
3. **Live count, for vs against** (per election): *for the APC candidate* and *against (all other parties)*. Sent every 5–10 minutes as the running total. **The latest value is the current figure**, and every earlier value is kept with its timestamp. Accredited voters for that election fills in from the count.
4. **Final result** (per election): ticked and confirmed by the agent; it locks that election only. The guided next step then asks for that election's result sheet and moves the agent on to the next election.
5. **I-Report**: a picture (situation / incident / result sheet) with a comment. A result sheet is tagged with its election. Pictures are shrunk on the phone (~1600px JPEG) before sending, to cope with weak networks.

A few things for election day itself:

- **Offline-safe.** If there's no network, a report or picture is saved on the phone (figures in local storage, pictures in IndexedDB) and sends itself when the network returns. Each one carries an ID, so a resend never counts twice. An older reading that arrives late goes into the history but doesn't overwrite a newer figure.
- **Checks that warn, not block.** The app flags figures that don't add up: more accredited than registered, more votes cast than accredited, or for + against + rejected above votes cast. The agent can still send (they may be reporting real over-voting), and the back office sees a flag.
- **Units without an agent.** The dashboard shows them. The `/join` page lists units that still need an agent; the back office approves a volunteer, which creates their agent account and a PIN.

## Back office

- **Overview**: *Today's elections*, one card per election (APC vs others, share, lead, units reporting and final) that also switches the page between elections. For the chosen election: for/against totals and share, coverage, turnout, a ward table and activity. *Needs attention* lists flags from every election, and units quiet for 30+ min. The latest updates and pictures cover all elections, each tagged. Refreshes every 15 s.
- **Polling units**: election tabs; filter by ward and status (no agent / awaiting / reporting / quiet / final / flagged) for that election, search by unit, agent or phone. An **R · S · P** marker per unit shows all three counts at a glance.
- **Unit page**: a card per election, then the chosen election's figures and running-count chart; the full history of every election (who sent what, when), pictures, agents (call / WhatsApp), and a **back-office entry** for figures phoned in, for any election. Corrections are added to the history; nothing is overwritten.
- **Elections**: the APC candidate shown for each election (blank shows "APC"), and whether it is open for reporting. Closing one hides it from agents and dashboards and keeps its figures.
- **Agents**: add an agent (6-digit PIN shown once, with a **Send on WhatsApp** button), move them to another unit, reset the PIN, disable.
- **Import agents**: upload a CSV, or paste from Excel / Google Sheets: *Name, Phone, Polling unit* (`RA01/011`), or separate *Ward* and *Unit* columns. Every row is checked before anything is saved (phone format, unit exists, duplicates in the file, already registered). Then import, and download the PINs with ready-made WhatsApp links. Existing agents are left alone unless you tick *update*, which moves them and issues a new PIN. Up to 1,000 rows per file.
- **Recruits**: volunteers from `/join`. *Make agent* creates the account and PIN.
- **Team**: Admins (manage everything) and Viewers (read-only). An admin can **reset a teammate's password**: a temporary one is shown once, and the teammate is signed out.
- **My account**: change your own password. This signs you out on every other device.
- **Export**: current figures per unit (one block of columns per election), or the full report history with its election, as CSV.

## Look and feel

The look follows honshanana.com: deep APC green and gold, Outfit and Caveat fonts, the candidate's photos, and the APC flag (drawn from the party logo on the site). The UI uses the usual Techvaults building blocks (`src/components/ui`: button, input, card, badge, alert, password input; HSL theme tokens in `globals.css`; Sonner toasts; sidebar plus phone tab-bar shell).

- `field.…/` signed out: the public **front page** (hero, countdown to election day, live coverage, what agents report, the day's timeline, gallery, volunteer call with per-ward needs). Signed in: the agent's reporting console, at the same address.
- Sign-in and join pages share one split layout: photo and flag on one side, form on the other.

Images are in `public/images`. Campaign photos come from honshanana.com, resized to WebP with metadata stripped. Two election-day photos are from Wikimedia Commons under CC BY-SA 4.0 and carry a visible credit where shown:

- `polling-unit-2023.webp` (join page): "Area shot of polling units", 2023 general election, by Ibukun Emiola. https://commons.wikimedia.org/wiki/File:Area_shot_of_polling_units.jpg
- `inec-register-check.webp` (front page): "Voters checking their names in INEC official list at Pantami, Gombe" by Iyusuf615. https://commons.wikimedia.org/wiki/File:Voters_Checking_their_names_in_INEC_official_list_at_Pantami,_Gombe.jpg

Both are resized versions, shared under the same licence (https://creativecommons.org/licenses/by-sa/4.0/).

## Data

Each unit's register is on the unit; each election's current figures are in `UnitResult` (one row per unit and election); every submission is in `Report`, tagged with its election. Before three elections were supported, the unit row held one set of House figures: the seed moves any such figures into `UnitResult` once and clears them. Those legacy columns are kept in the schema only so that `db push` never refuses a deploy; drop them after election day.

Wards and polling units are seeded from the 2023 result sheets already published on the campaign site (*Election Collation* page): 5 wards (RA01, RA02, RA06, RA07, RA08), 361 units, with the 2023 register for reference. Seeding is idempotent: it only adds missing units and never touches figures. To add units, extend `prisma/data/polling-units.json` and redeploy.

## Security

- Agents sign in with phone + 6-digit PIN (bcrypt). After 5 wrong PINs the account locks for 15 min, and there's a per-IP rate limit.
- A back-office session issued before the account's last password change or reset is refused everywhere, including exports and photos.
- Back office uses email + password (bcrypt), rate limited.
- Sessions are signed HttpOnly cookies (`SESSION_SECRET`), separate for agents and back office. Disabling an agent takes effect immediately.
- Pictures live outside the web root. Only back-office users (or the agent who sent them) can view them. Uploads are checked by file signature, not just their declared type.
- CSV export defuses spreadsheet formulas.

## Running locally

```bash
cp .env.example .env        # set DATABASE_URL, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run setup               # prisma generate + db push + seed (wards, units, first admin)
npm run dev
```

Open http://localhost:3000/field and http://localhost:3000/monitor. To try the subdomain routing locally, set `FIELD_HOST=field.localhost` and `MONITOR_HOST=monitoring.localhost`, then open http://field.localhost:3000.

## Deploying on Railway

The project `shanana-field` already exists (service `web`, PostgreSQL, and a volume at `/data`). To recreate it elsewhere, create a project from this repo, add PostgreSQL and a volume at `/data`, then set these variables on the app service:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `SESSION_SECRET` | `openssl rand -base64 36` |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` | first admin (used only while no admin exists) |
   | `FIELD_HOST` | `field.honshanana.com` |
   | `MONITOR_HOST` | `monitoring.honshanana.com` |
   | `UPLOAD_DIR` | `/data/uploads` |

Under **Settings → Networking**, add both custom domains, then create the CNAME records Railway shows at the DNS host for honshanana.com.

Service settings live in `.railway/railway.ts` (Railway infrastructure-as-code; preview with `railway config plan`, apply with `railway config apply`). The build runs a gate (schema validate, typecheck, build). On start it applies the schema (refusing anything that would drop data), seeds, and serves. Health check: `/api/health`. Node 22 is pinned in `.node-version`.

On the Railway URL itself (`*.up.railway.app`), both apps are reachable under `/field` and `/monitor`.

## Stack

Next.js 16 (App Router, server actions) · React 19 · Prisma 6 + PostgreSQL · Tailwind CSS 4 · jose (sessions) · bcryptjs · zod.
