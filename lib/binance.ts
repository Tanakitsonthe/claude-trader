// Binance testnet client (spot trading)
// Docs: https://testnet.binance.vision/
// For live: change BASE to https://api.binance.com — and use a different key

import crypto from "crypto";

const TESTNET = "https://testnet.binance.vision";
const LIVE = "https://api.binance.com";

function base() {
  return process.env.TRADING_MODE === "live" ? LIVE : TESTNET;
}

function key() {
  const k = process.env.BINANCE_KEY;
  if (!k) throw new Error("BINANCE_KEY missing");
  return k;
}

function sign(query: string): string {
  const secret = process.env.BINANCE_SECRET;
  if (!secret) throw new Error("BINANCE_SECRET missing");
  return crypto.createHmac("sha256", secret).update(query).digest("hex");
}

async function signedGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const ts = Date.now();
  const query = new URLSearchParams({ ...params, timestamp: String(ts) } as Record<string, string>).toString();
  const signed = `${query}&signature=${sign(query)}`;
  const res = await fetch(`${base()}${path}?${signed}`, {
    headers: { "X-MBX-APIKEY": key() },
  });
  if (!res.ok) throw new Error(`Binance ${path} ${res.status}: ${await res.text()}`);
  return res.json();
}

async function signedPost<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const ts = Date.now();
  const query = new URLSearchParams({ ...params, timestamp: String(ts) } as Record<string, string>).toString();
  const signed = `${query}&signature=${sign(query)}`;
  const res = await fetch(`${base()}${path}?${signed}`, {
    method: "POST",
    headers: { "X-MBX-APIKEY": key() },
  });
  if (!res.ok) throw new Error(`Binance POST ${path} ${res.status}: ${await res.text()}`);
  return res.json();
}

export type BinanceBalance = {
  asset: string;
  free: string;
  locked: string;
};

export type BinanceAccount = {
  balances: BinanceBalance[];
};

export async function getBinanceAccount(): Promise<BinanceAccount> {
  return signedGet<BinanceAccount>("/api/v3/account");
}

export type Ticker = {
  symbol: string;
  priceChange: string;
  priceChangePercent: string;
  lastPrice: string;
  volume: string;
  highPrice: string;
  lowPrice: string;
};

export async function get24hTicker(symbol: string): Promise<Ticker> {
  const s = symbol.replace("/", "");
  const res = await fetch(`${base()}/api/v3/ticker/24hr?symbol=${s}`);
  if (!res.ok) throw new Error(`Binance ticker ${res.status}`);
  return res.json();
}

export async function getAllTickers(symbols: string[]): Promise<Ticker[]> {
  const cleaned = symbols.map((s) => s.replace("/", ""));
  return Promise.all(cleaned.map((s) => get24hTicker(s)));
}

export type Kline = [number, string, string, string, string, string, number, string, number, string, string, string];
// [openTime, open, high, low, close, volume, closeTime, ...]

export async function getKlines(symbol: string, interval: "1h" | "4h" | "1d", limit = 50): Promise<Kline[]> {
  const s = symbol.replace("/", "");
  const res = await fetch(`${base()}/api/v3/klines?symbol=${s}&interval=${interval}&limit=${limit}`);
  if (!res.ok) throw new Error(`Binance klines ${res.status}`);
  return res.json();
}

export type BinanceOrder = {
  symbol: string;
  orderId: number;
  status: string;
  side: "BUY" | "SELL";
  type: string;
  origQty: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  price: string;
  time: number;
};

export async function placeBinanceOrder(
  symbol: string,
  side: "BUY" | "SELL",
  quoteOrderQty: number // amount in USDT
): Promise<BinanceOrder> {
  const s = symbol.replace("/", "");
  return signedPost<BinanceOrder>("/api/v3/order", {
    symbol: s,
    side,
    type: "MARKET",
    quoteOrderQty: quoteOrderQty.toFixed(2),
  });
}

export async function getOpenOrders(): Promise<BinanceOrder[]> {
  return signedGet<BinanceOrder[]>("/api/v3/openOrders");
}

export async function getRecentTrades(symbol: string, limit = 20): Promise<BinanceOrder[]> {
  const s = symbol.replace("/", "");
  return signedGet<BinanceOrder[]>("/api/v3/myTrades", { symbol: s, limit });
}
