#!/usr/bin/env node
// Starts the server over stdio like an agent would, lists the tools and calls each one.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BASE } from "../lib/setup.mjs";

const server = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const client = new Client({ name: "smoke-test", version: "0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env } }));

const calls = process.argv[2]
  ? JSON.parse(process.argv[2])
  : [
      ["recommend_tools", { situation: "AI가 오래된 API로 코드를 짜요" }],
      ["recommend_tools", { role: "디자인", agent: "claude-code" }],
      ["recommend_tools", { topic: "dev.qa" }],
      ["recommend_tools", { topic: "growth.video/edit, ai.cost", agent: "codex-cli" }],
      ["get_tool", { tool: "context7", agent: "Codex" }],
      ["get_tool", { tool: "ecc" }],
      ["search_terms", { query: "아래에서 올라오는 창" }],
      ["search_terms", { group: "화면 상태" }],
      ["search_terms", { group: "화면 점검" }],
    ];
const { tools } = await client.listTools();
console.log("도구:", tools.map((t) => t.name).join(", "));
let fail = 0;
for (const [name, args] of calls) {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content?.[0]?.text || "";
  if (r.isError || !text) fail++;
  console.log(`\n===== ${name} ${JSON.stringify(args)}\n${text}`);
}
await client.close();

// The answer must say so when the latest data can't be read, and stay quiet when local data was chosen on purpose.
for (const [url, expected] of [["https://127.0.0.1:9", true], ["off", false]]) {
  const c = new Client({ name: "smoke-test", version: "0" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, TOOLKIT_DATA_URL: url } }));
  const r = await c.callTool({ name: "get_tool", arguments: { tool: "context7" } });
  await c.close();
  const said = (r.content?.[0]?.text || "").includes("예비 데이터로 답했어요");
  if (said !== expected) fail++;
  console.log(`\n예비 데이터 안내 (TOOLKIT_DATA_URL=${url}): ${said ? "있음" : "없음"}${said === expected ? "" : " ← 예상과 달라요"}`);
}
// Heavy plugins carry their always-on token cost in lists and in detail.
{
  const c = new Client({ name: "smoke-test", version: "0" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, TOOLKIT_DATA_URL: "off" } }));
  const one = (await c.callTool({ name: "get_tool", arguments: { tool: "ecc" } })).content[0].text, list = (await c.callTool({ name: "recommend_tools", arguments: { topic: "dev.flow" } })).content[0].text;
  await c.close();
  const ok = /켜 두면 대화마다 드는 토큰: 약 [\d,]+/.test(one) && /- ecc \[[^\]]*상시 [\d,]+토큰\]/.test(list);
  if (!ok) fail++;
  console.log(`\n켜 두면 드는 토큰 표시: ${ok ? "있음" : "없음 ← 예상과 달라요"}`);
}
// setup must install exactly the base stack shown on the page.
const base = JSON.parse(readFileSync(new URL("../data/data.json", import.meta.url), "utf8")).guide.base;
if (base.join() !== BASE.map((t) => t.id).join()) { fail++; console.error(`\n팀 기본 스택이 바뀌었어요. lib/setup.mjs의 BASE도 맞춰 주세요.\n  data.json: ${base.join(", ")}\n  setup:     ${BASE.map((t) => t.id).join(", ")}`); }
if (fail) { console.error(`\n실패 ${fail}건`); process.exit(1); }
console.log("\n모든 호출이 응답했어요.");
