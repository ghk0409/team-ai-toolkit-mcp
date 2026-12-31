// Loads the toolkit data.
// The single source of truth is the toolkit page (https://toolkit.weissflow.dev, built from ghk0409/team-ai-toolkit):
// each file is read from the page's site first, so the repository itself can stay private,
// and any file that can't be read falls back to the copy installed with this package.
//   TOOLKIT_DATA_URL  another https base URL to read from, or "off" to use only local data
//   TOOLKIT_DATA_DIR  a local folder with data.json, atlas.json, terms.json, tokens.json, reviews.json to use instead (no remote reads unless TOOLKIT_DATA_URL is also set)
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_URL = "https://toolkit.weissflow.dev";
const bundled = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

const CHECK = {
  "data.json": (d) => Array.isArray(d?.tools) && d.tools.length > 0,
  "atlas.json": (d) => Array.isArray(d?.items) && Array.isArray(d?.cats),
  "terms.json": (d) => Array.isArray(d?.terms) && Array.isArray(d?.meta?.cats),
  "tokens.json": (d) => !!d?.date && typeof d?.tools === "object",
  "reviews.json": (d) => Array.isArray(d?.reviews),
};

const OPTIONAL = { "tokens.json": { tools: {} }, "reviews.json": { reviews: [] } };

async function fromUrl(base, file) {
  if (!/^https:\/\//.test(base)) throw new Error("TOOLKIT_DATA_URL은 https 주소여야 해요");
  const r = await fetch(`${base.replace(/\/+$/, "")}/${file}`, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
  const d = await r.json();
  if (!CHECK[file](d)) throw new Error(`${file}: 형식이 예상과 달라요`);
  return d;
}
function fromDir(dir, file) {
  const d = JSON.parse(readFileSync(join(dir, file), "utf8"));
  if (!CHECK[file](d)) throw new Error(`${join(dir, file)}: 형식이 예상과 달라요`);
  return d;
}

let cache = null;
export async function loadData() {
  if (cache) return cache;
  const url = process.env.TOOLKIT_DATA_URL ?? (process.env.TOOLKIT_DATA_DIR ? "" : DEFAULT_URL);
  const dir = process.env.TOOLKIT_DATA_DIR || bundled;
  const sources = {};
  const failed = [];
  const read = async (file) => {
    if (url && url !== "off") {
      try {
        const d = await fromUrl(url, file);
        sources[file] = url;
        return d;
      } catch (e) {
        failed.push(e.message);
      }
    }
    sources[file] = dir === bundled ? "bundled" : dir;
    return fromDir(dir, file);
  };
  const [data, atlas, terms, tokens, reviews] = await Promise.all(["data.json", "atlas.json", "terms.json", "tokens.json", "reviews.json"].map((f) =>
    OPTIONAL[f] ? read(f).catch(() => OPTIONAL[f]) : read(f))); // 토큰 숫자와 후기는 없어도 나머지는 답할 수 있어요
  // Say so whenever a remote read failed, since the local copy can be missing recent tools. TOOLKIT_DATA_URL=off never tries, so it stays quiet.
  const asOf = sources["data.json"] !== url && data.updated ? ` (도구 데이터 날짜 ${data.updated})` : "";
  const warning = failed.length
    ? `최신 데이터를 못 읽어서 예비 데이터로 답했어요${asOf}. 최근에 추가된 내용이 빠졌을 수 있어요. MCP를 다시 연결하면 최신 데이터를 다시 읽어요. 못 읽은 이유: ${[...new Set(failed)].join("; ")}`
    : "";
  cache = { data, terms, atlas, tokens, reviews, sources, warning };
  return cache;
}
