import { listDir, readFile } from "@/lib/github-store";
import Link from "next/link";

export const revalidate = 60;

export default async function JournalListPage() {
  let entries: { date: string; preview: string }[] = [];
  try {
    const files = await listDir("trader/journal");
    const mdFiles = files
      .filter((f) => f.type === "file" && f.name.endsWith(".md"))
      .sort((a, b) => b.name.localeCompare(a.name))
      .slice(0, 30);

    entries = await Promise.all(
      mdFiles.map(async (f) => {
        try {
          const content = await readFile(f.path);
          const preview = content
            .replace(/^#.*$/gm, "")
            .replace(/[*_`]/g, "")
            .trim()
            .slice(0, 120);
          return { date: f.name.replace(".md", ""), preview };
        } catch {
          return { date: f.name.replace(".md", ""), preview: "" };
        }
      })
    );
  } catch {}

  return (
    <div className="text-zinc-100">
      <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <h1 className="text-lg font-bold">📓 Trading Journal</h1>
        <p className="text-xs text-zinc-400">
          Claude เขียนเองทุก run · {entries.length} วัน
        </p>
      </header>

      {entries.length === 0 ? (
        <div className="m-4 p-8 rounded-2xl border border-dashed border-zinc-700 text-center text-zinc-500">
          <p className="text-3xl mb-2">📭</p>
          <p className="text-sm">ยังไม่มี journal — รอ agent run แรก</p>
        </div>
      ) : (
        <ul className="divide-y divide-zinc-800">
          {entries.map((e) => (
            <li key={e.date}>
              <Link
                href={`/journal/${e.date}`}
                className="block px-4 py-3 active:bg-zinc-900/50"
              >
                <p className="font-bold">{e.date}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                  {e.preview || "(empty)"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
