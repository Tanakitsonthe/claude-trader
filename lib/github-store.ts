// Store journal entries + state to GitHub repo (no DB needed)

const API = "https://api.github.com";

function repoInfo() {
  return {
    owner: process.env.GH_OWNER ?? "Tanakitsonthe",
    repo: process.env.GH_REPO ?? "claude-trader",
    token: process.env.GITHUB_TOKEN,
  };
}

function headers() {
  const { token } = repoInfo();
  if (!token) throw new Error("GITHUB_TOKEN missing");
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

export type GitHubFile = {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
  sha: string;
};

export async function listDir(path: string): Promise<GitHubFile[]> {
  const { owner, repo } = repoInfo();
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, {
    headers: headers(),
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    if (res.status === 404) return [];
    throw new Error(`GitHub list ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data.map((f: GitHubFile) => f);
}

export async function readFile(path: string): Promise<string> {
  const { owner, repo } = repoInfo();
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, {
    headers: headers(),
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error(`GitHub read ${res.status}: ${path}`);
  const data = await res.json();
  return Buffer.from(data.content, "base64").toString("utf-8");
}

async function getSha(path: string): Promise<string | null> {
  const { owner, repo } = repoInfo();
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.sha ?? null;
}

export async function writeFile(path: string, content: string, message: string): Promise<void> {
  const { owner, repo } = repoInfo();
  const sha = await getSha(path);
  const body: Record<string, string> = {
    message,
    content: Buffer.from(content, "utf-8").toString("base64"),
  };
  if (sha) body.sha = sha;
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GitHub write ${res.status}: ${await res.text()}`);
}

export async function appendJsonl(path: string, line: object, message: string): Promise<void> {
  let existing = "";
  try {
    existing = await readFile(path);
  } catch {}
  const next = (existing && !existing.endsWith("\n") ? existing + "\n" : existing) + JSON.stringify(line) + "\n";
  await writeFile(path, next, message);
}

export async function readJsonl<T>(path: string): Promise<T[]> {
  try {
    const raw = await readFile(path);
    return raw
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l) as T);
  } catch {
    return [];
  }
}

export async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path)) as T;
  } catch {
    return null;
  }
}

export async function writeJson(path: string, data: unknown, message: string): Promise<void> {
  await writeFile(path, JSON.stringify(data, null, 2) + "\n", message);
}
