#!/usr/bin/env node
// `setup`을 버려도 되는 컴퓨터에서 끝까지 돌려 봐요 (GitHub Actions "기본 도구 설치 시험"). 상황마다 새 홈 폴더를 써요.
// 내 컴퓨터에서는 돌리지 마세요. SETUP_CMD로 공개된 명령(npx …)을 넣어 시험할 수 있어요.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, SERVERS } from "../lib/setup.mjs";

if (!process.env.CI && !process.argv.includes("--here")) { console.error("버려도 되는 컴퓨터에서만 돌려요."); process.exit(2); }
const CLI = fileURLToPath(new URL("../cli.mjs", import.meta.url)), SETUP = process.env.SETUP_CMD || `node "${CLI}" setup`;
const win = process.platform === "win32", mac = process.platform === "darwin", sep = path.delimiter;
const ROOT = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "setup-check-"));
const ADD = BASE.flatMap((t) => t.add || []), ALL = ADD.filter((id) => !SERVERS[id]); // ALL: 플러그인
const CANARY = "ghp_setupcheckcanary0123456789";
const parts = process.argv.slice(2).filter((a) => a !== "--here"), part = (n) => !parts.length || parts.includes(n); // clean, some, fail, old
let fail = 0;
const check = (name, ok, more) => { if (!ok) fail++; console.log(`${ok ? "  ok  " : "  실패"} ${name}${ok || more === undefined ? "" : `\n        ${typeof more === "string" ? more : JSON.stringify(more)}`}`); };

/** 새 홈 폴더. shim이 있으면 그 글자가 든 claude 명령만 실패시켜요. */
function place(name, { shim, extra = {} } = {}) {
  const home = path.join(ROOT, name), cwd = path.join(home, "project"), bin = path.join(home, "shim");
  fs.mkdirSync(cwd, { recursive: true });
  // 처음 여는 폴더에서는 MCP를 확인하지 않아서, 믿는 폴더로 표시해 둬요
  fs.writeFileSync(path.join(home, ".claude.json"), JSON.stringify({ projects: { [cwd.replace(/\\/g, "/")]: { hasTrustDialogAccepted: true } } }));
  const env = {};
  for (const k of ["PATH", "Path", "LANG", "TERM", "SHELL", "USER", "TMPDIR", "SystemRoot", "ComSpec", "PATHEXT", "TEMP", "TMP", "ProgramFiles", "ProgramData", "SystemDrive", "HTTPS_PROXY", "HTTP_PROXY", "NODE_EXTRA_CA_CERTS", "GIT_SSL_CAINFO", "SSL_CERT_FILE", "npm_config_cafile"]) if (process.env[k]) env[k] = process.env[k];
  Object.assign(env, { HOME: home, DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1", TERM: "xterm-256color" }, extra);
  if (win) Object.assign(env, { USERPROFILE: home, APPDATA: path.join(home, "AppData/Roaming"), LOCALAPPDATA: path.join(home, "AppData/Local") });
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path");
  const sh = (cmd, o = {}) => { const r = spawnSync(cmd, { cwd, env: { ...env, ...(o.env || {}) }, shell: win ? true : "/bin/bash", input: o.input ?? "", encoding: "utf8", timeout: 400000, maxBuffer: 64e6 }); return { rc: r.status, out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "" }; };
  if (shim) {
    fs.mkdirSync(bin);
    const real = spawnSync("bash", ["-c", "command -v claude"], { encoding: "utf8", env }).stdout.trim();
    fs.writeFileSync(path.join(bin, "claude"), `#!/bin/bash\ncase "$*" in *"${shim}"*) echo "✘ Failed: pretend outage" >&2; exit 1;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
  }
  const setup = (args = "", o = {}) => sh(`${SETUP} ${args}`, { ...o, env: { ...(shim && !o.noShim ? { [key]: bin + sep + env[key] } : {}), ...(o.env || {}) } });
  const list = () => JSON.parse(sh("claude plugin list --json").stdout).filter((p) => !p.id.endsWith("@builtin"));
  const settings = () => { try { return fs.readFileSync(path.join(home, ".claude/settings.json"), "utf8"); } catch { return ""; } };
  // 로그인 없이 새 대화를 열어, 실제로 읽어 들인 플러그인·스킬·훅을 봐요 (AI 호출은 일어나지 않아요)
  const session = () => {
    const ev = sh("claude -p hi --output-format stream-json --verbose --include-hook-events").stdout.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const i = ev.find((e) => e.subtype === "init") || {};
    return { opened: !!i.session_id, plugins: (i.plugins || []).filter((p) => p.path !== "builtin").map((p) => p.source || p.name), skills: i.skills || [], commands: i.slash_commands || [], mcp: i.mcp_servers || [], errors: i.plugin_errors || [], hooks: ev.filter((e) => e.subtype === "hook_response").map((e) => ({ n: e.hook_name || e.hook_event, exit: e.exit_code ?? null })) };
  };
  const servers = () => JSON.parse(fs.readFileSync(path.join(home, ".claude.json"), "utf8")).mcpServers || {};
  return { home, cwd, env, sh, setup, list, settings, servers, session };
}
const ids = (P) => P.list().map((p) => p.id).sort();
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const hash = (s) => createHash("sha256").update(s).digest("hex");
const holds = (dir, text) => { const hit = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== ".git" && e.name !== "_cacache") walk(f); } else if (e.isFile() && fs.statSync(f).size < 5e6 && fs.readFileSync(f).includes(text)) hit.push(f); } }; walk(dir); return hit; };

console.log(`${os.type()} ${os.release()} ${os.arch()} · Node ${process.version} · Claude Code ${spawnSync("claude --version", { shell: true, encoding: "utf8" }).stdout.trim()}\n명령: ${SETUP}`);

if (part("clean")) {
  console.log("\n1. 아무것도 없는 컴퓨터");
  const P = place("clean", { extra: { GITHUB_PERSONAL_ACCESS_TOKEN: CANARY } });
  const d = P.setup("--dry-run");
  check("--dry-run은 보여 주기만", d.rc === 0 && BASE.every((t) => d.out.includes(t.n)) && !P.settings(), d.out);
  const n = P.setup();
  check("물어볼 수 없는 곳에서는 --yes 없이 설치하지 않음", n.out.includes("--yes") && !P.settings(), n.out);
  if (!win) {
    const tty = (keys) => P.sh(`(sleep 25; printf '${keys}') | ${mac ? `script -q /dev/null ${SETUP}` : `script -qec '${SETUP}' /dev/null`}`);
    const no = tty("n\\n");
    check("물음에 n이면 그만둠", no.out.includes("그만뒀어요") && !P.settings(), no.out);
  }
  const t0 = Date.now(), r = P.setup("--yes");
  console.log(r.out.replace(/^/gm, "    | "));
  check(`설치 (${Math.round((Date.now() - t0) / 1000)}초)`, r.rc === 0, r.rc);
  check(`플러그인 ${ALL.length}개가 모두 켜짐`, same(ids(P), ALL) && P.list().every((p) => p.enabled && !p.errors?.length), P.list());
  const s = P.session();
  check(`새 대화가 플러그인 ${ALL.length}개를 읽어 들임`, s.opened && !s.errors.length && ALL.every((id) => s.plugins.some((x) => x === id || x === id.split("@")[0])), s);
  const cnt = (p) => new Set([...s.skills, ...s.commands].filter((x) => String(x).startsWith(p + ":"))).size;
  const c = Object.fromEntries(["superpowers", "code-review", "document-skills"].map((p) => [p, cnt(p)]));
  check(`스킬·명령이 보임 ${JSON.stringify(c)}`, Object.values(c).every(Boolean));
  const tok = Object.fromEntries(ALL.map((id) => [id.split("@")[0], +(/Always-on:\s+[~<]*\s*([\d,]+)/.exec(P.sh(`claude plugin details ${id}`).out)?.[1] ?? "NaN").replace(/,/g, "")]));
  check(`켜 두면 드는 토큰 합계 ${Object.values(tok).reduce((a, b) => a + b, 0)} ${JSON.stringify(tok)}`, Object.values(tok).every(Number.isFinite));
  check(`시작 훅이 돎 ${JSON.stringify(s.hooks)}`, s.hooks.length > 0 && s.hooks.every((h) => h.exit === 0));
  // Playwright는 처음 켤 때 npx가 내려받느라 30초를 넘기기도 해서 한 번 더 봐요
  let m = P.sh("claude mcp list").out;
  if (/playwright.*timed out/.test(m)) { console.log("  (Playwright가 30초 안에 연결되지 않아 2분까지 기다려 봐요)"); m = P.sh("claude mcp list", { env: { MCP_TIMEOUT: "120000" } }).out; }
  console.log(m.replace(/^/gm, "    | "));
  check("Context7이 로그인 없이 연결", /context7.*(✓|✔|√) Connected/.test(m));
  check("Playwright 연결", /playwright.*(✓|✔|√) Connected/.test(m));
  check("GitHub MCP는 등록만 되고 연결은 안 됨(가짜 토큰)", /github.*githubcopilot/.test(m) && !/github:github.*Connected/.test(m));
  const root = P.list().find((p) => p.id.startsWith("security-guidance")).installPath;
  if (!win) {
    const f = path.join(P.cwd, "a.py"), body = "import pickle\ndata = pickle.load(open('x', 'rb'))\n"; fs.writeFileSync(f, body);
    const h = P.sh(`CLAUDE_PLUGIN_ROOT="${root}" CLAUDE_PROJECT_DIR="${P.cwd}" bash "${root}/hooks/sg-python.sh" "${root}/hooks/security_reminder_hook.py"`, { input: JSON.stringify({ hook_event_name: "PostToolUse", session_id: "setup-check", cwd: P.cwd, tool_name: "Write", tool_input: { file_path: f, content: body }, tool_response: {} }) });
    check("security-guidance가 위험한 코드를 알림", /pickle/i.test(h.out), h.out);
  }
  const u = P.sh("npx -y ccusage@latest --version");
  check(`ccusage 실행 (${u.out.trim().split("\n").at(-1)})`, u.rc === 0 && /\d+\.\d+/.test(u.out), u.out);
  const leak = holds(P.home, CANARY);
  check("토큰이 화면에도 파일에도 남지 않음", !(d.out + n.out + r.out).includes(CANARY) && !leak.length, leak);

  console.log("\n2. 한 번 더 실행");
  const before = hash(P.settings()), r2 = P.setup("--yes");
  check("바뀐 것이 없음", r2.rc === 0 && r2.out.includes("설치할 것이 없어요") && hash(P.settings()) === before && same(ids(P), ALL), r2.out);

  console.log("\n3. 되돌리기");
  const x = P.setup("--remove --yes");
  console.log(x.out.replace(/^/gm, "    | "));
  check("모두 지워짐", x.rc === 0 && !P.list().length && !Object.keys(P.servers()).length, x.out);
  const s3 = P.session();
  check("새 대화에도 없음", s3.opened && !s3.plugins.some((p) => ALL.some((id) => p === id || p === id.split("@")[0])), s3.plugins);
  check("설정과 기록이 남지 않음", !Object.keys(JSON.parse(P.settings()).enabledPlugins || {}).length && !P.settings().includes("anthropic-agent-skills") && !fs.existsSync(path.join(P.home, ".claude/team-ai-toolkit-setup.json")), P.settings());
  check("한 번 더 지워도 괜찮음", P.setup("--remove --yes").rc === 0);
}

if (part("some")) {
  console.log("\n4. 일부가 이미 있는 컴퓨터");
  const P = place("some");
  const pre = ["claude plugin marketplace add obra/superpowers-marketplace", "claude plugin install superpowers@superpowers-marketplace", "claude plugin marketplace add anthropics/claude-plugins-official", "claude plugin install code-review@claude-plugins-official", "claude plugin disable code-review@claude-plugins-official", "claude mcp add -s user --transport http my-docs https://mcp.context7.com/mcp", "claude plugin marketplace add anthropics/skills", "claude plugin install document-skills@anthropic-agent-skills"].map((c) => P.sh(c));
  check("준비", pre.every((r) => r.rc === 0), pre.map((r) => r.out).join(""));
  const was = P.list(), mcp = P.sh("claude mcp get my-docs").out;
  const r = P.setup("--yes");
  console.log(r.out.replace(/^/gm, "    | "));
  const now = P.list(), added = now.filter((p) => !was.some((w) => w.id === p.id)).map((p) => p.id);
  check("없던 것만 더함", r.rc === 0 && same(added, ["playwright", "github", "security-guidance"].map((x) => `${x}@claude-plugins-official`)), added);
  check("있던 것은 그대로 (꺼 둔 것도)", was.every((w) => { const p = now.find((q) => q.id === w.id); return p && p.enabled === w.enabled && p.version === w.version && p.installedAt === w.installedAt; }) && P.sh("claude mcp get my-docs").out === mcp, now);
  const x = P.setup("--remove --yes");
  check("되돌리면 처음 상태", x.rc === 0 && same(ids(P), was.map((w) => w.id)) && P.sh("claude plugin marketplace list").out.includes("anthropic-agent-skills") && P.sh("claude mcp get my-docs").out === mcp, x.out);
}

if (part("old")) {
  console.log("\n7. 예제 묶음이 기본이던 때의 명령으로 깐 컴퓨터");
  const OLD = "npx -y github:ghk0409/team-ai-toolkit-mcp#3214293eca883e1c419c1fb4834964684d8ba89c setup --yes", EX = "example-skills@anthropic-agent-skills";
  const P = place("old"), o = P.sh(OLD);
  check("예전 명령으로 설치", o.rc === 0 && same(ids(P), [...ALL, EX]), o.out);
  const was = P.list(), set = hash(P.settings()), r = P.setup("--yes");
  console.log(r.out.replace(/^/gm, "    | "));
  check("다시 실행해도 아무것도 안 바뀌고, 빼는 법을 알려 줌", r.rc === 0 && hash(P.settings()) === set && same(ids(P), was.map((p) => p.id)) && r.out.includes("설치할 것이 없어요") && r.out.includes(`claude plugin uninstall ${EX}`), r.out);
  const u = P.sh(`claude plugin uninstall ${EX}`), r2 = P.setup("--yes");
  check("알려 준 한 줄로 예제 묶음만 빠지고, 안내도 사라짐", u.rc === 0 && same(ids(P), ALL) && r2.rc === 0 && same(ids(P), ALL) && !r2.out.includes("example-skills"), u.out + r2.out);
  const Q = place("old-remove"), q = Q.sh(OLD), x = Q.setup("--remove --yes");
  console.log(x.out.replace(/^/gm, "    | "));
  check("새 --remove가 예제 묶음까지 모두 지움", q.rc === 0 && x.rc === 0 && !Q.list().length && !Object.keys(Q.servers()).length && !Q.settings().includes("anthropic-agent-skills") && !fs.existsSync(path.join(Q.home, ".claude/team-ai-toolkit-setup.json")), x.out);
}

if (part("fail") && !win) {
  console.log("\n5. 도구 하나가 실패할 때");
  const P = place("fail", { shim: "install security-guidance@" });
  const r = P.setup("--yes"), rest = ALL.filter((id) => !id.startsWith("security-guidance"));
  console.log(r.out.split("결과")[1]?.replace(/^/gm, "    | "));
  check("나머지는 설치하고, 실패한 것을 말함", r.rc === 1 && same(ids(P), rest) && /✗ security-guidance/.test(r.out) && r.out.includes("pretend outage"), r.out);
  const r2 = P.setup("--yes", { noShim: true });
  check("다시 실행하면 빠진 것만 설치", r2.rc === 0 && same(ids(P), ALL) && (r2.out.match(/설치 중/g) || []).length === 1, r2.out);
  const Q = place("fail-market", { shim: "marketplace add anthropics/skills" });
  const q = Q.setup("--yes");
  check("마켓 하나를 못 등록해도 나머지는 설치", q.rc === 1 && same(ids(Q), ALL.filter((id) => id.endsWith("@claude-plugins-official"))) && /✗ Anthropic Skills/.test(q.out), q.out);

  console.log("\n6. Claude Code가 없을 때");
  const N = place("none"), node = path.join(N.home, "node-only"); fs.mkdirSync(node);
  for (const b of ["node", "npx", "npm"]) { const w = spawnSync("bash", ["-c", `command -v ${b}`], { encoding: "utf8" }).stdout.trim(); fs.symlinkSync(fs.realpathSync(w), path.join(node, b)); }
  const z = N.setup("--yes", { env: { PATH: `${node}:/usr/bin:/bin` } });
  check("설치하지 않고 이유를 말함", z.rc === 1 && z.out.includes("Claude Code를 찾지 못했어요"), z.out);
}
try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch {}
console.log(fail ? `\n실패 ${fail}건` : "\n모두 통과했어요.");
process.exitCode = fail ? 1 : 0;
