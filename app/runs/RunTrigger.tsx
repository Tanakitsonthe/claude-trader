"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Result = {
  ok?: boolean;
  run_id?: string;
  decisions?: number;
  orders?: number;
  cost?: number;
  summary?: string;
  error?: string;
};

export default function RunTrigger() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function trigger() {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch("/api/agent/run", { method: "POST" });
      const data = (await res.json()) as Result;
      setResult(data);
      router.refresh();
    } catch (e) {
      setResult({ error: e instanceof Error ? e.message : "unknown" });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="card p-4 mb-4">
      <div className="flex items-center gap-3 mb-3">
        <span className="text-2xl">🤖</span>
        <div className="flex-1">
          <p className="text-sm font-semibold">Trigger agent run ตอนนี้</p>
          <p className="text-[11px] text-zinc-400">
            วิจัย → ตัดสิน → trade → จด journal
          </p>
        </div>
      </div>
      <button
        onClick={trigger}
        disabled={running}
        className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-semibold disabled:opacity-50 active:scale-[0.98] transition-transform"
      >
        {running ? "กำลังรัน..." : "▶ Run agent"}
      </button>

      {result && (
        <div className="mt-3 p-3 rounded-xl bg-zinc-900 text-xs">
          {result.error ? (
            <p className="text-red-400">⚠ {result.error}</p>
          ) : (
            <>
              <p className="font-bold text-emerald-400">✓ {result.run_id}</p>
              <p className="text-zinc-300 mt-1 leading-relaxed">
                {result.summary}
              </p>
              <p className="text-zinc-500 mt-1.5">
                {result.decisions} decisions · {result.orders} orders · ${result.cost?.toFixed(4)}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
