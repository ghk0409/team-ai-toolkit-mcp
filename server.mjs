#!/usr/bin/env node
// Team AI toolkit MCP server (read-only, stdio).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { loadData } from "./lib/data.mjs";
import { buildIndex, norm, expandEnglish } from "./lib/search.mjs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const ATLAS_SITE = "https://ui-pattern-atlas.pages.dev/";
const TIER_W = { pick: 1.15, use: 1, watch: 0.8 };
// Commands that run a downloaded script right away: "curl … | sh", "irm … | iex", "iex (irm …)". Elixir's "iex -S mix" is not one.
const RISKY = /\|\s*(ba|z)?sh\b|\|\s*(iex|invoke-expression)\b|\b(iex|invoke-expression)\s*[("'$]/i;

// ---------- indexes (built once, on first call) ----------
let IX = null;
async function ix() {
  if (IX) return IX;
  const D = await loadData();
  const { data, terms, atlas } = D;
  const meta = terms.meta;
  const catL = Object.fromEntries(meta.cats.map((c) => [c.id, c.l]));
  const layL = Object.fromEntries(meta.layers.map((l) => [l.id, l.l]));
  const BY = Object.fromEntries(data.tools.map((t) => [t.id, t]));
  const g = data.guide || {};
  const toolIx = buildIndex(
    data.tools.map((t) => ({
      t,
      fields: [
        [t.n, 3], [t.w, 3], [t.d, 2], [t.s, 1],
        [(t.cats || []).map((c) => catL[c] || c).join(" "), 1],
        [`${meta.kinds[t.k] || t.k} ${layL[t.layer] || ""}`, 0.5],
      ],
    }))
  );
  const decideIx = buildIndex((g.decide || []).map(([q, main, alts, note]) => ({ q, main, alts, note, fields: [[q, 3], [note, 1]] })));
  const termIx = buildIndex(terms.terms.map((x) => ({ x, kind: "term", fields: [[x.name, 3], [x.key, 2], [x.meaning, 1.5], [x.group, 1]] })));
  const atlasCatL = Object.fromEntries(atlas.cats.map((c) => [c.id, c.ko]));
  const patIx = buildIndex(
    atlas.items.map((p) => ({ p, kind: "pattern", fields: [[p.ko, 3], [p.name, 3], [(p.al || []).join(" "), 2], [p.sum, 1.5], [p.en, 1], [atlasCatL[p.cat] || "", 0.5]] }))
  );
  IX = { D, data, meta, catL, layL, BY, g, toolIx, decideIx, termIx, patIx, atlas, atlasCatL };
  return IX;
}

const supports = (t, agent) => {
  if (!agent) return true;
  const a = norm(agent);
  return (t.ag || []).some((x) => norm(x).includes(a) || x === "모든 MCP 클라이언트" || x === "여러 에이전트(skills CLI)");
};
const firstCmd = (t) => (t.i?.[0] || t.us?.[0] || null);
const code = (c) => (c.includes("\n") ? "\n```\n" + c + "\n```" : "`" + c + "`");
const tail = (I) => (I.D.warning ? `\n\n참고: ${I.D.warning}` : "");

const SEC = { ok: "의심스러운 점 없음", warn: "확인할 점 있음", none: "점검 안 함" };
const secLine = (s) => `보안 점검: ${SEC[s.r]}${s.d ? ` (${s.d})` : ""}${s.t ? `. ${s.t}` : ""}`;

function toolBrief(I, t, i, note) {
  const fc = firstCmd(t);
  const lines = [`${i}. ${t.n} (id: ${t.id}) · ${I.meta.tiers[t.tier] || t.tier} · ${I.meta.kinds[t.k] || t.k}`, `   ${t.d}`];
  if (t.w) lines.push(`   언제: ${t.w}`);
  if (t.c) lines.push(`   주의: ${t.c}`);
  if (SEC[t.sec?.r] && (t.sec.r !== "ok" || t.sec.t)) lines.push(`   ${secLine(t.sec)}`);
  if (fc) lines.push(`   ${t.i?.length ? "설치" : "사용"}: ${code(fc.c)}${RISKY.test(fc.c) ? " (스크립트를 바로 실행하는 명령이에요. 공식 주소인지 먼저 확인하세요)" : ""}`);
  const alts = (t.alt || []).filter((id) => I.BY[id]).map((id) => `${I.BY[id].n}(${id})`);
  if (alts.length) lines.push(`   대안: ${alts.join(", ")}`);
  if (note) lines.push(`   툴킷 메모: ${note}`);
  return lines.join("\n");
}

function toolLine(I, t) {
  const fc = firstCmd(t);
  return `- ${t.n} (${t.id}) · ${I.meta.tiers[t.tier] || t.tier}: ${t.d}${fc ? `\n  ${t.i?.length ? "설치" : "사용"}: ${code(fc.c.split("\n")[0])}` : ""}`;
}

function findTool(I, q) {
  const n = norm(q).trim();
  const ex = I.data.tools.find((t) => t.id === n || norm(t.n) === n);
  if (ex) return { tool: ex };
  const excl = (I.data.excluded || []).find((x) => x.id === n || norm(x.n).includes(n));
  const ranked = I.toolIx.score(q).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (top && top.score > 0 && norm(top.doc.t.n).includes(n)) return { tool: top.doc.t };
  return { excl, suggest: ranked.filter((r) => r.score > 0).slice(0, 5).map((r) => r.doc.t) };
}

// ---------- server ----------
const server = new McpServer(
  { name: "team-ai-toolkit", version: pkg.version },
  { instructions: "팀 AI 툴킷(에이전트 도구·디자인 용어·UI 패턴)을 읽기 전용으로 조회해요. 도구를 고를 땐 recommend_tools, 설치 명령은 get_tool, 화면·모션 용어나 UI 패턴 이름은 search_terms." }
);
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

server.registerTool(
  "recommend_tools",
  {
    title: "상황에 맞는 도구 추천",
    description:
      "Recommend agent tools (plugins, skills, MCP servers, CLIs) from the team toolkit for a situation, with when-to-use, caution, first install command and alternatives. Data is Korean; Korean situations match best. Leave situation empty to get the team's base stack (plus role add-ons if role is set).",
    inputSchema: {
      situation: z.string().max(300).optional().describe("하고 싶은 일이나 문제. 예: 'AI가 오래된 API로 코드를 짜요'"),
      role: z.string().max(20).optional().describe("팀 역할: 개발, 디자인, 마케팅, 콘텐츠·영상, 문서·운영. 그 역할의 추천 도구를 우선해요"),
      agent: z.string().max(40).optional().describe("쓰는 에이전트. 예: Claude Code, Codex, Gemini CLI, Cursor"),
      limit: z.number().int().min(1).max(10).optional().describe("최대 개수 (기본 5)"),
    },
    annotations: RO,
  },
  async ({ situation, role, agent, limit = 5 }) => {
    const I = await ix();
    const roleRow = role ? (I.g.roles || []).find((r) => norm(r[0]).includes(norm(role).trim()) || norm(role).includes(norm(r[0]))) : null;
    const roleNote = role && !roleRow ? `\n\n"${role}" 역할은 툴킷에 없어요. 있는 역할: ${(I.g.roles || []).map((r) => r[0]).join(", ")}` : "";
    const roleIds = new Set(roleRow ? roleRow.slice(1) : []);
    if (!situation || !situation.trim()) {
      const base = (I.g.base || []).map((id) => I.BY[id]).filter((t) => t && supports(t, agent));
      const extra = [...roleIds].map((id) => I.BY[id]).filter((t) => t && supports(t, agent));
      let out = `팀 기본 스택 ${base.length}개${agent ? ` (${agent} 지원)` : ""}:\n\n` + base.map((t) => toolLine(I, t)).join("\n");
      if (extra.length) out += `\n\n${roleRow[0]} 역할 추가 도구:\n\n` + extra.map((t) => toolLine(I, t)).join("\n");
      out += "\n\n언제 쓰는지·주의·명령 전체는 get_tool로 볼 수 있어요." + roleNote;
      return { content: [{ type: "text", text: out + tail(I) }] };
    }
    const q = expandEnglish(situation);
    const sc = new Map(I.toolIx.score(q).map((r) => [r.doc.t.id, r.score]));
    const dec = I.decideIx.score(q).sort((a, b) => b.score - a.score);
    const notes = new Map();
    const best = dec[0]?.score || 0;
    for (const { doc, score } of dec.slice(0, 3)) {
      if (score < 0.9 || score < best * 0.6) continue;
      sc.set(doc.main, (sc.get(doc.main) || 0) + score * 1.2);
      if (!notes.has(doc.main)) notes.set(doc.main, `"${doc.q}" → ${doc.note}`);
      for (const a of doc.alts || []) sc.set(a, (sc.get(a) || 0) + score * 0.5);
    }
    const ranked0 = [...sc.entries()]
      .map(([id, s]) => [I.BY[id], s])
      .filter(([t, s]) => t && s > 0.35 && supports(t, agent))
      .map(([t, s]) => [t, s * (TIER_W[t.tier] || 1) * (roleIds.has(t.id) ? 1.2 : 1)])
      .sort((a, b) => b[1] - a[1]);
    const cut = (ranked0[0]?.[1] || 0) * 0.35;
    const ranked = ranked0.filter(([, s]) => s >= cut).slice(0, limit);
    if (!ranked.length) {
      return { content: [{ type: "text", text: `"${situation}"에 맞는 도구를 툴킷에서 찾지 못했어요. 상황을 다른 말로 다시 물어보거나, situation 없이 불러 팀 기본 스택을 보세요.` + tail(I) }] };
    }
    const out = `"${situation}" 추천${agent ? ` (${agent} 지원)` : ""}:\n\n` + ranked.map(([t], i) => toolBrief(I, t, i + 1, notes.get(t.id))).join("\n\n") + "\n\n설치·사용 명령 전체는 get_tool로 볼 수 있어요." + roleNote;
    return { content: [{ type: "text", text: out + tail(I) }] };
  }
);

server.registerTool(
  "get_tool",
  {
    title: "도구 상세와 설치·사용 명령",
    description:
      "Get one toolkit tool's details: install commands, usage commands/prompts, supported agents, requirements, caution, link and license. Accepts the tool id or name (fuzzy).",
    inputSchema: {
      tool: z.string().min(1).max(80).describe("도구 id 또는 이름. 예: context7, Superpowers"),
      agent: z.string().max(40).optional().describe("쓰는 에이전트. 지원 여부를 함께 알려 줘요"),
    },
    annotations: RO,
  },
  async ({ tool, agent }) => {
    const I = await ix();
    const f = findTool(I, tool);
    if (!f.tool) {
      let msg = `"${tool}"를 툴킷에서 찾지 못했어요.`;
      if (f.excl) msg += `\n툴킷에서 뺀 항목이에요: ${f.excl.n}. 이유: ${f.excl.r}`;
      if (f.suggest?.length) msg += `\n비슷한 도구: ${f.suggest.map((t) => `${t.n}(${t.id})`).join(", ")}`;
      return { content: [{ type: "text", text: msg + tail(I) }] };
    }
    const t = f.tool;
    const L = [`${t.n} (id: ${t.id})`, `${I.meta.tiers[t.tier] || t.tier} · ${I.meta.kinds[t.k] || t.k} · ${(t.cats || []).map((c) => I.catL[c] || c).join(", ")} · 라이선스 ${t.li || "확인 필요"}`, "", t.s || t.d];
    if (t.u) L.push(`링크: ${t.u}`);
    if (t.rq) L.push(`필요한 것: ${t.rq}`);
    if (t.ag?.length) L.push(`지원 에이전트: ${t.ag.join(", ")}`);
    if (agent) L.push(supports(t, agent) ? `${agent}: 지원 목록에 있어요.` : `${agent}: 공식 문서의 지원 목록에 없어요. 다른 에이전트용 설치법만 확인됐어요.`);
    if (t.w) L.push(`언제 쓰나: ${t.w}`);
    if (t.c) L.push(`주의: ${t.c}`);
    if (SEC[t.sec?.r]) L.push(`${secLine(t.sec)}${t.sec.r === "none" ? "" : ". 공개된 코드를 훑어본 결과예요. 안전을 보장하지는 않아요."}`);
    if (t.mn) L.push(`관리 상태: ${t.mn}`);
    if (t.i?.length) {
      L.push("", "설치:");
      for (const x of t.i) L.push(`- ${x.l}: ${code(x.c)}${RISKY.test(x.c) ? "\n  (스크립트를 바로 실행하는 명령이에요. 공식 주소인지, 내용이 무엇인지 먼저 확인하세요)" : ""}`);
    }
    if (t.us?.length) {
      L.push("", "사용:");
      for (const x of t.us) L.push(`- ${x.l}: ${code(x.c)}`);
    }
    if (t.nt) L.push("", `메모: ${t.nt.trim()}`);
    const alts = (t.alt || []).filter((id) => I.BY[id]).map((id) => `${I.BY[id].n}(${id})`);
    if (alts.length) L.push(`대안: ${alts.join(", ")}`);
    if (t.src) L.push(`명령 출처: ${t.src}`);
    return { content: [{ type: "text", text: L.join("\n") + tail(I) }] };
  }
);

server.registerTool(
  "search_terms",
  {
    title: "디자인 용어·UI 패턴 검색",
    description:
      "Search the toolkit glossary (layout, transitions, motion, chart, dev-safety terms, with a ready request sentence) and the UI Pattern Atlas catalog (630 patterns/UX concepts). Use to name a UI precisely before asking for it. Korean or English.",
    inputSchema: {
      query: z.string().min(1).max(120).describe("찾는 화면·효과·개념. 예: '아래에서 올라오는 창', 'toast', '키 노출'"),
      scope: z.enum(["all", "glossary", "patterns"]).optional().describe("all(기본), glossary(툴킷 용어), patterns(UI Pattern Atlas)"),
      limit: z.number().int().min(1).max(20).optional().describe("최대 개수 (기본 8)"),
    },
    annotations: RO,
  },
  async ({ query, scope = "all", limit = 8 }) => {
    const I = await ix();
    let hits = [];
    if (scope !== "patterns") hits.push(...I.termIx.score(query).map((r) => ({ ...r, score: r.score * 1.1 })));
    if (scope !== "glossary") hits.push(...I.patIx.score(query));
    hits = hits.filter((h) => h.score > 0.45).sort((a, b) => b.score - a.score);
    hits = hits.filter((h) => h.score >= hits[0]?.score * 0.4).slice(0, limit);
    if (!hits.length) return { content: [{ type: "text", text: `"${query}"에 맞는 용어나 패턴을 찾지 못했어요. 다른 말(영어 이름 포함)로 다시 찾아보세요.` + tail(I) }] };
    let usedAtlas = false;
    const out = hits.map(({ doc }, i) => {
      if (doc.kind === "term") {
        const x = doc.x;
        const L = [`${i + 1}. ${x.name} · 툴킷 용어(${x.group})`];
        if (x.meaning) L.push(`   뜻: ${x.meaning}`);
        if (x.extra) L.push(`   ${x.extra}`);
        L.push(`   요청 문장: ${x.prompt}`);
        if (x.atlas) { L.push(`   패턴: ${ATLAS_SITE}patterns/${x.atlas}`); usedAtlas = true; }
        const rel = (x.tools || []).filter((id) => I.BY[id]).map((id) => `${I.BY[id].n}(${id})`);
        if (rel.length) L.push(`   관련 도구: ${rel.join(", ")}`);
        return L.join("\n");
      }
      usedAtlas = true;
      const p = doc.p;
      return [
        `${i + 1}. ${p.ko} (${p.name}) · ${p.kind === "concept" ? "UX 개념" : "UI 패턴"} · ${I.atlasCatL[p.cat] || p.cat}`,
        `   ${p.sum}`,
        `   요청 문장: 이 화면에 ${p.ko}(${p.name}) 패턴을 써 줘. ${p.sum}.`,
        `   보기: ${ATLAS_SITE}${p.kind === "concept" ? "concepts/" : "patterns/"}${encodeURIComponent(p.slug)}`,
      ].join("\n");
    });
    let text = out.join("\n\n");
    if (usedAtlas) text += "\n\n패턴 데이터: UI Pattern Atlas (MIT, ydj515/ui-pattern-atlas)";
    return { content: [{ type: "text", text: text + tail(I) }] };
  }
);

await server.connect(new StdioServerTransport());
