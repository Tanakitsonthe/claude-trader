// Alpaca paper trading client (US stocks + crypto via Alpaca Markets)
// Docs: https://docs.alpaca.markets/

const PAPER_BASE = "https://paper-api.alpaca.markets";
const LIVE_BASE = "https://api.alpaca.markets";
const DATA_BASE = "https://data.alpaca.markets";

function headers() {
  const key = process.env.ALPACA_KEY_ID;
  const secret = process.env.ALPACA_SECRET_KEY;
  if (!key || !secret) throw new Error("Alpaca credentials missing");
  return {
    "APCA-API-KEY-ID": key,
    "APCA-API-SECRET-KEY": secret,
    "Content-Type": "application/json",
  };
}

function base() {
  return process.env.TRADING_MODE === "live" ? LIVE_BASE : PAPER_BASE;
}

export type Account = {
  cash: string;
  portfolio_value: string;
  buying_power: string;
  equity: string;
  status: string;
};

export async function getAccount(): Promise<Account> {
  const res = await fetch(`${base()}/v2/account`, { headers: headers() });
  if (!res.ok) throw new Error(`Alpaca account ${res.status}: ${await res.text()}`);
  return res.json();
}

export type Position = {
  symbol: string;
  qty: string;
  avg_entry_price: string;
  current_price: string;
  market_value: string;
  unrealized_pl: string;
  unrealized_plpc: string;
  side: "long" | "short";
};

export async function getPositions(): Promise<Position[]> {
  const res = await fetch(`${base()}/v2/positions`, { headers: headers() });
  if (!res.ok) throw new Error(`Alpaca positions ${res.status}`);
  return res.json();
}

export type Order = {
  id: string;
  symbol: string;
  qty: string;
  side: "buy" | "sell";
  type: string;
  status: string;
  filled_qty: string;
  filled_avg_price: string | null;
  created_at: string;
  submitted_at: string;
  filled_at: string | null;
};

export async function getOrders(status: "open" | "closed" | "all" = "all", limit = 50): Promise<Order[]> {
  const res = await fetch(`${base()}/v2/orders?status=${status}&limit=${limit}`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`Alpaca orders ${res.status}`);
  return res.json();
}

export type OrderRequest = {
  symbol: string;
  qty?: number;
  notional?: number;
  side: "buy" | "sell";
  type: "market" | "limit";
  limit_price?: number;
  time_in_force: "day" | "gtc" | "ioc";
};

export async function placeOrder(req: OrderRequest): Promise<Order> {
  const res = await fetch(`${base()}/v2/orders`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error(`Alpaca placeOrder ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function getLatestBar(symbol: string): Promise<{ c: number; h: number; l: number; o: number; v: number } | null> {
  const res = await fetch(`${DATA_BASE}/v2/stocks/${symbol}/bars/latest?feed=iex`, {
    headers: headers(),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.bar ?? null;
}

export async function getSnapshot(symbols: string[]): Promise<Record<string, { latestTrade?: { p: number }; latestQuote?: { ap: number; bp: number }; dailyBar?: { c: number; o: number; h: number; l: number; v: number } }>> {
  const params = new URLSearchParams({ symbols: symbols.join(","), feed: "iex" });
  const res = await fetch(`${DATA_BASE}/v2/stocks/snapshots?${params}`, {
    headers: headers(),
  });
  if (!res.ok) return {};
  return res.json();
}

export async function isMarketOpen(): Promise<boolean> {
  const res = await fetch(`${base()}/v2/clock`, { headers: headers() });
  if (!res.ok) return false;
  const data = await res.json();
  return data.is_open === true;
}
