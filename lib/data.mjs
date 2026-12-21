// Loads the toolkit data. Order: remote copy on GitHub (TOOLKIT_DATA_URL, or the default below) -> TOOLKIT_DATA_DIR -> bundled ./data
// Set TOOLKIT_DATA_URL=off to use only local data.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const FILES = ["data.json", "terms.json", "atlas.json"];
const DEFAULT_URL = "https://raw.githubusercontent.com/ghk0409/team-ai-toolkit-mcp/main/data";
const bundled = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

async function fromUrl(base) {
  if (!/^https:\/\//.test(base)) throw new Error("TOOLKIT_DATA_URL은 https 주소여야 해요");
  const b = base.replace(/\/+$/, "");
  const out = [];
  for (const f of FILES) {
    const r = await fetch(`${b}/${f}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
    out.push(await r.json());
  }
  return out;
}
const fromDir = (dir) => FILES.map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));

let cache = null;
export async function loadData() {
  if (cache) return cache;
  let parts, source, warning = "";
  const url = process.env.TOOLKIT_DATA_URL ?? (process.env.TOOLKIT_DATA_DIR ? "" : DEFAULT_URL);
  if (url && url !== "off") {
    try {
      parts = await fromUrl(url);
      source = url;
    } catch (e) {
      // Offline or GitHub unreachable: fall back quietly unless the user set the URL on purpose.
      if (process.env.TOOLKIT_DATA_URL) warning = `원격 데이터를 못 읽어서 내장 데이터를 썼어요 (${e.message}).`;
    }
  }
  if (!parts) {
    const dir = process.env.TOOLKIT_DATA_DIR || bundled;
    parts = fromDir(dir);
    source = dir === bundled ? "bundled" : dir;
  }
  const [data, terms, atlas] = parts;
  if (!Array.isArray(data?.tools) || !Array.isArray(terms?.terms) || !Array.isArray(atlas?.items)) throw new Error("툴킷 데이터 형식이 예상과 달라요");
  cache = { data, terms, atlas, source, warning };
  return cache;
}
