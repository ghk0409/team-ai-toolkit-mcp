#!/usr/bin/env node
// node check.mjs                          prints the team toolkit's screen checklist (same source as the site and the MCP)
// node check.mjs contrast "#777/#fff" …   contrast of text colour / background colour
const [mode, ...pairs] = process.argv.slice(2);

if (mode === "contrast") {
  const rgb = (h) => {
    const x = h.trim().replace(/^#/, "");
    const f = x.length === 3 ? [...x].map((c) => c + c).join("") : x;
    if (!/^[0-9a-f]{6}$/i.test(f)) throw new Error(`#rrggbb로 적어 주세요: ${h}`);
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
  };
  const lum = (h) => rgb(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  if (!pairs.length) { console.error('짝을 넣어 주세요. 예: check.mjs contrast "#777777/#ffffff"'); process.exit(1); }
  for (const p of pairs) {
    try {
      const [a, b] = p.split("/").map(lum);
      const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      // Round down, so 4.499 never reads as 4.5.
      console.log(`${p} ${(Math.floor(r * 100) / 100).toFixed(2)} ${r >= 4.5 ? "충분" : r >= 3 ? "모자람 (24px 이상 큰 글자와 아이콘만 가능)" : "모자람"}`);
    } catch (e) { console.log(`${p} ${e.message}`); process.exitCode = 1; }
  }
} else {
  const url = `${process.env.TOOLKIT_DATA_URL || "https://toolkit.weissflow.dev"}/terms.json`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { meta, terms } = await res.json();
    for (const g of meta.checks?.["화면 점검"] || ["화면 상태", "화면 디테일 다듬기"]) {
      console.log(`## ${g}`);
      for (const t of terms) if (t.group === g) console.log(`- ${t.name}: ${t.meaning}`);
    }
  } catch (e) {
    console.error(`점검표를 못 읽었어요 (${e.message}). 인터넷 연결을 확인하거나 팀 툴킷 MCP의 search_terms를 써 주세요.`);
    process.exit(1);
  }
}
