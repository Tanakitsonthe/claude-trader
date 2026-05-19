import { getAccount, getPositions } from "@/lib/alpaca";
import { getBinanceAccount, get24hTicker } from "@/lib/binance";
import { CONFIG } from "@/lib/config";

export const revalidate = 30;

async function fetchAlpaca() {
  try {
    const [account, positions] = await Promise.all([getAccount(), getPositions()]);
    return { account, positions, error: null };
  } catch (e) {
    return {
      account: null,
      positions: null,
      error: e instanceof Error ? e.message : "unknown",
    };
  }
}

async function fetchBinance() {
  try {
    const account = await getBinanceAccount();
    const nonzero = account.balances.filter(
      (b) => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0
    );
    // Get prices for non-stablecoins
    const prices = await Promise.all(
      nonzero
        .filter((b) => b.asset !== "USDT" && b.asset !== "BUSD")
        .map(async (b) => {
          try {
            const t = await get24hTicker(`${b.asset}/USDT`);
            return [b.asset, parseFloat(t.lastPrice)] as const;
          } catch {
            return [b.asset, 0] as const;
          }
        })
    );
    const priceMap: Record<string, number> = Object.fromEntries(prices);
    return { balances: nonzero, priceMap, error: null as string | null };
  } catch (e) {
    return {
      balances: [] as Awaited<ReturnType<typeof getBinanceAccount>>["balances"],
      priceMap: {} as Record<string, number>,
      error: e instanceof Error ? e.message : "unknown",
    };
  }
}

export default async function PositionsPage() {
  const [alpaca, binance] = await Promise.all([fetchAlpaca(), fetchBinance()]);

  return (
    <div className="text-zinc-100">
      <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <h1 className="text-lg font-bold">💼 Positions</h1>
        <p className="text-xs text-zinc-400">
          {CONFIG.MODE === "paper" ? "Paper trading" : "Live"}
        </p>
      </header>

      <div className="px-4 py-4 space-y-5">
        {/* Alpaca */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-400 tracking-wide uppercase mb-2 px-1">
            🇺🇸 US Stocks (Alpaca)
          </h2>
          {alpaca.error ? (
            <div className="card p-3 text-xs text-red-400">{alpaca.error}</div>
          ) : alpaca.account ? (
            <>
              <div className="card p-4 mb-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <Stat label="Equity" value={`$${parseFloat(alpaca.account.equity).toFixed(2)}`} />
                  <Stat label="Cash" value={`$${parseFloat(alpaca.account.cash).toFixed(2)}`} />
                  <Stat label="Buying power" value={`$${parseFloat(alpaca.account.buying_power).toFixed(2)}`} />
                  <Stat label="Portfolio" value={`$${parseFloat(alpaca.account.portfolio_value).toFixed(2)}`} />
                </div>
              </div>
              {alpaca.positions && alpaca.positions.length > 0 ? (
                <ul className="card divide-y divide-zinc-800">
                  {alpaca.positions.map((p) => {
                    const plPct = parseFloat(p.unrealized_plpc) * 100;
                    const positive = plPct >= 0;
                    return (
                      <li key={p.symbol} className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="font-bold">{p.symbol}</p>
                          <p className="text-[11px] text-zinc-400">
                            {p.qty} @ ${parseFloat(p.avg_entry_price).toFixed(2)} → ${parseFloat(p.current_price).toFixed(2)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular">${parseFloat(p.market_value).toFixed(2)}</p>
                          <p className={`text-[11px] tabular ${positive ? "text-emerald-400" : "text-rose-400"}`}>
                            {positive ? "+" : ""}${parseFloat(p.unrealized_pl).toFixed(2)} ({plPct.toFixed(2)}%)
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500 text-center py-4">ไม่มี position ใน Alpaca</p>
              )}
            </>
          ) : (
            <div className="card p-3 text-xs text-zinc-500">Alpaca ไม่ได้ตั้งค่า</div>
          )}
        </section>

        {/* Binance */}
        <section>
          <h2 className="text-xs font-semibold text-zinc-400 tracking-wide uppercase mb-2 px-1">
            ₿ Crypto (Binance)
          </h2>
          {binance.error ? (
            <div className="card p-3 text-xs text-red-400">{binance.error}</div>
          ) : binance.balances.length > 0 ? (
            <ul className="card divide-y divide-zinc-800">
              {binance.balances.map((b) => {
                const total = parseFloat(b.free) + parseFloat(b.locked);
                const price = binance.priceMap[b.asset] ?? (b.asset === "USDT" ? 1 : 0);
                const usd = total * price;
                return (
                  <li key={b.asset} className="px-4 py-3 flex items-center justify-between">
                    <div>
                      <p className="font-bold">{b.asset}</p>
                      <p className="text-[11px] text-zinc-400">
                        {total.toFixed(6)} {b.asset}
                      </p>
                    </div>
                    {price > 0 && (
                      <p className="font-bold tabular">${usd.toFixed(2)}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-zinc-500 text-center py-4">ไม่มี holding ใน Binance</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="font-bold tabular">{value}</p>
    </div>
  );
}
