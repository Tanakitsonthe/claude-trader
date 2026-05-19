import Anthropic from "@anthropic-ai/sdk";
import { CONFIG } from "./config";
import {
  getAccount,
  getPositions,
  isMarketOpen,
  placeOrder,
  getSnapshot,
} from "./alpaca";
import {
  getBinanceAccount,
  getAllTickers,
  placeBinanceOrder,
} from "./binance";
import { writeJson, readJson, appendJsonl, writeFile } from "./github-store";
import type { Decision, JournalEntry, RiskState } from "./types";

const CLAUDE_RATES = {
  "claude-sonnet-4-5-20251022": { input: 3, output: 15 },
  "claude-sonnet-4-6": { input: 3, output: 15 },
  "claude-haiku-4-5-20251001": { input: 1, output: 5 },
  "claude-opus-4-7": { input: 15, output: 75 },
} as const;

function isoNow() {
  return new Date().toISOString();
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function runId() {
  return `R-${Date.now().toString(36)}`;
}

// ============================================================
// RESEARCHER — gathers market state
// ============================================================

async function research() {
  const errors: string[] = [];
  let marketOpen = false;
  let stockSnapshot: Awaited<ReturnType<typeof getSnapshot>> = {};
  let cryptoTickers: Awaited<ReturnType<typeof getAllTickers>> = [];
  let alpacaAccount = null;
  let alpacaPositions = null;
  let binanceAccount = null;

  // Alpaca (US stocks)
  if (process.env.ALPACA_KEY_ID && process.env.ALPACA_SECRET_KEY) {
    try {
      marketOpen = await isMarketOpen();
      alpacaAccount = await getAccount();
      alpacaPositions = await getPositions();
      if (marketOpen) {
        stockSnapshot = await getSnapshot(CONFIG.STOCK_UNIVERSE);
      }
    } catch (e) {
      errors.push(`alpaca: ${e instanceof Error ? e.message : "err"}`);
    }
  }

  // Binance (crypto, 24/7)
  if (process.env.BINANCE_KEY && process.env.BINANCE_SECRET) {
    try {
      binanceAccount = await getBinanceAccount();
      cryptoTickers = await getAllTickers(CONFIG.CRYPTO_UNIVERSE);
    } catch (e) {
      errors.push(`binance: ${e instanceof Error ? e.message : "err"}`);
    }
  }

  return {
    marketOpen,
    stockSnapshot,
    cryptoTickers,
    alpacaAccount,
    alpacaPositions,
    binanceAccount,
    errors,
  };
}

// ============================================================
// ANALYST — Claude decides what to do
// ============================================================

type Research = Awaited<ReturnType<typeof research>>;

const SYSTEM_PROMPT = `You are a disciplined quantitative trading analyst. You manage paper-money portfolios for a beginner learning markets.

YOUR PRINCIPLES:
1. CAPITAL PRESERVATION FIRST. A small loss avoided > a small gain captured.
2. Position sizing is non-negotiable: never recommend more than the user's max per position.
3. Have a thesis OR don't trade. Random buy-low/sell-high without a thesis is gambling.
4. State invalidation up front — what would prove you wrong.
5. Be honest about uncertainty. Conviction 5 should be rare.
6. Don't chase. If it's already moved, you've missed it.
7. Holding cash is a valid decision.

YOUR OUTPUT FORMAT — return STRICT JSON only, no prose outside:
{
  "market_summary": "1-2 sentence read on conditions",
  "decisions": [
    {
      "symbol": "AAPL",
      "asset_class": "stock",
      "action": "buy" | "sell" | "hold",
      "conviction": 1-5,
      "notional_usd": number (≤ max_position from config; 0 if hold),
      "thesis": "why",
      "risks": ["risk1","risk2"],
      "invalidation": "what would prove wrong",
      "expected_hold": "intraday|swing|long"
    }
  ]
}

Only include symbols where you have a real opinion. "hold" = explicit decision not to trade.`;

function formatResearchForClaude(r: Research): string {
  const lines: string[] = [];

  lines.push(`# Market State (${isoNow()})`);
  lines.push(`Mode: ${CONFIG.MODE.toUpperCase()}`);
  lines.push(`Max position per trade: $${CONFIG.MAX_POSITION_USD}`);
  lines.push(`Max open positions: ${CONFIG.MAX_OPEN_POSITIONS}`);
  lines.push(``);

  if (r.alpacaAccount) {
    const a = r.alpacaAccount;
    lines.push(`## US Equities (Alpaca ${CONFIG.MODE})`);
    lines.push(`- Market open: ${r.marketOpen}`);
    lines.push(`- Equity: $${a.equity}`);
    lines.push(`- Cash: $${a.cash}`);
    lines.push(`- Buying power: $${a.buying_power}`);

    if (r.alpacaPositions && r.alpacaPositions.length > 0) {
      lines.push(`### Open stock positions`);
      r.alpacaPositions.forEach((p) => {
        lines.push(
          `- ${p.symbol} qty=${p.qty} entry=$${p.avg_entry_price} now=$${p.current_price} pl=$${p.unrealized_pl} (${(parseFloat(p.unrealized_plpc) * 100).toFixed(2)}%)`
        );
      });
    } else {
      lines.push(`### Open stock positions: NONE`);
    }

    if (r.marketOpen && Object.keys(r.stockSnapshot).length > 0) {
      lines.push(`### Stock universe snapshot`);
      for (const [sym, snap] of Object.entries(r.stockSnapshot)) {
        const last = snap.latestTrade?.p ?? snap.dailyBar?.c;
        const open = snap.dailyBar?.o;
        const pct = last && open ? (((last - open) / open) * 100).toFixed(2) : "?";
        const vol = snap.dailyBar?.v ?? 0;
        lines.push(`- ${sym} ${last ? `$${last.toFixed(2)}` : "?"} day=${pct}% vol=${vol}`);
      }
    }
    lines.push(``);
  }

  if (r.binanceAccount) {
    lines.push(`## Crypto (Binance ${CONFIG.MODE})`);
    const usdt = r.binanceAccount.balances.find((b) => b.asset === "USDT");
    if (usdt) {
      lines.push(`- USDT free: ${usdt.free}`);
    }
    const nonzero = r.binanceAccount.balances.filter((b) => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0);
    if (nonzero.length > 0) {
      lines.push(`### Crypto holdings`);
      nonzero.forEach((b) => {
        lines.push(`- ${b.asset}: free=${b.free} locked=${b.locked}`);
      });
    }

    if (r.cryptoTickers.length > 0) {
      lines.push(`### Crypto universe 24h`);
      r.cryptoTickers.forEach((t) => {
        lines.push(
          `- ${t.symbol} last=$${t.lastPrice} chg=${t.priceChangePercent}% vol=${parseFloat(t.volume).toFixed(0)}`
        );
      });
    }
    lines.push(``);
  }

  if (r.errors.length > 0) {
    lines.push(`## Errors during research`);
    r.errors.forEach((e) => lines.push(`- ${e}`));
  }

  return lines.join("\n");
}

async function analyze(research: Research): Promise<{
  marketSummary: string;
  decisions: Decision[];
  tokensIn: number;
  tokensOut: number;
}> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY missing");
  const client = new Anthropic({ apiKey });

  const userPrompt = formatResearchForClaude(research);

  const response = await client.messages.create({
    model: CONFIG.CLAUDE_MODEL,
    max_tokens: 3000,
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userPrompt }],
  });

  const text = response.content
    .filter((c) => c.type === "text")
    .map((c) => (c as { type: "text"; text: string }).text)
    .join("");

  let parsed: { market_summary: string; decisions: Omit<Decision, "ts">[] };
  try {
    // Strip code fences if Claude returns ```json
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = {
      market_summary: "Failed to parse Claude response",
      decisions: [],
    };
  }

  return {
    marketSummary: parsed.market_summary,
    decisions: parsed.decisions.map((d) => ({ ...d, ts: isoNow() } as Decision)),
    tokensIn: response.usage.input_tokens,
    tokensOut: response.usage.output_tokens,
  };
}

// ============================================================
// RISK GATE
// ============================================================

async function checkRisk(): Promise<RiskState> {
  const date = todayKey();
  const existing = (await readJson<RiskState>("trader/risk/today.json")) ?? {
    date,
    daily_loss_usd: 0,
    open_positions: 0,
    trades_today: 0,
    blocked: false,
  };

  // Reset if new day
  if (existing.date !== date) {
    existing.date = date;
    existing.daily_loss_usd = 0;
    existing.trades_today = 0;
    existing.blocked = false;
    existing.reason = undefined;
  }

  if (!CONFIG.ENABLED) {
    return { ...existing, blocked: true, reason: "TRADING_ENABLED=false" };
  }

  if (existing.daily_loss_usd >= CONFIG.MAX_DAILY_LOSS_USD) {
    return { ...existing, blocked: true, reason: `Daily loss cap reached ($${CONFIG.MAX_DAILY_LOSS_USD})` };
  }

  return existing;
}

// ============================================================
// TRADER — executes decisions
// ============================================================

async function execute(
  decisions: Decision[],
  research: Research,
  risk: RiskState
): Promise<JournalEntry["orders_placed"]> {
  const placed: JournalEntry["orders_placed"] = [];
  if (risk.blocked) return placed;

  let openPositions =
    (research.alpacaPositions?.length ?? 0) +
    (research.binanceAccount?.balances.filter((b) => b.asset !== "USDT" && parseFloat(b.free) > 0).length ?? 0);

  for (const d of decisions) {
    if (d.action === "hold") continue;
    if (d.notional_usd <= 0) continue;
    if (d.notional_usd > CONFIG.MAX_POSITION_USD) {
      d.notional_usd = CONFIG.MAX_POSITION_USD;
    }
    if (openPositions >= CONFIG.MAX_OPEN_POSITIONS && d.action === "buy") continue;

    try {
      if (d.asset_class === "stock") {
        if (!research.marketOpen) continue;
        const order = await placeOrder({
          symbol: d.symbol,
          notional: d.notional_usd,
          side: d.action,
          type: "market",
          time_in_force: "day",
        });
        placed.push({
          symbol: d.symbol,
          side: d.action,
          notional_usd: d.notional_usd,
          broker: "alpaca",
          order_id: order.id,
          status: order.status,
        });
        if (d.action === "buy") openPositions += 1;
        if (d.action === "sell") openPositions = Math.max(0, openPositions - 1);
      } else if (d.asset_class === "crypto") {
        const order = await placeBinanceOrder(
          d.symbol,
          d.action === "buy" ? "BUY" : "SELL",
          d.notional_usd
        );
        placed.push({
          symbol: d.symbol,
          side: d.action,
          notional_usd: d.notional_usd,
          broker: "binance",
          order_id: String(order.orderId),
          status: order.status,
        });
        if (d.action === "buy") openPositions += 1;
        if (d.action === "sell") openPositions = Math.max(0, openPositions - 1);
      }
    } catch (e) {
      placed.push({
        symbol: d.symbol,
        side: d.action,
        notional_usd: d.notional_usd,
        broker: d.asset_class === "stock" ? "alpaca" : "binance",
        order_id: "FAILED",
        status: `error: ${e instanceof Error ? e.message : "unknown"}`,
      });
    }
  }

  // Update risk state
  const updatedRisk: RiskState = {
    ...risk,
    open_positions: openPositions,
    trades_today: risk.trades_today + placed.filter((p) => !p.order_id.startsWith("FAILED")).length,
  };
  await writeJson("trader/risk/today.json", updatedRisk, "[trader] risk update");

  return placed;
}

// ============================================================
// JOURNALER — writes everything to GitHub
// ============================================================

async function journal(entry: JournalEntry): Promise<void> {
  // 1. Append to today's journal as markdown
  const date = todayKey();
  const ts = entry.ts.slice(11, 19);
  const md = `\n## Run ${entry.run_id} · ${ts}\n\n**Market:** ${entry.market_summary}\n\n### Decisions (${entry.decisions.length})\n\n${entry.decisions
    .map(
      (d) =>
        `- **${d.action.toUpperCase()} ${d.symbol}** ($${d.notional_usd}) · conviction ${d.conviction}/5\n  - Thesis: ${d.thesis}\n  - Invalidation: ${d.invalidation}\n  - Risks: ${d.risks.join("; ")}\n  - Expected hold: ${d.expected_hold}`
    )
    .join("\n\n")}\n\n### Orders placed (${entry.orders_placed.length})\n\n${entry.orders_placed
    .map(
      (o) => `- ${o.side.toUpperCase()} ${o.symbol} via ${o.broker} → ${o.status} (id=${o.order_id})`
    )
    .join("\n")}\n\n**Cost:** $${entry.cost_usd.toFixed(4)} (${entry.tokens_in} in / ${entry.tokens_out} out)\n${
    entry.errors.length > 0 ? `\n**Errors:** ${entry.errors.join("; ")}\n` : ""
  }\n---\n`;

  const journalPath = `trader/journal/${date}.md`;
  let existing = "";
  try {
    const { readFile } = await import("./github-store");
    existing = await readFile(journalPath);
  } catch {}

  const header = existing
    ? existing
    : `# Trading Journal — ${date}\n\nMode: ${entry.mode}\n`;
  await writeFile(journalPath, header + md, `[trader] journal ${entry.run_id}`);

  // 2. Append JSONL for machine read
  await appendJsonl(
    `trader/runs/${date}.jsonl`,
    entry,
    `[trader] run ${entry.run_id}`
  );

  // 3. Update latest state
  await writeJson(
    "trader/state/latest.json",
    {
      last_run: entry.ts,
      last_run_id: entry.run_id,
      last_decisions: entry.decisions.length,
      last_orders: entry.orders_placed.length,
      mode: entry.mode,
    },
    "[trader] state update"
  );
}

// ============================================================
// MAIN LOOP
// ============================================================

export async function runAgent(): Promise<JournalEntry> {
  const id = runId();
  const r = await research();
  const a = await analyze(r);
  const risk = await checkRisk();
  const orders = await execute(a.decisions, r, risk);

  const rates = CLAUDE_RATES[CONFIG.CLAUDE_MODEL as keyof typeof CLAUDE_RATES] ?? { input: 3, output: 15 };
  const cost = (a.tokensIn / 1_000_000) * rates.input + (a.tokensOut / 1_000_000) * rates.output;

  const entry: JournalEntry = {
    ts: isoNow(),
    run_id: id,
    mode: CONFIG.MODE,
    market_summary: a.marketSummary,
    decisions: a.decisions,
    orders_placed: orders,
    errors: r.errors,
    tokens_in: a.tokensIn,
    tokens_out: a.tokensOut,
    cost_usd: cost,
  };

  await journal(entry);
  return entry;
}
