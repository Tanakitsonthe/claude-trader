export type Decision = {
  ts: string;
  symbol: string;
  asset_class: "stock" | "crypto";
  action: "buy" | "sell" | "hold";
  conviction: 1 | 2 | 3 | 4 | 5;
  notional_usd: number;
  reasoning: string;
  thesis: string;
  risks: string[];
  invalidation: string;
  expected_hold: "intraday" | "swing" | "long";
};

export type JournalEntry = {
  ts: string;
  run_id: string;
  mode: "paper" | "live";
  market_summary: string;
  decisions: Decision[];
  orders_placed: {
    symbol: string;
    side: "buy" | "sell";
    notional_usd: number;
    broker: "alpaca" | "binance";
    order_id: string;
    status: string;
  }[];
  errors: string[];
  tokens_in: number;
  tokens_out: number;
  cost_usd: number;
};

export type PortfolioSnapshot = {
  ts: string;
  equity_usd: number;
  cash_usd: number;
  unrealized_pl_usd: number;
  open_positions: number;
  day_pl_usd: number;
};

export type RiskState = {
  date: string;
  daily_loss_usd: number;
  open_positions: number;
  trades_today: number;
  blocked: boolean;
  reason?: string;
};
