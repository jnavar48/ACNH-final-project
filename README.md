# ACNH Critter Tracker

## Description

ACNH Critter Tracker helps *Animal Crossing: New Horizons* players complete their fish, bug, and sea creature collections. Every critter can only be caught in certain months, at certain times, and in certain places, and those conditions are hard to remember. This site puts all of that information in one place.

**What you can do**
- Browse every fish, bug, and sea creature with images, months, times, locations, and sell prices
- Search by name and filter by type, month, "Catchable now", and "Missing only"
- Mark critters as collected and watch your progress bars fill up
- See your progress as charts and swipe through your collected critters on the **My Collection** page

**Pages:** Home (tracker), My Collection (charts and slider), About, and Help.

**Data:** critter information comes from the [Nookipedia API](https://api.nookipedia.com/). Your collection is stored in a Supabase database and saved by an anonymous ID in your browser, so there is no account to create.

**Live site:** <PASTE YOUR VERCEL LINK HERE>

## Target Browsers

Designed for the current versions of **desktop** browsers:
- Google Chrome
- Microsoft Edge
- Mozilla Firefox
- Safari (macOS)

The site uses the HTML `<dialog>` element and modern CSS (flexbox and grid), which these browsers support. It is **not optimized for mobile devices**, so iOS and Android are not supported targets.

## Developer Manual

For installation, running, API documentation, and known bugs, see the [Developer Manual](#developer-manual) below, also saved as [`docs/developer-manual.md`](docs/developer-manual.md).

---

# Developer Manual

This manual is for developers taking over **ACNH Critter Tracker**. It assumes you know web development basics (HTML/CSS/JavaScript, Node.js, REST APIs) but not how this system is built.

## System Overview

| Layer | Technology |
|---|---|
| Front end | Plain HTML, CSS, and JavaScript (served from `public/`) |
| Front-end libraries | Chart.js 4.4.1 and Swiper 11.1.4 (loaded from the jsDelivr CDN) |
| Back end | Node.js + Express 5 (`index.js`) |
| Database | Supabase (Postgres) |
| External data | Nookipedia API (New Horizons critters) |
| Hosting | Vercel (deploys automatically from GitHub) |

**How data flows:** the browser only talks to our Express server. The server calls Nookipedia (so the API key stays private) and reads/writes the Supabase `collections` table. Users have no accounts. On the first visit the browser makes a random ID (`crypto.randomUUID()`), saves it in `localStorage` as `userId`, and sends it with every collection request.

## Project Structure

```
ACNH-final-project/
├── index.js              # Express server and all API endpoints
├── vercel.json           # Vercel build and routing config
├── package.json
├── .env                  # Secrets (NOT committed, create it yourself)
├── docs/
│   └── developer-manual.md
└── public/               # Everything the browser loads
    ├── index.html        # Home: critter grid, filters, progress bars
    ├── collection.html   # My Collection: Chart.js charts + Swiper slider
    ├── about.html
    ├── help.html
    ├── ACNH-scripts.js   # Home page logic
    ├── collection.js     # My Collection page logic
    └── ACNH-stylesheet.css
```

## 1. Install the Application and Dependencies

**Requirements**
- Node.js **22 or newer** (the Supabase client requires it) and npm
- A free [Supabase](https://supabase.com) project
- A Nookipedia API key (request one through the form at https://api.nookipedia.com/)
- Git

**Steps**

1. Clone the repository and install packages:
   ```bash
   git clone https://github.com/jnavar48/ACNH-final-project.git
   cd ACNH-final-project
   npm install
   ```
   This installs `express`, `@supabase/supabase-js`, and `dotenv`.

2. Create a file named `.env` in the project root:
   ```
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-supabase-secret-key
   NOOKIPEDIA_KEY=your-nookipedia-uuid-key
   ```
   - No quotes and no spaces around `=`.
   - `SUPABASE_KEY` is read **only by the server**. It is the Supabase *secret* key, so never put it in any file inside `public/`.
   - `.env` is listed in `.gitignore`. Never commit it.

3. Create the database table. In Supabase, open **SQL Editor → New query**, paste this, and run it:
   ```sql
   create table public.collections (
     id bigint generated always as identity primary key,
     user_id text not null,
     critter_type text not null,
     critter_name text,
     collected boolean default true
   );
   ```
   The `id` column must be the **only** primary key. If `user_id` is part of the key, users can only save one critter.

   If requests fail with a "permission denied" error, run:
   ```sql
   grant usage on schema public to anon, authenticated, service_role;
   grant all on table public.collections to anon, authenticated, service_role;
   grant all on all sequences in schema public to anon, authenticated, service_role;
   ```

## 2. Run the Application on a Server

**Locally**
```bash
node index.js
```
Open http://localhost:3000. Use this address, not a "Live Server" extension address, because the front end needs the Express routes to work. Stop the server with `Ctrl+C`. Restart it after editing `index.js` or `.env`. Changes to files in `public/` only need a browser refresh.

**Deploying to Vercel**
1. Push the repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Add the three environment variables (`SUPABASE_URL`, `SUPABASE_KEY`, `NOOKIPEDIA_KEY`) before deploying. Environment variables are not copied from `.env`.
4. Deploy. Every push to the connected branch redeploys automatically. After changing an environment variable, redeploy for it to take effect.

`vercel.json` points the build at `./index.js` using `@vercel/node`, includes the `public/` folder in the build, and routes all requests to the Express app. If you rename `index.js`, update `vercel.json`.

## 3. Tests

There are **no automated tests** in this project yet. Use this manual checklist after changes (the commands assume the server is running locally):

1. **External data endpoint:** open http://localhost:3000/api/critters/fish and confirm a large JSON array appears.
2. **Save endpoint:**
   ```bash
   curl -X POST http://localhost:3000/collection -H "Content-Type: application/json" -d '{"userId":"test-user","type":"fish","name":"Test Fish"}'
   ```
   A new row should appear in the Supabase `collections` table.
3. **Read endpoint:** open http://localhost:3000/collection/test-user and confirm the row appears.
4. **Delete endpoint:**
   ```bash
   curl -X DELETE http://localhost:3000/collection -H "Content-Type: application/json" -d '{"userId":"test-user","type":"fish","name":"Test Fish"}'
   ```
5. **In the browser:** tick **Collected** on two or more critters, close the pop-up, refresh, and confirm the check marks and progress bars persist. Then open **My Collection** and confirm the charts and slider match.

Delete any test rows from Supabase afterward.

## 4. Server API

All endpoints are in `index.js`. Requests and responses use JSON.

### `GET /api/critters/:type`
Returns critter data from the Nookipedia API (`/nh/fish`, `/nh/bugs`, or `/nh/sea`). The server adds the Nookipedia key, so the key never reaches the browser. Results are cached in server memory for 1 hour.

| Part | Details |
|---|---|
| `:type` | `fish`, `bugs`, or `sea` |
| Success `200` | Array of critter objects (name, `image_url`, `location`, `sell_nook`, and `north` / `south` objects with `months`, `months_array`, `times_by_month`) |
| `400` | `{ "message": "Unknown critter type" }` |
| `500` | `{ "message": "Could not load critters" }` (Nookipedia error or network failure) |

### `GET /collection/:userId`
Returns every critter a user has marked as collected, from the Supabase `collections` table.

| Part | Details |
|---|---|
| `:userId` | The anonymous ID stored in the browser |
| Success `200` | Array of rows: `{ id, user_id, critter_type, critter_name, collected }` (empty array if none) |
| `500` | `{ "message": "Could not load collection" }` |

### `POST /collection`
Saves a critter as collected. If that user already saved the same critter, the existing row is returned and no duplicate is created.

| Part | Details |
|---|---|
| Body | `{ "userId": string, "type": "fish" \| "bugs" \| "sea", "name": string }` |
| Success `200` | Array containing the saved (or existing) row |
| `400` | `{ "message": "Missing userId, type, or name" }` |
| `500` | `{ "message": "Could not save" }` |

### `DELETE /collection`
Removes a critter from a user's collection.

| Part | Details |
|---|---|
| Body | `{ "userId": string, "type": string, "name": string }` |
| Success `200` | `{ "message": "Removed" }` |
| `400` | `{ "message": "Missing userId, type, or name" }` |
| `500` | `{ "message": "Could not remove" }` |

There are no `PUT` or `PATCH` endpoints. Static files are served from `public/` by `express.static`.

## 5. Known Bugs, Limitations, and Roadmap

### Known bugs and limitations
- **Progress belongs to one browser.** There is no login. The anonymous `userId` lives in `localStorage`, so clearing browser data, using a private window, or switching devices starts a new empty collection.
- **No authentication.** Anyone who knows a user's ID could read or change that collection through the API.
- **Northern hemisphere only.** `hemisphere` is a constant (`'north'`) at the top of `ACNH-scripts.js`. There is no toggle yet.
- **"Catchable now" uses the visitor's device clock** for the month and hour.
- **Cache resets.** The 1-hour Nookipedia cache is held in server memory, so it clears on every restart and may clear often on Vercel's serverless platform.
- **Sea creatures have no location data** from Nookipedia, so the site shows "Ocean".
- **Desktop only.** The layout is not responsive and has not been tested on phones or tablets.
- **No automated tests.**
- **Nookipedia dependency.** The site cannot load critters if the Nookipedia API is down, rate-limits requests, or the key is invalid.

### Roadmap
1. Add a **north/south hemisphere toggle**.
2. Add **optional accounts** (for example Supabase Auth) so collections follow users across devices, and add row-level security rules in Supabase.
3. Make the layout **responsive** for phones and tablets.
4. Add **automated tests** for the API endpoints (for example Jest with Supertest).
5. Store critter data in Supabase to reduce Nookipedia calls and speed up page loads.
6. Add a `start` script and a `.env.example` file to `package.json` and the repository.
