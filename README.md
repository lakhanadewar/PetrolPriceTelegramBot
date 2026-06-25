# ⛽ Indian Oil Price Telegram Bot

A production-ready, highly scalable, and completely stateless Telegram Bot built with **Node.js + TypeScript + Telegraf + Supabase (PostgreSQL) + Vercel Serverless Functions**. It provides real-time petrol and diesel prices for 709 Indian cities, displays historical price logs, and generates visual trend graphs using Chart.js.

---

## 🌟 Features

- **📍 Smart City Selection**: Detects 709 Indian cities. Supports exact case-insensitive matches and fuzzy search (via **Fuse.js**) to correct spelling mistakes (e.g. `Ahamdabad` -> `Ahmedabad`).
- **⛽ Real-time Live Prices**: Fetches prices instantly from the Times of India API with a robust retry mechanism (exponential backoff) and caches them locally.
- **📅 Interactive Inline Calendar**: A custom, stateless calendar built inside the inline keyboard allows users to click through months and select dates to query historical records without any text entry errors.
- **📈 Visual Price Graphs**: Generates beautiful line charts (Petrol, Diesel, or Both) over standard intervals (7, 30, 90 days) or custom date ranges using Chart.js.
- **⚡ 100% Serverless & Stateless**: Tailored to run on Vercel Serverless Functions. Utilizes zero memory-based sessions; all states are encoded in callback data or fetched from the database, preventing cold-start session losses.
- **⚙️ Automated Daily Data Collection**: A highly optimized parallel cron job fetches prices for all 709 cities in **under 10 seconds** and saves them in bulk (reducing database round-trips from 709 to just 8).
- **🛡️ Secure Webhook**: Secured with Telegram's secret token header validation (`X-Telegram-Bot-Api-Secret-Token`) to prevent endpoint spoofing.

---

## 🛠️ Tech Stack

- **Runtime**: Node.js (LTS v18+)
- **Language**: TypeScript
- **Bot Framework**: Telegraf (v4.x)
- **Database**: Supabase PostgreSQL
- **Query / API Client**: Axios (with custom retry backoff)
- **Fuzzy Search**: Fuse.js
- **Charts**: Chart.js (v3.9) + `chartjs-node-canvas` (with a transparent fallback to **QuickChart.io API** for serverless safety)

---

## 📂 Project Structure

```text
PetrolPriceTelegramBot/
├── api/
│   ├── webhook.ts            # Vercel serverless endpoint for Telegram Webhooks
│   └── cron.ts               # Vercel serverless endpoint for Vercel Cron Job
├── cron/
│   └── fetchPrices.ts        # Core daily price collection worker script
├── data/
│   └── cities.json           # Compiled list of 709 supported Indian cities
├── migrations/
│   └── 01_init.sql           # Database schema and index creation script
├── scripts/
│   └── parseCities.js        # Build script that compiled cities.json from raw data
├── src/
│   ├── bot/
│   │   ├── index.ts          # Core bot initialization, commands, and routing logic
│   │   └── local.ts          # Local runner entrypoint (Long-Polling mode)
│   ├── keyboards/
│   │   └── inlineKeyboards.ts # Main menu, suggestions, calendar, and graph buttons
│   ├── services/
│   │   ├── chartService.ts   # Curve chart generator (Dual local/API mode)
│   │   ├── cityService.ts    # Fuse.js search, soft matching, and display formatter
│   │   ├── fuelPriceService.ts # Supabase price logs, bulk writes, history queries
│   │   ├── oilApiService.ts  # Live Times of India API client with retries
│   │   ├── supabaseService.ts # Supabase client bootstrapper
│   │   └── userService.ts    # User preference CRUD operations
│   └── utils/
│       ├── helpers.ts        # Currency, date, and price change formatters
│       └── logger.ts         # Structured log format (optional extension)
├── tests/
│   └── services.test.ts      # Comprehensive Jest unit tests (with mocks)
├── .env.example              # Template for environment variables
├── Dockerfile                # Multi-stage production container configuration
├── jest.config.js            # Testing suite configurations
├── package.json              # NPM dependencies and scripts
├── tsconfig.json             # TypeScript compiler configurations
└── vercel.json               # Vercel deployment routes and cron scheduler
```

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
- Node.js (v18.x or higher)
- A Telegram Bot token (obtained from [@BotFather](https://t.me/BotFather))
- A Supabase project (free tier is perfect)

### 2. Clone and Install Dependencies
```bash
cd PetrolPriceTelegramBot
npm install
```

### 3. Setup Database Schema
Login to your [Supabase Dashboard](https://supabase.com), navigate to the **SQL Editor** of your project, copy the contents of `migrations/01_init.sql`, paste it, and click **Run**. This will create:
- `users` table: Stores Telegram IDs, selected cities, and languages.
- `fuel_prices` table: Stores historical prices with a `UNIQUE(city, price_date)` constraint.
- High-performance indexes on `(city, price_date)` and `(city)` for instant lookups.
- A database trigger that automatically updates `updated_at` timestamps.

### 4. Configure Environment Variables
Create a `.env` file in the root directory by copying the example:
```bash
cp .env.example .env
```
Fill in the values:
- `BOT_TOKEN`: Your Telegram bot token.
- `SUPABASE_URL`: Your Supabase project URL (found in Settings -> API).
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase Service Role Key (secure backend bypass key, found in Settings -> API).
- `NODE_ENV`: Set to `development`.

### 5. Run the Bot Locally (Long Polling)
Start the bot in development mode:
```bash
npm run dev
```
The bot will start in **long-polling** mode, listening for messages. Open Telegram and search for your bot, click **Start**, and test the flow!

### 6. Run the Cron Job Locally
To test the daily oil price crawler locally:
```bash
npm run cron:local
```
This will fetch prices for all 709 cities and save them into your Supabase database. You can inspect the table in Supabase to verify.

---

## 🧪 Running Unit Tests
We have implemented comprehensive unit tests with mocked API and database calls to run instantly in any environment.
```bash
npm run test
```

---

## ☁️ Deployment to Vercel

Vercel is the ideal platform for running this bot because it offers free Serverless Functions and native Cron Job scheduling.

### Step 1: Deploy to Vercel
1. Install the Vercel CLI: `npm install -g vercel`
2. Run `vercel` in the project root:
   ```bash
   vercel
   ```
   Follow the prompts to link your project and deploy.
3. Configure the environment variables in your **Vercel Project Dashboard** (Settings -> Environment Variables):
   - `BOT_TOKEN`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `WEBHOOK_SECRET` (A secure, long random string of your choice, e.g., `MySuperSecretToken12345!`)
   - `CRON_SECRET` (Automatically provided by Vercel, or set your own to secure the cron endpoint)
4. Redeploy to apply variables: `vercel --prod`

### Step 2: Set the Telegram Webhook
Telegram needs to know where to send message events. Tell Telegram to send updates to your new Vercel endpoint:

Execute the following `curl` command (replace placeholders with your actual values):
```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{
       "url": "https://<YOUR_VERCEL_PROJECT_URL>/api/webhook",
       "secret_token": "<YOUR_WEBHOOK_SECRET>"
     }'
```
*Note: The `secret_token` parameter ensures that only Telegram can send requests to your Vercel `/api/webhook` function. The function will validate this header on every request.*

---

## ⏰ Daily Cron Job Configuration

Vercel reads `vercel.json` and automatically registers the cron job.
- **Endpoint**: `/api/cron`
- **Schedule**: Everyday at `02:00 UTC` (which is `07:30 AM IST`), shortly after revision times.
- **Security**: The `/api/cron` endpoint validates Vercel's internal `Authorization: Bearer <CRON_SECRET>` header. It cannot be triggered by external users.

To trigger the cron job manually in production, you can send a GET request to `https://<YOUR_VERCEL_PROJECT_URL>/api/cron` with the header `Authorization: Bearer <CRON_SECRET>`.

---

## 👥 Scaling to Thousands of Users

To scale this bot to handle thousands or millions of active users smoothly:

1. **Serverless HTTP PostgREST**: By using the Supabase JS Client (`@supabase/supabase-js`), all database operations occur over high-speed **HTTP REST (PostgREST)** instead of persistent TCP sockets. This completely eliminates the serverless "connection exhaustion" bottleneck.
2. **Read Replication (Supabase Pro)**: If query volume becomes extremely high, enable read replicas in Supabase. Direct all user read queries (like history or menu loads) to the read replica and keep writes on the primary database.
3. **Optimized Caching (Redis/Vercel KV)**:
   - Today's fuel prices are identical for all users in a given city. Instead of querying the Times of India API or Supabase on every user click, cache today's price in a Redis cache (like **Vercel KV**) for 1-2 hours.
   - This reduces external API load and Supabase database query costs to practically **zero** for repeat lookups.
4. **Telegram Webhook Concurrency**: Vercel handles thousands of concurrent serverless invocations automatically. Ensure your Telegram bot's webhook is configured to drop old/delayed updates if a massive backlog occurs (use `drop_pending_updates: true` when setting the webhook).
5. **Rate Limiting**: To prevent abuse and spam, implement a lightweight rate-limiting middleware in Telegraf (e.g., restricting users to 1 request per second) using a Redis-backed token bucket.

---

## 🤖 Bot Flow Walkthrough

### 1. Registration (`/start`)
- User launches bot.
- Bot prompts: *"👋 Welcome! Please type your city name to get started."*
- User types: `Ahamdabad` (Typo).
- Bot fuzzy matches and displays:
  ```text
  🔍 I couldn't find an exact match for "Ahamdabad".
  Did you mean:
  📍 Ahmedabad
  📍 Ahmadnagar
  📍 Agra
  ```
- Bot attaches inline buttons for the suggestions.
- User clicks `✅ Ahmedabad`.
- Bot updates the database preference and shows the **Main Menu**.

### 2. Main Menu
Presented as interactive inline buttons:
- `⛽ Today's Price`: Instantly queries live prices and returns:
  ```text
  📍 Ahmedabad

  ⛽ Petrol: ₹104.52/L 📈 (+₹0.15)
  🛢 Diesel: ₹90.17/L ➖ (no change)
  📅 Date: 25 Jun 2026
  ```
- `📅 Historical Price`: Generates an inline monthly calendar. The user clicks `<` or `>` to navigate months and clicks a day (e.g., `10`) to query the database. Returns:
  ```text
  📍 Ahmedabad
  📅 10 Jun 2026

  ⛽ Petrol: ₹104.20/L
  🛢 Diesel: ₹89.95/L
  ```
- `📈 Price Graph`: Asks user to select Petrol/Diesel/Both, then select interval (7, 30, 90 days, or Custom Range).
  - If **Custom Range** is clicked, shows calendar twice: "Select Start Date", then "Select End Date".
  - Generates and sends a beautiful line chart PNG directly into the chat!
- `🔄 Change City`: Resets preference and prompts for a new city.
