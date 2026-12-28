#!/usr/bin/env node
// Checks the answers against saved questions (scripts/eval-questions.json) without any model:
//   - every question's right tools still exist and sit in a topic
//   - search_terms finds the expected word near the top
//   - different spellings of the same agent name give the same tools
//   - how long the answers are (they are read by an agent, so length costs tokens)
// Which topic and tool an agent then picks needs an agent: see "정답률 확인하기" in README.md.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadData } from "../lib/data.mjs";
import { listTopics, supports } from "../lib/topics.mjs";

const Q = JSON.parse(readFileSync(new URL("./eval-questions.json", import.meta.url), "utf8"));
const { data, terms } = await loadData();
const client = new Client({ name: "eval", version: "0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("../server.mjs", import.meta.url))], env: { ...process.env } }));
const call = async (name, args) => (await client.callTool({ name, arguments: args })).content.map((c) => c.text).join("\n");
const fails = [];

const fit = Q.recommend.filter((q) => q.ok.length);
const byId = Object.fromEntries(data.tools.map((t) => [t.id, t]));
let reachable = 0;
for (const q of fit) {
  const live = q.ok.filter((id) => byId[id] && Object.keys(byId[id].tp || {}).length);
  if (live.length) reachable++;
  else fails.push(`${q.id} "${q.q}": 맞는 도구(${q.ok.join(", ")})가 데이터나 주제에 없어요`);
}
console.log(`추천: 맞는 도구가 주제에 들어 있는 질문 ${reachable}/${fit.length} (답이 "없음"인 질문 ${Q.recommend.length - fit.length}개는 따로 세지 않아요)`);

const sizes = [];
for (const t of listTopics(terms.meta)) sizes.push([t.key, (await call("recommend_tools", { topic: t.key })).length]);
const avg = Math.round(sizes.reduce((a, [, n]) => a + n, 0) / sizes.length);
const max = sizes.reduce((a, b) => (b[1] > a[1] ? b : a));
console.log(`길이: 주제 하나에 평균 ${avg}자, 가장 긴 주제 ${max[0]} ${max[1]}자, 기능 설명 전체 ${JSON.stringify((await client.listTools()).tools).length}자`);

let first = 0, top3 = 0;
for (const { q, re } of Q.terms) {
  const names = [...(await call("search_terms", { query: q })).matchAll(/^\d+\. (.*?) · /gm)].map((m) => m[1]);
  const i = names.findIndex((n) => new RegExp(re, "i").test(n));
  if (i === 0) first++;
  if (i >= 0 && i < 3) top3++;
}
console.log(`용어: 첫 번째 ${first}/${Q.terms.length}, 세 번째 안 ${top3}/${Q.terms.length}`);
if (top3 < Q.terms.length * 0.8) fails.push(`용어 찾기가 나빠졌어요 (${top3}/${Q.terms.length})`);

for (const names of [["Claude Code", "claude-code", "claudecode", "claude"], ["Codex", "codex-cli", "OpenAI Codex"], ["Gemini CLI", "gemini-cli", "gemini"]]) {
  const n = names.map((a) => data.tools.filter((t) => supports(t, a)).length);
  console.log(`이름: ${names.map((a, i) => `${a} ${n[i]}개`).join(", ")}`);
  if (new Set(n).size !== 1) fails.push(`같은 에이전트인데 결과가 달라요: ${names.join(", ")}`);
}
await client.close();
if (fails.length) { console.error(`\n확인할 것 ${fails.length}개\n- ${fails.join("\n- ")}`); process.exit(1); }
