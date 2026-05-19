import { readJsonl } from "@/lib/github-store";
import type { JournalEntry } from "@/lib/types";
import RunTrigger from "./RunTrigger";

export const revalidate = 30;

export default async function RunsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const runs = await readJsonl<JournalEntry>(`trader/runs/${today}.jsonl`);
  const sorted = [...runs].reverse();

  const totalCost = runs.reduce((s, r) => s + r.cost_usd, 0);

  return (
    <div className="text-zinc-100">
      <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <h1 className="text-lg font-bold">⚙️ Runs · {today}</h1>
        <p className="text-xs text-zinc-400">
          {runs.length} runs · cost วันนี้ ${totalCost.toFixed(4)}
        </p>
      </header>

      <div className="px-4 py-4">
        <RunTrigger />
      </div>

      {sorted.length === 0 ? (
        <div className="m-4 p-8 rounded-2xl border border-dashed border-zinc-700 text-center text-zinc-500">
          <p className="text-3xl mb-2">⚙️</p>
          <p className="text-sm">ยังไม่มี run วันนี้</p>
          <p className="text-[11px] mt-1">รอ cron หรือ trigger เอง</p>
        </div>
      ) : (
        <ul className="px-4 space-y-2 pb-8">
          {sorted.map((r) => (
            <li key={r.run_id} className="card p-3">
              <div className="flex items-center justify-between mb-1">
                <p className="font-bold text-sm">{r.run_id}</p>
                <p className="text-[10px] text-zinc-500 tabular">
                  {r.ts.slice(11, 19)}
                </p>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {r.market_summary}
              </p>
              <div className="flex items-center gap-3 mt-2 text-[11px] text-zinc-500">
                <span>🧠 {r.decisions.length} decisions</span>
                <span>📤 {r.orders_placed.length} orders</span>
                <span>💸 ${r.cost_usd.toFixed(4)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
