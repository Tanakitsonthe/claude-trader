import { CONFIG } from "@/lib/config";

export const revalidate = 30;

type Check = { name: string; ok: boolean; detail: string };

export default function SettingsPage() {
  const envChecks: Check[] = [
    {
      name: "ANTHROPIC_API_KEY",
      ok: !!process.env.ANTHROPIC_API_KEY,
      detail: process.env.ANTHROPIC_API_KEY ? "set" : "MISSING — agent ทำงานไม่ได้",
    },
    {
      name: "ALPACA_KEY_ID",
      ok: !!process.env.ALPACA_KEY_ID,
      detail: process.env.ALPACA_KEY_ID ? "set" : "MISSING — เทรด US stocks ไม่ได้",
    },
    {
      name: "ALPACA_SECRET_KEY",
      ok: !!process.env.ALPACA_SECRET_KEY,
      detail: process.env.ALPACA_SECRET_KEY ? "set" : "MISSING",
    },
    {
      name: "BINANCE_KEY",
      ok: !!process.env.BINANCE_KEY,
      detail: process.env.BINANCE_KEY ? "set" : "MISSING — เทรด crypto ไม่ได้",
    },
    {
      name: "BINANCE_SECRET",
      ok: !!process.env.BINANCE_SECRET,
      detail: process.env.BINANCE_SECRET ? "set" : "MISSING",
    },
    {
      name: "GITHUB_TOKEN",
      ok: !!process.env.GITHUB_TOKEN,
      detail: process.env.GITHUB_TOKEN ? "set" : "MISSING — journal ไม่ได้",
    },
    {
      name: "CRON_SECRET",
      ok: !!process.env.CRON_SECRET,
      detail: process.env.CRON_SECRET ? "set" : "not set (endpoint เปิด)",
    },
  ];

  return (
    <div className="text-zinc-100">
      <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <h1 className="text-lg font-bold">⚙ Settings</h1>
        <p className="text-xs text-zinc-400">Config + env check</p>
      </header>

      <div className="px-4 py-4 space-y-4">
        <section className="card p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide mb-3">
            🎛 Current config
          </h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Row label="Mode" value={CONFIG.MODE} highlight={CONFIG.MODE === "live"} />
            <Row label="Enabled" value={String(CONFIG.ENABLED)} />
            <Row label="Max position" value={`$${CONFIG.MAX_POSITION_USD}`} />
            <Row label="Max daily loss" value={`$${CONFIG.MAX_DAILY_LOSS_USD}`} />
            <Row label="Max open" value={`${CONFIG.MAX_OPEN_POSITIONS}`} />
            <Row label="Model" value={CONFIG.CLAUDE_MODEL.replace("claude-", "").slice(0, 18)} />
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide mb-3">
            📋 Universe
          </h2>
          <div className="space-y-2 text-sm">
            <div>
              <p className="text-[11px] text-zinc-400">Stocks</p>
              <p className="font-mono text-xs">{CONFIG.STOCK_UNIVERSE.join(", ")}</p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-400">Crypto</p>
              <p className="font-mono text-xs">{CONFIG.CRYPTO_UNIVERSE.join(", ")}</p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wide mb-2 px-1">
            🔐 Env vars
          </h2>
          <ul className="card divide-y divide-zinc-800">
            {envChecks.map((c) => (
              <li key={c.name} className="px-4 py-2.5 flex items-center gap-3">
                <span className="text-base">{c.ok ? "✅" : "❌"}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-mono">{c.name}</p>
                  <p className="text-[11px] text-zinc-500">{c.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-[10px] text-zinc-500 text-center pt-2 pb-8">
          แก้ env vars บน Vercel project → Settings → Environment Variables
        </p>
      </div>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`font-bold ${highlight ? "text-red-400" : ""}`}>{value}</p>
    </div>
  );
}
