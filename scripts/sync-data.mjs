#!/usr/bin/env node
// Copies the toolkit page's data into ./data so the MCP server reads the same content as the page.
// Usage: node scripts/sync-data.mjs <toolkit folder>
//   <toolkit folder> holds the page source: data.json, atlas.json, app.js
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const src = process.argv[2];
if (!src) {
  console.error("사용법: node scripts/sync-data.mjs <툴킷 페이지 폴더>");
  process.exit(1);
}
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
mkdirSync(out, { recursive: true });

// 1) data.json and atlas.json are copied as they are.
const data = JSON.parse(readFileSync(join(src, "data.json"), "utf8"));
const atlas = JSON.parse(readFileSync(join(src, "atlas.json"), "utf8"));
if (!Array.isArray(data.tools) || !Array.isArray(atlas.items)) throw new Error("data.json 또는 atlas.json 형식이 예상과 달라요");
writeFileSync(join(out, "data.json"), JSON.stringify(data));
writeFileSync(join(out, "atlas.json"), JSON.stringify(atlas));

// 2) The glossary lives as constants at the top of app.js (before the first DOM helper).
//    Only that constant block is evaluated, in an empty sandbox with no access to Node.
const app = readFileSync(join(src, "app.js"), "utf8");
const start = app.indexOf("const CATS=");
const end = app.indexOf("const $=");
if (start < 0 || end < 0 || end < start) throw new Error("app.js에서 용어 상수 구간을 찾지 못했어요");
const block = app.slice(start, end);
const C = vm.runInNewContext(
  `(function(){${block};return {CATS,KINDS,TIERS,LAYERS,ATLAS,TERMS,MOTION,CORE,LAYOUT,TRANS,TEXTFX,SAFETY,DIAG};})()`,
  Object.create(null),
  { timeout: 1000 }
);
const ro = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c < 0 || c > 11171 || c % 28 === 0 || c % 28 === 8 ? "로" : "으로"; };
const post = (n) => (data.posts || [])[n - 1]?.u || "";
const terms = [];
const add = (o) => terms.push({ ...o, atlas: C.ATLAS[o.key] || "" });

for (const g of C.TERMS) {
  const group = g.t.replace(/ \d+$/, "");
  for (const r of g.rows) add({ key: r[0], name: r[0], group, meaning: r[1], extra: `${g.cols[2]}: ${r[2]}`, prompt: g.ask(r), post: post(g.p) });
}
for (const [en, ko, w, dk] of C.LAYOUT) add({ key: dk || en, name: `${ko} (${en})`, group: "화면 배치", meaning: w, prompt: `이 페이지 배치를 ${ko}(${en}) 방식으로 잡아 줘. ${w}.`, post: post(25) });
for (const [en, ko, w, dk] of C.TRANS) add({ key: dk || en, name: `${ko} (${en})`, group: "화면 전환", meaning: w, prompt: `이 화면으로 넘어갈 때 ${ko}(${en}) 전환을 써 줘. ${w}.`, post: post(29) });
for (const [en, ko, w, dk] of C.TEXTFX) add({ key: dk || en, name: `${ko} (${en})`, group: "글자 등장", meaning: w, prompt: `이 제목이 나타날 때 ${ko}(${en}) 효과를 넣어 줘. ${w}.`, post: post(28) });
for (const [k, en, d] of C.CORE) add({ key: k, name: `${k} (${en})`, group: "자주 쓰는 화면", meaning: d, prompt: `이 화면에 ${k}(${en})를 넣어 줘.` });
for (const [g, names] of C.MOTION) for (const n of names) add({ key: n, name: n, group: `앱 속 모션 · ${g}`, meaning: "", prompt: `이 화면에 ${n} 모션을 넣어 줘.`, post: post(18) });
for (const [n, w] of C.DIAG) add({ key: n, name: n, group: "정리 그림", meaning: w, prompt: `이 내용을 ${n}${ro(n)} 그려 줘.`, post: post(15) });
for (const [ko, en, m, ask, rel] of C.SAFETY) add({ key: en, name: `${ko} (${en})`, group: "개발 안전 용어", meaning: m, prompt: ask, tools: rel, post: post(19) });

const meta = { cats: C.CATS.map(([id, l]) => ({ id, l })), kinds: C.KINDS, tiers: C.TIERS, layers: C.LAYERS.map(([id, l, d]) => ({ id, l, d })) };
writeFileSync(join(out, "terms.json"), JSON.stringify({ meta, terms }));
console.log(`도구 ${data.tools.length}개, 용어 ${terms.length}개, 패턴 ${atlas.items.length}개를 data/에 담았어요 (데이터 날짜 ${data.updated}).`);
