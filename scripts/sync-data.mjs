#!/usr/bin/env node
// Refreshes the offline copy in ./data from the toolkit page (https://toolkit.weissflow.dev), the single source of truth.
// The server reads the page's site directly at start-up; ./data is only used when that can't be reached.
//
// Usage:
//   npm run sync                      download data.json, atlas.json, terms.json, tokens.json, reviews.json from https://toolkit.weissflow.dev
//   npm run sync -- <folder>          copy them from a local clone of team-ai-toolkit instead
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE = process.env.TOOLKIT_DATA_URL && process.env.TOOLKIT_DATA_URL !== "off"
  ? process.env.TOOLKIT_DATA_URL
  : "https://toolkit.weissflow.dev";
const FILES = {
  "data.json": (d) => Array.isArray(d?.tools) && d.tools.length > 0,
  "atlas.json": (d) => Array.isArray(d?.items) && Array.isArray(d?.cats),
  "terms.json": (d) => Array.isArray(d?.terms) && Array.isArray(d?.meta?.cats),
  "tokens.json": (d) => !!d?.date && Object.keys(d?.tools || {}).length > 0,
  "reviews.json": (d) => Array.isArray(d?.reviews),
};
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const folder = process.argv[2];

async function get(file) {
  if (folder) return JSON.parse(readFileSync(join(folder, file), "utf8"));
  const r = await fetch(`${SOURCE.replace(/\/+$/, "")}/${file}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
  return r.json();
}

// Read and check them all first, so a bad file never leaves ./data half-updated.
const got = {};
for (const [file, ok] of Object.entries(FILES)) {
  const d = await get(file);
  if (!ok(d)) throw new Error(`${file} 형식이 예상과 달라요. 아무것도 바꾸지 않았어요.`);
  got[file] = d;
}
mkdirSync(out, { recursive: true });
for (const [file, d] of Object.entries(got)) writeFileSync(join(out, file), JSON.stringify(d));
console.log(
  `${folder || SOURCE}에서 기본 데이터를 맞췄어요: 도구 ${got["data.json"].tools.length}개, 용어 ${got["terms.json"].terms.length}개, 패턴 ${got["atlas.json"].items.length}개 (데이터 날짜 ${got["data.json"].updated || "?"}).`
);
