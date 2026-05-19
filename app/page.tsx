import { readJson, listDir, readJsonl } from "@/lib/github-store";
import { CONFIG } from "@/lib/config";
import type { JournalEntry, RiskState } from "@/lib/types";
import Link from "next/link";

export const revalidate = 60;

type LatestState = {
  last_run: string;
  last_run_id: string;
  last_decisions: number;
  last_orders: number;
  mode: "paper" | "live";
};

async function getLatestRun(): Promise<JournalEntry | null> {
  const today = new Date().toISOString().slice(0, 10);
  const runs = await readJsonl<JournalEntry>(`trader/runs/${today}.jsonl`);
  return runs[runs.length - 1] ?? null;
}

function fmtTimeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 60000;
  if (diff < 1) return "เมื่อกี้";
  if (diff < 60) return `${Math.floor(diff)} นาทีก่อน`;
  if (diff < 1440) return `${Math.floor(diff / 60)} ชม.ก่อน`;
  return `${Math.floor(diff / 1440)} วันก่อน`;
}

export default async function Dashboard() {
  const [latest, latestRun, risk] = await Promise.all([
    readJson<LatestState>("trader/state/latest.json"),
    getLatestRun(),
    readJson<RiskState>("trader/risk/today.json"),
  ]);

  return (
    <div className="text-zinc-100">
      <header className="px-5 pt-8 pb-4">
        <p className="text-xs font-medium text-zinc-400 tracking-wide uppercase">
          {CONFIG.MODE === "paper" ? "🧪 Paper Trading" : "💰 LIVE Trading"}
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight">
          Claude{" "}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            Trader
          </span>
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          AI ทำงานเอง 24/7 · วิจัย → ตัดสิน → trade → จด journal
        </p>
      </header>

      {/* Status row */}
      <section className="mx-5 grid grid-cols-2 gap-3">
        <StatCard
          label="Run ล่าสุด"
          value={latest ? fmtTimeAgo(latest.last_run) : "ยังไม่ได้รัน"}
          icon="🕒"
        />
        <StatCard
          label="Mode"
          value={CONFIG.MODE === "paper" ? "Paper" : "Live"}
          icon={CONFIG.MODE === "paper" ? "🧪" : "💰"}
        />
        <StatCard
          label="Open positions"
          value={`${risk?.open_positions ?? 0} / ${CONFIG.MAX_OPEN_POSITIONS}`}
          icon="💼"
        />
        <StatCard
          label="Daily loss cap"
          value={`$${risk?.daily_loss_usd?.toFixed(2) ?? "0.00"} / $${CONFIG.MAX_DAILY_LOSS_USD}`}
          icon="🛡️"
        />
      </section>

      {/* Risk banner */}
      {risk?.blocked && (
        <section className="mx-5 mt-4">
          <div className="card p-3 border border-red-900/60 bg-red-950/30">
            <p className="text-xs font-bold text-red-300 mb-1">⚠ Trading blocked</p>
            <p className="text-sm">{risk.reason ?? "Manual block"}</p>
          </div>
        </section>
      )}

      {/* Last decisions */}
      {latestRun && (
        <section className="mx-5 mt-6">
          <h2 className="text-xs font-semibold text-zinc-400 tracking-wide uppercase mb-2">
            🧠 Decisions ล่าสุด ({latestRun.decisions.length})
          </h2>
          <div className="card p-3 mb-2">
            <p className="text-[11px] text-zinc-400 mb-1">Market read</p>
            <p className="text-sm leading-relaxed">{latestRun.market_summary}</p>
          </div>
          <ul className="space-y-2">
            {latestRun.decisions.map((d, i) => (
              <li key={i} className="card p-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-sm">
                    <span className={
                      d.action === "buy" ? "text-emerald-400"
                      : d.action === "sell" ? "text-rose-400"
                      : "text-zinc-400"
                    }>
                      {d.action.toUpperCase()}
                    </span>{" "}
                    {d.symbol}
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-zinc-400">${d.notional_usd}</span>
                    <span className="text-amber-400">
                      {"⭐".repeat(d.conviction)}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">{d.thesis}</p>
                <p className="text-[10px] text-zinc-500 mt-1.5">
                  ❌ {d.invalidation}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quick actions */}
      <section className="mx-5 mt-6">
        <h2 className="text-xs font-semibold text-zinc-400 tracking-wide uppercase mb-2">
          ทางลัด
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <QuickTile href="/journal" icon="📓" label="Journal" />
          <QuickTile href="/positions" icon="💼" label="Positions" />
          <QuickTile href="/runs" icon="⚙️" label="Run logs" />
        </div>
      </section>

      <p className="mt-10 px-5 pb-4 text-center text-[10px] text-zinc-500">
        Claude Trader · {CONFIG.CLAUDE_MODEL} · powered by Anthropic
      </p>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="card p-3.5">
      <div className="flex items-start justify-between mb-1">
        <span className="text-xl">{icon}</span>
      </div>
      <p className="text-xl font-bold tabular mt-1.5">{value}</p>
      <p className="text-[11px] text-zinc-400 mt-0.5">{label}</p>
    </div>
  );
}

function QuickTile({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <Link href={href} className="card p-3 flex flex-col items-center text-center active:scale-95 transition-transform">
      <span className="text-xl">{icon}</span>
      <span className="text-[11px] font-medium mt-1.5">{label}</span>
    </Link>
  );
}
