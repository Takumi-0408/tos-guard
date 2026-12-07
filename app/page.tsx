"use client";
import { useState } from "react";

type Finding = { category: string; severity: 1 | 2 | 3; quote: string; why: string; example: string; check: string };
const COLOR = { 3: "bg-red-300", 2: "bg-orange-300", 1: "bg-yellow-200" } as const;
const LABEL = { 3: "▲ 危険", 2: "● 要注意", 1: "■ 参考" } as const;

const WEIGHT = { 3: 15, 2: 6, 1: 2 } as const;

function calcScore(findings: Finding[]) {
  const total = findings.reduce((sum, f) => sum + (WEIGHT[f.severity] ?? 0), 0);
  return Math.min(100, total);
}

function scoreLabel(score: number) {
  if (score >= 50) return { text: "リスクが高め", bar: "bg-red-500" };
  if (score >= 20) return { text: "注意が必要", bar: "bg-orange-400" };
  return { text: "検出されたリスクは少なめ", bar: "bg-yellow-400" };
}

function buildParts(text: string, findings: Finding[]) {
  const spans = findings
    .map((f) => ({ f, start: text.indexOf(f.quote) }))
    .filter((s) => s.start >= 0)
    .sort((a, b) => a.start - b.start);
  const parts: { text: string; f?: Finding }[] = [];
  let pos = 0;
  for (const s of spans) {
    if (s.start < pos) continue; // 重なりは飛ばす
    if (s.start > pos) parts.push({ text: text.slice(pos, s.start) });
    parts.push({ text: s.f.quote, f: s.f });
    pos = s.start + s.f.quote.length;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos) });
  return parts;
}

export default function Home() {
  const [text, setText] = useState("");
  const [analyzed, setAnalyzed] = useState("");
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState<Record<number, boolean>>({ 3: true, 2: true, 1: true });

  async function run() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "失敗しました");
      setAnalyzed(text);
      setFindings(data.findings);
      setSummary(data.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "失敗しました");
    } finally {
      setLoading(false);
    }
  }

  const shown = findings ? findings.filter((f) => show[f.severity]) : [];
  const score = findings ? calcScore(findings) : 0;
  const label = scoreLabel(score);

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <h1 className="text-2xl font-bold">利用規約チェッカー</h1>
      <p className="text-sm text-gray-600">
        法的助言ではありません。AIによる自動判定のため、見落としや誤検出があります。
      </p>
      <textarea
        className="w-full h-48 border rounded p-3"
        placeholder="ここに利用規約を貼り付け"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button
        onClick={run}
        disabled={loading || !text.trim()}
        className="px-4 py-2 rounded bg-black text-white disabled:opacity-40"
      >
        {loading ? "解析中..." : "チェックする"}
      </button>
      {error && <p className="text-red-600">{error}</p>}

      {findings && (
        <>
          <section className="border rounded p-4 space-y-3">
  <h2 className="font-bold">要約</h2>
  <div>
    <p className="text-sm text-gray-600">リスクスコア(目安)</p>
    <p className="text-3xl font-bold">
      {score}
      <span className="text-base font-normal"> / 100　{label.text}</span>
    </p>
    <div className="h-3 w-full rounded bg-gray-200 overflow-hidden mt-1">
      <div className={`h-full ${label.bar}`} style={{ width: `${score}%` }} />
    </div>
  </div>
  <p>{summary}</p>
  <p className="text-sm">
    {LABEL[3]} {findings.filter((f) => f.severity === 3).length}件 /{" "}
    {LABEL[2]} {findings.filter((f) => f.severity === 2).length}件 /{" "}
    {LABEL[1]} {findings.filter((f) => f.severity === 1).length}件
  </p>
</section>

<div className="flex flex-wrap items-center gap-2 text-sm">
  <span className="text-gray-600">表示:</span>
  {([3, 2, 1] as const).map((s) => (
    <button
      key={s}
      onClick={() => setShow((prev) => ({ ...prev, [s]: !prev[s] }))}
      className={`flex items-center gap-1 border rounded px-2 py-1 ${show[s] ? "" : "opacity-40"}`}
    >
      <span className={`${COLOR[s]} inline-block w-4 h-4 rounded`} />
      {LABEL[s]}({findings.filter((f) => f.severity === s).length})
    </button>
  ))}
</div>

          <section className="border rounded p-4 whitespace-pre-wrap leading-7">
            {buildParts(analyzed, shown).map((p, i) =>
              p.f ? (
                <mark key={i} className={`${COLOR[p.f.severity]} rounded px-0.5`} title={p.f.why}>
                  {p.text}
                </mark>
              ) : (
                <span key={i}>{p.text}</span>
              )
            )}
          </section>

          <section className="space-y-3">
            {[...shown].sort((a, b) => b.severity - a.severity).map((f, i) => (
              <div key={i} className="border rounded p-3">
                <p className="font-bold">
                  {LABEL[f.severity]} <span className="text-sm font-normal">({f.category})</span>
                </p>
                <p className="text-sm text-gray-500 my-1">「{f.quote}」</p>
                <p>{f.why}</p>
                <p className="text-sm mt-1">例: {f.example}</p>
                <p className="text-sm">確認すること: {f.check}</p>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}