import { readFile } from "@/lib/github-store";
import Link from "next/link";

export const revalidate = 60;

export default async function JournalDayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  let content: string | null = null;
  let error: string | null = null;

  try {
    content = await readFile(`trader/journal/${date}.md`);
  } catch (e) {
    error = e instanceof Error ? e.message : "unknown";
  }

  return (
    <div className="text-zinc-100">
      <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3 flex items-center gap-3">
        <Link href="/journal" className="text-blue-400">
          ←
        </Link>
        <h1 className="text-base font-bold">📓 {date}</h1>
      </header>

      <div className="px-5 py-4">
        {error && (
          <div className="card p-3 text-xs text-red-400">{error}</div>
        )}
        {content && (
          <pre className="whitespace-pre-wrap text-sm leading-relaxed font-mono text-zinc-200">
            {content}
          </pre>
        )}
      </div>
    </div>
  );
}
