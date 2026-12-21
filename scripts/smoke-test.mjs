#!/usr/bin/env node
// Starts the server over stdio like an agent would, lists the tools and calls each one.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("../server.mjs", import.meta.url));
const client = new Client({ name: "smoke-test", version: "0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env } }));

const calls = process.argv[2]
  ? JSON.parse(process.argv[2])
  : [
      ["recommend_tools", { situation: "AI가 오래된 API로 코드를 짜요" }],
      ["recommend_tools", { role: "디자인" }],
      ["get_tool", { tool: "context7", agent: "Codex" }],
      ["search_terms", { query: "아래에서 올라오는 창" }],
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
if (fail) { console.error(`\n실패 ${fail}건`); process.exit(1); }
console.log("\n모든 호출이 응답했어요.");
