# 🤖 Claude Trader

> AI trading agent ที่ทำงาน 24/7 — วิจัยตลาด → ตัดสินใจ → ส่ง order → จด journal ทุกอย่างเอง.

Built for NUT (Tanakit) as part of the AI Secretary ecosystem.

## ✨ Concept

Claude Code Routines + Alpaca + Binance + GitHub = autonomous trading agent.

Loop (รันทุก X ชม. ผ่าน Vercel Cron):

```
[Researcher]  → pull market data (Alpaca + Binance) + open positions
     ↓
[Analyst]     → Claude API decides buy / sell / hold w/ thesis
     ↓
[Risk gate]   → block if past daily loss cap or position limit
     ↓
[Trader]      → place orders via Alpaca paper / Binance testnet
     ↓
[Journaler]   → write decision + outcome to trader/journal/{date}.md
```

ทุก run = 1 commit ใน repo. ดูประวัติได้ทาง git log.

---

## 🏗️ Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 16 + Tailwind v4 |
| Brain | Anthropic API (Sonnet 4.5 default) |
| US Broker | Alpaca paper trading |
| Crypto | Binance testnet/spot |
| Storage | GitHub Contents API (no DB) |
| Scheduler | Vercel Cron |

---

## 🚀 Setup (15 นาที)

### 1. Clone + install

```bash
git clone https://github.com/Tanakitsonthe/claude-trader
cd claude-trader
npm install
```

### 2. Get API keys

| Service | Where | Notes |
|---------|-------|-------|
| Anthropic | https://console.anthropic.com | $5 free credit |
| Alpaca paper | https://app.alpaca.markets/signup → Paper Trading | Free $100k paper money |
| Binance testnet | https://testnet.binance.vision | Click "Generate HMAC key" |
| GitHub PAT | https://github.com/settings/tokens | Contents:write on this repo |

### 3. Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Then set env vars on Vercel dashboard (Settings → Environment Variables):

| Key | Value |
|-----|-------|
| `ANTHROPIC_API_KEY` | `sk-ant-...` |
| `ALPACA_KEY_ID` | from Alpaca paper |
| `ALPACA_SECRET_KEY` | from Alpaca paper |
| `BINANCE_KEY` | from testnet |
| `BINANCE_SECRET` | from testnet |
| `GITHUB_TOKEN` | PAT with Contents:write |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `TRADING_MODE` | `paper` (or `live` later) |
| `TRADING_ENABLED` | `true` |
| `MAX_POSITION_USD` | `100` (default) |
| `MAX_DAILY_LOSS_USD` | `50` (default) |
| `MAX_OPEN_POSITIONS` | `5` (default) |

Redeploy after setting.

### 4. Verify

Open `https://your-app.vercel.app/settings` — every env var should show ✅

### 5. Manual first run

```
https://your-app.vercel.app/runs
```

Tap **▶ Run agent** — wait 10-20 sec. You should see:
- Run ID generated
- Decisions returned
- Orders placed (if any)
- Journal entry committed

Check the repo — new files appear under `trader/`.

---

## 📅 Schedule (default, UTC)

Edit `vercel.json` to change.

| Cron | UTC | BKK | Why |
|------|-----|-----|-----|
| `0 14 * * 1-5` | 14:00 | 21:00 | US pre-market |
| `0 18 * * 1-5` | 18:00 | 01:00 | US mid-session |
| `0 3 * * *` | 03:00 | 10:00 | Asian markets |
| `0 9 * * *` | 09:00 | 16:00 | Asia close / EU open |

---

## 🛡️ Safety

Three hard limits enforced before any order:

1. `MAX_POSITION_USD` — biggest single trade
2. `MAX_DAILY_LOSS_USD` — sum of realized loss today
3. `MAX_OPEN_POSITIONS` — concurrent positions

If `TRADING_ENABLED=false`, agent still runs (research + analyze + journal) but skips order placement. Useful for dry-run.

**START WITH PAPER. NEVER MOVE TO LIVE UNTIL YOU UNDERSTAND HOW IT BEHAVES.**

---

## 📂 Repo structure

```
app/
  page.tsx               Dashboard
  positions/             Open positions across brokers
  journal/[date]/        Read journal entries
  runs/                  Run logs + manual trigger
  settings/              Config + env check
  api/agent/run/         The cron endpoint
lib/
  agent.ts               Main loop (research → analyze → trade → journal)
  alpaca.ts              Alpaca client
  binance.ts             Binance client
  claude.ts              shared Claude helper
  github-store.ts        GitHub Contents API as DB
  config.ts              Risk + universe config
  types.ts               TypeScript types
trader/                  (committed by agent at runtime)
  journal/{date}.md      Human-readable trading log
  runs/{date}.jsonl      Machine-readable run records
  state/latest.json      Last run summary
  risk/today.json        Daily risk counters
vercel.json              Cron schedule
```

---

## 🎯 Roadmap

- [ ] Performance tracking (equity curve, win rate, Sharpe)
- [ ] Backtest mode (replay historical data)
- [ ] Multiple strategies (one agent per strategy)
- [ ] Stop loss / take profit orders
- [ ] News sentiment via web scraping
- [ ] Trade approval gate (NUT clicks ✓ on each decision before submit)

---

## ⚠️ Disclaimer

นี่เป็นโปรเจกต์เรียนรู้ ไม่ใช่คำแนะนำการลงทุน. AI ตัดสินใจผิดได้.

เริ่มที่ paper trading เสมอ. ถ้าจะใช้เงินจริง ทดสอบอย่างน้อย 1 เดือนกับ paper ก่อน.

---

Made with Claude Sonnet 4.6 + ☕ by NUT.
