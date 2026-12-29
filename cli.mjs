#!/usr/bin/env node
// `setup` installs the team's base tools; anything else starts the MCP server (what agents run).
if (process.argv[2] === "setup") await (await import("./lib/setup.mjs")).main(process.argv.slice(3));
else await import("./server.mjs");
