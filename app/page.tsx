"use client";
import { useEffect, useState } from "react";

type Finding = { id: number; category: string; severity: 1 | 2 | 3; quote: string; why: string; example: string; check: string };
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

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-4", "ring-blue-500");
  setTimeout(() => el.classList.remove("ring-4", "ring-blue-500"), 1500);
}

type HistoryItem = {
  id: string;
  savedAt: string;
  title: string;
  text: string;
  perspective: string;
  findings: Finding[];
  summary: string;
};

const HISTORY_KEY = "tos-guard-history";
const PERSPECTIVE_LABEL: Record<string, string> = {
  individual: "一般の利用者",
  creator: "クリエイター",
  business: "事業者",
};

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // 保存できなくても、アプリは動き続ける
  }
}

const SAMPLE_TEXT = `第1条（適用）
本規約は、利用者と当社との間の本サービスの利用に関する一切の関係に適用されます。

第2条（料金と自動更新）
1. 有料プランの利用期間は1か月とし、利用者が期間満了の24時間前までに解約手続きを行わない限り、同一条件で自動的に更新されます。
2. 支払済みの利用料金は、理由の如何を問わず返金しません。

第3条（投稿コンテンツ）
利用者が本サービスに投稿したコンテンツの著作権その他一切の権利は、投稿と同時に当社に無償で譲渡されるものとし、利用者は著作者人格権を行使しません。

第4条（コンテンツの利用）
当社は、利用者の投稿内容を、サービスの改善および機械学習・AIモデルの学習のために、利用者への通知なく利用できるものとします。

第5条（アカウントの停止）
当社は、利用者が本規約に違反したと当社が判断した場合、事前の通知および理由の開示なく、アカウントを停止または削除できるものとします。

第6条（免責）
当社は、本サービスの利用により利用者に生じたいかなる損害についても、一切の責任を負いません。

第7条（規約の変更）
当社は、いつでも本規約を変更できるものとし、変更後に利用者が本サービスを利用した場合、変更後の規約に同意したものとみなします。

第8条（準拠法・管轄）
本規約は日本法に準拠し、本サービスに関する一切の紛争については、当社の本店所在地を管轄する裁判所を専属的合意管轄とします。`;

export default function Home() {
  const [text, setText] = useState("");
  const [analyzed, setAnalyzed] = useState("");
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState<Record<number, boolean>>({ 3: true, 2: true, 1: true });
  const [perspective, setPerspective] = useState("individual");
  const [history, setHistory] = useState<HistoryItem[]>([]);
useEffect(() => {
  setHistory(loadHistory());
}, []);

  async function run() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, perspective }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "失敗しました");
      const newFindings: Finding[] = data.findings.map((f: Omit<Finding, "id">, i: number) => ({ ...f, id: i }));
setAnalyzed(text);
setFindings(newFindings);
setSummary(data.summary);

const item: HistoryItem = {
  id: String(Date.now()),
  savedAt: new Date().toLocaleString("ja-JP"),
  title: text.replace(/\s+/g, " ").slice(0, 24),
  text,
  perspective,
  findings: newFindings,
  summary: data.summary,
};
const next = [item, ...history].slice(0, 20); // 新しい順に、最大20件
setHistory(next);
saveHistory(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "失敗しました");
    } finally {
      setLoading(false);
    }
  }

  function openHistory(item: HistoryItem) {
  setText(item.text);
  setAnalyzed(item.text);
  setFindings(item.findings);
  setSummary(item.summary);
  setPerspective(item.perspective);
  setError("");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteHistory(id: string) {
  const next = history.filter((h) => h.id !== id);
  setHistory(next);
  saveHistory(next);
}

function clearHistory() {
  setHistory([]);
  saveHistory([]);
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
      <label className="flex items-center gap-2 text-sm">
  あなたの立場:
  <select
    value={perspective}
    onChange={(e) => setPerspective(e.target.value)}
    className="border rounded px-2 py-1"
  >
    <option value="individual">一般の利用者</option>
    <option value="creator">クリエイター(投稿・制作する人)</option>
    <option value="business">事業者(サービスを導入する人)</option>
  </select>
</label>
      <div className="flex gap-2">
  <button
    onClick={run}
    disabled={loading || !text.trim()}
    className="px-4 py-2 rounded bg-black text-white disabled:opacity-40"
  >
    {loading ? "解析中..." : "チェックする"}
  </button>
  <button
    type="button"
    onClick={() => setText(SAMPLE_TEXT)}
    disabled={loading}
    className="px-4 py-2 rounded border disabled:opacity-40"
  >
    例を入れる
  </button>
</div>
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
                <mark
                  key={i}
                  id={`mark-${p.f.id}`}
                  onClick={() => scrollToId(`card-${p.f!.id}`)}
                  className={`${COLOR[p.f.severity]} rounded px-0.5 cursor-pointer`}
                  title={p.f.why}
                >
                  {p.text}
                </mark>
              ) : (
                <span key={i}>{p.text}</span>
              )
            )}
          </section>

          <section className="space-y-3">
            {[...shown].sort((a, b) => b.severity - a.severity).map((f, i) => (
              <div
                key={i}
                id={`card-${f.id}`}
                onClick={() => scrollToId(`mark-${f.id}`)}
                className="border rounded p-3 cursor-pointer"
              >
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

      {history.length > 0 && (
  <section className="border rounded p-4 space-y-2">
    <div className="flex items-center justify-between">
      <h2 className="font-bold">履歴(このブラウザに保存)</h2>
      <button onClick={clearHistory} className="text-sm text-red-600 underline">
        すべて削除
      </button>
    </div>
    {history.map((h) => (
      <div key={h.id} className="flex items-center justify-between gap-2 border rounded p-2 text-sm">
        <div>
          <p className="font-bold">{h.title}…</p>
          <p className="text-gray-500">
            {h.savedAt}・{PERSPECTIVE_LABEL[h.perspective] ?? ""}・危険{" "}
            {h.findings.filter((f) => f.severity === 3).length}件
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button onClick={() => openHistory(h)} className="px-2 py-1 border rounded">
            開く
          </button>
          <button onClick={() => deleteHistory(h.id)} className="px-2 py-1 border rounded text-red-600">
            削除
          </button>
        </div>
      </div>
    ))}
  </section>
)}
    </main>
  );
}