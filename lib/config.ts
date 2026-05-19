export const CONFIG = {
  // Risk
  MAX_POSITION_USD: parseFloat(process.env.MAX_POSITION_USD ?? "100"),
  MAX_DAILY_LOSS_USD: parseFloat(process.env.MAX_DAILY_LOSS_USD ?? "50"),
  MAX_OPEN_POSITIONS: parseInt(process.env.MAX_OPEN_POSITIONS ?? "5", 10),

  // Universe — symbols the agent considers
  STOCK_UNIVERSE: (process.env.STOCK_UNIVERSE ?? "AAPL,MSFT,NVDA,GOOGL,META,AMZN,TSLA,AMD").split(","),
  CRYPTO_UNIVERSE: (process.env.CRYPTO_UNIVERSE ?? "BTC/USDT,ETH/USDT,SOL/USDT").split(","),

  // Mode
  MODE: (process.env.TRADING_MODE ?? "paper") as "paper" | "live",
  ENABLED: process.env.TRADING_ENABLED !== "false",

  // Models
  CLAUDE_MODEL: process.env.CLAUDE_TRADER_MODEL ?? "claude-sonnet-4-5-20251022",

  // Storage
  GH_OWNER: process.env.GH_OWNER ?? "Tanakitsonthe",
  GH_REPO: process.env.GH_REPO ?? "claude-trader",
};

export type AssetClass = "stock" | "crypto";
