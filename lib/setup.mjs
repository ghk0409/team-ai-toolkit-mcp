// 팀 기본 도구를 Claude Code에 한 번에 설치하고, 이 명령이 설치한 것만 되돌려요.
// 직접 내려받는 것은 없어요. 공식 `claude plugin …`과 `claude mcp …` 명령만 차례로 부르고, 도구는 원래 있던 곳에서 받아요.
// 토큰이나 비밀번호는 묻지도, 저장하지도, 화면에 찍지도 않아요.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";

const OFFICIAL = "claude-plugins-official", SKILLS = "anthropic-agent-skills";
const MARKETS = { [OFFICIAL]: "anthropics/claude-plugins-official", [SKILLS]: "anthropics/skills" };

// data.json의 guide.base와 같은 도구예요. 기본 스택을 바꾸면 여기도 고쳐요 (npm test가 다르면 알려 줘요).
// add: 설치할 것. "이름@마켓"은 플러그인, "mcp:이름"은 SERVERS의 주소를 MCP로 붙여요.
// auto: 설치하면 저절로 도는 것. mcp: 이미 MCP로 붙여 쓰는지 알아보는 글자.
// 공식 마켓의 Context7 플러그인은 로그인을 해야 연결돼요(2026-12-29에 확인). 이 주소는 로그인 없이 돼서 MCP로 바로 붙여요.
export const SERVERS = { "mcp:context7": "https://mcp.context7.com/mcp" };
export const BASE = [
  { id: "superpowers", n: "Superpowers", add: [`superpowers@${OFFICIAL}`], auto: "대화를 시작할 때마다 훅이 돌아서, 계획 → 테스트 → 구현 순서로 일하게 해요" },
  { id: "context7", n: "Context7", add: ["mcp:context7"], mcp: /context7\.com\/mcp|@upstash\/context7-mcp/i, auto: "문서를 찾을 때 Context7 서버(mcp.context7.com)에 물어봐요" },
  { id: "playwright", n: "Playwright MCP", add: [`playwright@${OFFICIAL}`], mcp: /@playwright\/mcp/i, auto: "Claude Code를 켤 때 npx로 브라우저 조작 서버를 띄워요" },
  { id: "githubmcp", n: "GitHub MCP Server", add: [`github@${OFFICIAL}`], mcp: /api\.githubcopilot\.com\/mcp|github-mcp-server/i, auto: "GitHub 토큰을 넣기 전에는 연결되지 않아요" },
  { id: "codereview", n: "code-review", add: [`code-review@${OFFICIAL}`], auto: "저절로 도는 것은 없어요. /code-review:code-review로 불러요" },
  { id: "securityguidance", n: "security-guidance", add: [`security-guidance@${OFFICIAL}`], auto: "파일을 고칠 때마다 훅이 위험한 코드를 찾아요. 답이 끝날 때와 커밋할 때는 AI가 바뀐 코드를 봐서 사용량이 들어요(Python 3.10 이상). 처음 켤 때 Python 패키지를 내려받아요" },
  { id: "anthropicskills", n: "Anthropic Skills", add: [`document-skills@${SKILLS}`], auto: "문서 스킬 4개(워드·엑셀·PPT·PDF)의 짧은 설명이 대화마다 실려요" },
  { id: "ccusage", n: "ccusage", run: "npx ccusage@latest" },
];
// 예전에는 이 명령이 설치했지만 기본에서 뺀 것. 다시 실행해도 지우지 않고 빼는 법만 알려 줘요. --remove는 기록을 보고 지워요.
const RETIRED = { [`example-skills@${SKILLS}`]: "Anthropic Skills 예제 묶음. 빼면 대화마다 1,000토큰쯤 줄어요" };
const MIN = [2, 1, 144]; // security-guidance가 요구하는 버전
const CMD = "npx -y github:ghk0409/team-ai-toolkit-mcp setup";
const HELP = `팀 기본 도구를 Claude Code에 한 번에 설치해요.

  ${CMD}              설치할 것을 보여 주고, 물어본 뒤에 설치
  ${CMD} --dry-run    보여 주기만
  ${CMD} --yes        묻지 않고 설치
  ${CMD} --remove     이 명령이 설치한 것만 지우기`;

const win = process.platform === "win32";
const run = (cmd, args) => {
  const o = { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300000, maxBuffer: 64e6 };
  // 윈도우의 claude.cmd는 셸을 거쳐야 열려요. 인수는 모두 이 파일에 적힌 글자이거나 플러그인 이름이에요.
  const r = win ? spawnSync([cmd, ...args].join(" "), { ...o, shell: true }) : spawnSync(cmd, args, o);
  return { ok: r.status === 0, out: r.stdout || "", err: r.stderr || "" };
};
const claude = (...a) => run("claude", a);
const json = (r) => { try { const v = JSON.parse(r.out); return Array.isArray(v) ? v : null; } catch { return null; } };
const say = (s = "") => console.log(s);
class Stop extends Error {}

/** 실패한 명령이 남긴 말에서 이유 한 줄만. */
const why = (r) => {
  const l = (r.err + "\n" + r.out).split("\n").map((x) => x.replace(/^.*?(✘|✗|×)\s*/, "").trim()).filter(Boolean);
  return (l.find((x) => /fail|error|not found|cannot|denied|refus|block/i.test(x)) || l.at(-1) || "이유를 알려 주지 않았어요").slice(0, 300);
};

const configDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
const recordFile = () => path.join(configDir(), "team-ai-toolkit-setup.json");
const readRecord = () => {
  let r = {}; try { r = JSON.parse(fs.readFileSync(recordFile(), "utf8")); } catch {}
  const strings = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === "string") : []);
  return { items: strings(r.items), marketplaces: strings(r.marketplaces) };
};
const writeRecord = (r) => {
  if (!r.items.length && !r.marketplaces.length) return fs.rmSync(recordFile(), { force: true });
  fs.mkdirSync(configDir(), { recursive: true });
  fs.writeFileSync(recordFile(), JSON.stringify({ note: "팀 AI 툴킷 setup이 설치한 것. --remove가 이 목록만 지워요.", ...r }, null, 2) + "\n");
};

/** 모든 프로젝트에서 쓰는 플러그인만. 한 프로젝트에만 깐 것은 다른 곳에서 안 켜져서 세지 않아요. */
const installed = () => {
  const l = json(claude("plugin", "list", "--json"));
  if (!l) throw new Stop("설치된 플러그인 목록을 읽지 못했어요. claude update로 Claude Code를 올린 뒤 다시 해 보세요.");
  return l.filter((p) => typeof p.id === "string" && p.scope !== "project" && p.scope !== "local");
};
const markets = () => (json(claude("plugin", "marketplace", "list", "--json")) || []).map((m) => m.name);
/** 모든 프로젝트용으로 붙여 둔 MCP의 이름과 주소·명령. 헤더와 환경 변수(토큰이 있을 수 있는 곳)는 보지 않아요. */
const userMcp = () => {
  const f = path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), ".claude.json");
  try { return Object.entries(JSON.parse(fs.readFileSync(f, "utf8")).mcpServers || {}).map(([name, s]) => ({ name, at: [s.url, s.command, ...(s.args || [])].filter(Boolean).join(" ") })); } catch { return []; }
};

const market = (id) => id.split("@")[1]; // MCP면 undefined
const label = (id) => (SERVERS[id] ? `MCP ${SERVERS[id]}` : id);
const add = (id) => SERVERS[id] ? claude("mcp", "add", "--scope", "user", "--transport", "http", id.slice(4), SERVERS[id]) : claude("plugin", "install", id);
const drop = (id) => SERVERS[id] ? claude("mcp", "remove", "--scope", "user", id.slice(4)) : claude("plugin", "uninstall", id);
/** 지금 있는 것 가운데 우리가 쓰는 이름(id)과 똑같은 것. MCP는 주소까지 같아야 해요. */
const current = () => [...installed(), ...userMcp().map((s) => ({ id: `mcp:${s.name}`, at: s.at })).filter((s) => SERVERS[s.id] === s.at)];

function checkClaude() {
  const v = claude("--version");
  const n = /(\d+)\.(\d+)\.(\d+)/.exec(v.out)?.slice(1).map(Number);
  if (!v.ok || !n) throw new Stop("Claude Code를 찾지 못했어요. 먼저 설치해 주세요: https://code.claude.com/docs/en/setup");
  const d = n.map((x, i) => x - MIN[i]).find((x) => x) || 0;
  if (d < 0) throw new Stop(`Claude Code ${MIN.join(".")} 이상이 필요해요. 지금은 ${n.join(".")}이에요. claude update로 올린 뒤 다시 해 보세요.`);
}

async function confirm(q, yes) {
  if (yes) return true;
  if (!process.stdin.isTTY || !process.stdout.isTTY) { say("\n물어볼 수 없는 곳이라 여기서 멈췄어요. 이대로 진행하려면 끝에 --yes를 붙여 다시 실행하세요."); return false; }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const closed = new Promise((res) => rl.once("close", () => res("n"))); // Ctrl+C
  const a = (await Promise.race([rl.question(`\n${q} [Y/n] `).catch(() => "n"), closed])).trim().toLowerCase();
  rl.close();
  if (a === "" || a === "y" || a === "yes" || a === "ㅛ") return true;
  say("그만뒀어요. 바뀐 것은 없어요.");
  return false;
}

/** 도구마다 새로 깔 플러그인(add)과 이미 있어서 그대로 둘 것(have)을 나눠요. */
function makePlan() {
  const list = installed(), mcp = userMcp();
  return BASE.filter((t) => t.add).map((t) => {
    const have = [], need = [];
    const m = t.mcp && mcp.find((s) => t.mcp.test(s.at) || t.add.includes(`mcp:${s.name}`));
    for (const id of t.add) {
      // 같은 플러그인을 다른 마켓에서 이미 깔았을 수도 있어요
      const name = id.replace("mcp:", "").split("@")[0];
      const p = list.find((x) => x.id === id) || list.find((x) => x.id.split("@")[0] === name);
      if (p) have.push(p.id + (p.enabled === false ? ", 꺼 둔 상태" : ""));
      else if (m) have.push(`MCP "${m.name}"`);
      else need.push(id);
    }
    return { ...t, have, add: need };
  });
}

function showPlan(plan) {
  say("팀 기본 도구 설치 (Claude Code, 내 컴퓨터의 모든 프로젝트)\n");
  const fresh = plan.filter((t) => t.add.length), keep = plan.filter((t) => !t.add.length);
  if (fresh.length) {
    say("설치할 것");
    for (const t of fresh) say(`  + ${t.n}  (${t.add.map(label).join(", ")})\n      ${t.auto}`);
  }
  if (keep.length) {
    say(`${fresh.length ? "\n" : ""}이미 있어서 그대로 둘 것`);
    for (const t of keep) say(`  = ${t.n}  (${t.have.join(", ")})`);
  }
  const free = BASE.filter((t) => t.run);
  say("\n설치하지 않는 것");
  for (const t of free) say(`  - ${t.n}  쓸 때마다 ${t.run}로 바로 실행해요`);
  const src = [...new Set(fresh.flatMap((t) => t.add.map(market)).filter(Boolean))];
  if (src.length) say(`\n받는 곳: ${src.map((m) => `github.com/${MARKETS[m]}`).join(", ")}`);
}

function logins(done) {
  const has = (id) => done.includes(id), L = [];
  if (has("codereview") && !run("gh", ["auth", "status"]).ok) L.push("code-review: GitHub CLI(https://cli.github.com)를 깔고 터미널에서 gh auth login");
  if (has("githubmcp") && !process.env.GITHUB_PERSONAL_ACCESS_TOKEN) L.push("GitHub MCP: https://github.com/settings/personal-access-tokens/new 에서 꼭 필요한 권한만 준 토큰을 만들고,\n     환경 변수 GITHUB_PERSONAL_ACCESS_TOKEN에 넣은 뒤 Claude Code를 다시 켜요. 토큰을 대화창에 붙여 넣지는 마세요");
  return L;
}

async function install({ yes, dry }) {
  checkClaude();
  const plan = makePlan(), todo = plan.filter((t) => t.add.length);
  showPlan(plan);
  const old = readRecord().items.filter((id) => RETIRED[id] && current().some((p) => p.id === id));
  if (old.length) say(`\n이제 기본이 아니지만 그대로 둔 것${old.map((id) => `\n  · ${RETIRED[id]}\n      안 쓰면 이렇게 빼요: claude plugin uninstall ${id}`).join("")}`);
  if (dry) return 0;
  const failed = [], ok = [];
  if (todo.length) {
    if (!run("git", ["--version"]).ok) throw new Stop("git이 필요해요. 설치한 뒤 다시 해 보세요: https://git-scm.com/downloads");
    if (!(await confirm("설치할까요?", yes))) return yes ? 1 : 0;
    say();
    const rec = readRecord(), known = markets(), broken = {};
    for (const m of new Set(todo.flatMap((t) => t.add.map(market)).filter(Boolean))) {
      if (known.includes(m)) continue;
      say(`마켓 등록 중: ${MARKETS[m]}`);
      const r = claude("plugin", "marketplace", "add", MARKETS[m]);
      if (!r.ok) { broken[m] = `마켓(${MARKETS[m]})을 등록하지 못했어요. ${why(r)}`; continue; }
      rec.marketplaces = [...new Set([...rec.marketplaces, m])]; writeRecord(rec);
    }
    const bad = {};
    for (const t of todo) for (const id of t.add) {
      const m = market(id);
      if (broken[m]) { bad[id] = broken[m]; continue; }
      say(`설치 중: ${label(id)}`);
      let r = add(id);
      // 마켓 목록이 오래됐거나 인터넷이 잠깐 끊겼을 수 있어서 한 번만 더 해 봐요
      if (!r.ok && m) { claude("plugin", "marketplace", "update", m); r = add(id); }
      if (!r.ok) { bad[id] = why(r); continue; }
      rec.items = [...new Set([...rec.items, id])]; writeRecord(rec);
    }
    // 명령이 끝났다는 말만 믿지 않고, 목록에 켜진 상태로 있는지 다시 봐요
    const now = current();
    for (const t of todo) {
      const errs = t.add.flatMap((id) => {
        if (bad[id]) return [`${label(id)}: ${bad[id]}`];
        const p = now.find((x) => x.id === id);
        return !p ? [`${label(id)}: 설치 목록에 없어요`] : p.enabled === false ? [`${id}: 꺼져 있어요`] : p.errors?.length ? [`${id}: ${String(p.errors[0]?.message || p.errors[0]).slice(0, 300)}`] : [];
      });
      errs.length ? failed.push({ ...t, errs }) : ok.push(t);
    }
    say("\n결과");
    for (const t of ok) say(`  ✓ ${t.n}`);
    for (const t of plan.filter((x) => !x.add.length)) say(`  = ${t.n}  이미 있던 것`);
    for (const t of failed) say(`  ✗ ${t.n}\n${t.errs.map((e) => `      ${e}`).join("\n")}`);
    if (failed.length) say(`\n${failed.length}개는 설치하지 못했어요. 같은 명령을 다시 실행하면 빠진 것만 해 봐요.`);
  } else say("\n모두 이미 있어서 설치할 것이 없어요.");
  const L = logins(plan.filter((t) => !failed.some((f) => f.id === t.id)).map((t) => t.id));
  if (L.length) say(`\n이제 직접 할 것\n${L.map((x, i) => `  ${i + 1}. ${x}`).join("\n")}`);
  if (ok.length) say("\nClaude Code를 새로 켜면 쓸 수 있어요.");
  if (readRecord().items.length) say(`되돌리기: ${CMD} --remove`);
  return failed.length ? 1 : 0;
}

async function remove({ yes, dry }) {
  checkClaude();
  const rec = readRecord(), here = current().map((p) => p.id);
  const gone = rec.items.filter((id) => here.includes(id));
  if (!gone.length && !rec.marketplaces.length) { writeRecord({ items: [], marketplaces: [] }); say("이 명령으로 설치한 것이 없어서 지울 것도 없어요."); return 0; }
  const mk = rec.marketplaces.filter((m) => m !== OFFICIAL);
  say("이 명령이 설치한 것만 지워요. 원래 있던 것은 그대로 둬요.\n");
  for (const id of gone) say(`  - ${label(id)}`);
  for (const m of mk) say(`  - 마켓 ${m} (다른 플러그인이 쓰고 있으면 남겨요)`);
  if (rec.marketplaces.includes(OFFICIAL)) say("\n공식 마켓 등록은 남겨요. Claude Code가 원래 스스로 등록해 두는 곳이에요.");
  if (dry) return 0;
  if (!(await confirm("지울까요?", yes))) return 0;
  say();
  const failed = [];
  for (const id of gone) {
    const r = drop(id);
    const still = current().some((p) => p.id === id);
    say(still ? `  ✗ ${label(id)}: ${why(r)}` : `  ✓ ${label(id)}`);
    if (still) failed.push(id);
  }
  const all = json(claude("plugin", "list", "--json")) || [];
  const keep = mk.filter((m) => {
    if (failed.some((id) => id.endsWith("@" + m))) return true;
    if (!markets().includes(m) || all.some((p) => String(p.id).endsWith("@" + m))) return false;
    const r = claude("plugin", "marketplace", "remove", m);
    say(r.ok ? `  ✓ 마켓 ${m}` : `  ✗ 마켓 ${m}: ${why(r)}`);
    return !r.ok;
  });
  writeRecord({ items: failed, marketplaces: keep });
  const bad = failed.length + keep.length;
  say(bad ? "\n지우지 못한 것이 있어요. 같은 명령을 다시 실행해 보세요." : "\n다 지웠어요. 켜 둔 Claude Code는 다시 켜야 반영돼요.");
  say("GitHub 토큰이나 gh 로그인을 해 두었다면 그대로 남아 있어요.");
  return bad ? 1 : 0;
}

export async function main(args) {
  const known = ["--yes", "-y", "--dry-run", "--remove", "--help", "-h"], odd = args.filter((a) => !known.includes(a));
  const o = { yes: args.includes("--yes") || args.includes("-y"), dry: args.includes("--dry-run") };
  if (odd.length || args.includes("--help") || args.includes("-h")) { say(odd.length ? `모르는 옵션이에요: ${odd.join(" ")}\n\n${HELP}` : HELP); process.exitCode = odd.length ? 2 : 0; return; }
  try { process.exitCode = await (args.includes("--remove") ? remove(o) : install(o)); }
  catch (e) { if (!(e instanceof Stop)) throw e; console.error(e.message); process.exitCode = 1; }
}
