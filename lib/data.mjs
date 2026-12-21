// Loads the toolkit data.
// The single source of truth is the page repository (ghk0409/team-ai-toolkit): each file is read from there first,
// and any file that can't be read falls back to the copy installed with this package.
//   TOOLKIT_DATA_URL  another raw base URL to read from, or "off" to use only local data
//   TOOLKIT_DATA_DIR  a local folder with data.json, atlas.json, terms.json to use instead (no remote reads unless TOOLKIT_DATA_URL is also set)
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_URL = "https://raw.githubusercontent.com/ghk0409/team-ai-toolkit/main";
const bundled = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

const CHECK = {
  "data.json": (d) => Array.isArray(d?.tools) && d.tools.length > 0,
  "atlas.json": (d) => Array.isArray(d?.items) && Array.isArray(d?.cats),
  "terms.json": (d) => Array.isArray(d?.terms) && Array.isArray(d?.meta?.cats),
};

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
  const [data, atlas, terms] = await Promise.all(["data.json", "atlas.json", "terms.json"].map(read));
  // Mention a fallback only when the user chose the URL on purpose; offline use of the default is normal.
  const warning = process.env.TOOLKIT_DATA_URL && failed.length ? `원격 데이터 일부를 못 읽어서 설치된 데이터를 썼어요 (${failed.join("; ")}).` : "";
  cache = { data, terms, atlas, sources, warning };
  return cache;
}
