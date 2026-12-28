// Topics (area > topic) come from terms.json meta.areas; each tool says where it sits in data.json tools[].tp.
import { norm } from "./search.mjs";

export function listTopics(meta) {
  return (meta.areas || []).flatMap((a) => (a.topics || []).map((t) => ({ key: `${a.id}.${t.id}`, area: a.id, id: t.id, l: t.l, d: t.d || "", subs: t.subs || [] })));
}
// Kept short: this list travels with the tool description.
export const topicIndexLine = (t) => `${t.key} ${t.d || t.l}${t.subs.length ? ` (${t.subs.map((s) => s.id).join("/")})` : ""}`;

// Accepts "dev.qa", "growth.video/edit", "growth.video.edit", a bare id ("qa") or the Korean name.
export function findTopic(topics, q) {
  const [area, id, sub] = norm(q).trim().split(/[./]/);
  const t = topics.find((x) => x.key === `${area}.${id}`) || topics.find((x) => x.id === area && (!id || x.subs.some((s) => s.id === id))) || topics.find((x) => norm(x.l) === norm(q).trim());
  if (!t) return null;
  const s = t.subs.find((x) => x.id === (t.key === `${area}.${id}` ? sub : id));
  return s ? { ...t, key: `${t.key}/${s.id}`, sub: s.id, l: `${t.l} > ${s.l}` } : t;
}

// "claude-code", "Claude Code", "claudecode" and "claude" are the same agent; so are "codex-cli", "OpenAI Codex" and "Codex".
const squash = (s) => norm(s).replace(/[^\p{L}\p{N}]+/gu, "");
const core = (s) => squash(s).replace(/^(openai|google|github|anthropic)(?=.)/, "").replace(/(cli|code)$/, "") || squash(s);
// Labels that mean "works whatever the agent is".
const ANY = new Set(["모든 MCP 클라이언트", "MCP 클라이언트", "여러 에이전트(skills CLI)", "skills CLI", "독립 실행(에이전트 무관)"]);
const same = (listed, agent) => core(listed) === core(agent);

export function supports(t, agent) {
  if (!agent) return true;
  return (t.ag || []).some((x) => ANY.has(x) || same(x, agent));
}
export const knownAgent = (tools, agent) => tools.some((t) => (t.ag || []).some((x) => !ANY.has(x) && same(x, agent)));
