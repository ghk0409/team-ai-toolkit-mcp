# 팀 AI 툴킷 MCP

팀 AI 툴킷 페이지의 내용을 에이전트(Claude Code, Codex, Gemini CLI 등)가 대화 중에 직접 꺼내 쓰게 해 주는 **읽기 전용 MCP 서버**예요.
내 컴퓨터에서 돌고, 인터넷에 아무것도 쓰지 않아요.

## 들어 있는 기능 3개

| 기능 | 하는 일 | 이렇게 물어보면 써요 |
|---|---|---|
| `recommend_tools` | 팀이 고른 도구를 주제별로 보여 줘요. 켜 두기만 해도 대화마다 2,000토큰이 넘게 드는 도구에는 그 숫자가 붙어요. 에이전트가 주제 26개 중에서 직접 골라(`topic`) 그 목록에서 맞는 것만 추천해요. 맞는 게 없으면 없다고 해요. 보안이나 라이선스를 살펴봐야 하는 도구에는 `보안 확인`, `라이선스 확인` 표시가 붙고, 이유는 `get_tool`에 나와요. 아무것도 안 넣으면 팀 기본 스택(+역할별 추가 도구)을 보여 줘요 | "AI가 오래된 API로 코드를 짜는데 뭘 깔면 돼?" |
| `get_tool` | 도구 하나의 설치 명령 전체, 사용 명령, 지원 에이전트, 필요한 것, 링크, 라이선스를 줘요 | "context7 Codex에 설치하는 법 알려 줘" |
| `search_terms` | 디자인·모션·개발 안전 용어(바로 쓰는 요청 문장 포함)와 UI Pattern Atlas 패턴 630개를 찾아 줘요. `group`을 주면 점검표를 통째로 줘요(예: 화면 점검, 개발 안전 용어) | "아래에서 올라오는 창을 뭐라고 불러?" |

기능을 3개로만 둔 이유: MCP 기능 설명은 대화마다 에이전트에게 실려서 그만큼 토큰을 써요. 이 서버의 기능 설명은 전부 합쳐 약 3,400자예요. 그중 900자쯤은 주제 목록이에요. 에이전트가 알맞은 주제를 바로 고르는 데 쓰여서 남겨 뒀어요.

데이터(2026-12-28 기준): 도구 206개, 툴킷 용어 432개, UI 패턴·UX 개념 630개.

## 이렇게 물어보세요

연결한 뒤에는 평소처럼 한국어로 물으면 에이전트가 알맞은 기능을 골라 불러요. 안 불리면 문장에 "팀 툴킷으로"나 "team-toolkit MCP로"를 붙여 주세요.

| 하고 싶은 것 | 예시 문장 |
|---|---|
| 도구 추천 | 새 기능 만들기 전에 계획부터 잡게 해 주는 도구를 팀 툴킷에서 추천해 줘. |
| 에이전트를 정해 추천 | AI가 오래된 API로 코드를 짜. Codex에서 쓸 수 있는 도구로 추천해 줘. |
| 팀 기본 스택 | 디자인 역할이 처음 깔아 둘 도구 목록을 팀 툴킷에서 보여 줘. |
| 도구 상세 | context7을 Codex에 설치하는 명령과 쓰는 법 알려 줘. |
| 용어 찾기 | 아래에서 올라오는 창을 정확히 뭐라고 불러? 에이전트에게 줄 요청 문장도 같이 줘. |
| 패턴 찾기 | 삭제하기 전에 한 번 더 묻는 확인 창 패턴을 찾아서 이 화면에 맞게 적용해 줘. |
| 개발 안전 점검 | API 키 노출을 점검할 때 쓰는 요청 문장을 팀 툴킷에서 찾아서 이 저장소에 바로 실행해 줘. |
| 화면 점검 | 방금 만든 화면을 팀 툴킷의 화면 점검 목록으로 확인하고 빠진 것만 고쳐 줘. |
| 이어서 맡기기 | 랜딩 페이지에 움직이는 제품 데모를 넣고 싶어. 팀 툴킷에서 도구를 골라 주고, 설치 명령은 실행하기 전에 나한테 보여 줘. |

같은 안내가 [팀 AI 툴킷 페이지의 MCP 연결 화면](https://toolkit.weissflow.dev/#mcp)에도 복사 버튼과 함께 있어요.

## 준비물

- Node.js 18 이상 (`node -v`로 확인)

## 연결하기

### 방법 1. 한 줄로 붙이기 (npx)

```bash
claude mcp add team-toolkit -s user -- npx -y github:ghk0409/team-ai-toolkit-mcp
```

- `-s user`를 붙이면 모든 프로젝트에서 쓸 수 있어요. 빼면 지금 폴더에서만 써요.
- 처음 한 번은 내려받느라 몇십 초 걸릴 수 있어요.
- 저장소가 비공개면 그 컴퓨터의 git이 저장소에 접근할 수 있어야 해요(SSH 키나 `gh auth login`).

### 방법 2. 내려받아 붙이기

```bash
git clone https://github.com/ghk0409/team-ai-toolkit-mcp.git ~/team-ai-toolkit-mcp
cd ~/team-ai-toolkit-mcp && npm install
claude mcp add team-toolkit -s user -- node ~/team-ai-toolkit-mcp/server.mjs
```

데이터는 시작할 때마다 툴킷 페이지(toolkit.weissflow.dev)에서 읽으니, `git pull`은 서버 코드가 바뀌었을 때만 하면 돼요.

### 연결 확인

```bash
claude mcp list
```

`team-toolkit: ... - ✓ Connected`가 보이면 돼요. 대화창에서는 `/mcp`로도 볼 수 있어요.

### Codex에 붙이기

`~/.codex/config.toml`에 추가해요 ([Codex MCP 문서](https://developers.openai.com/codex/mcp)).

```toml
[mcp_servers.team-toolkit]
command = "npx"
args = ["-y", "github:ghk0409/team-ai-toolkit-mcp"]
```

방법 2로 받았다면 `command = "node"`, `args = ["/Users/나/team-ai-toolkit-mcp/server.mjs"]`처럼 전체 경로를 써요.

### Gemini CLI에 붙이기

([Gemini CLI MCP 문서](https://geminicli.com/docs/tools/mcp-server/))

`~/.gemini/settings.json`에 추가해요.

```json
{
  "mcpServers": {
    "team-toolkit": { "command": "npx", "args": ["-y", "github:ghk0409/team-ai-toolkit-mcp"] }
  }
}
```

방법 2로 받았다면 명령 한 줄로도 돼요: `gemini mcp add -s user team-toolkit node ~/team-ai-toolkit-mcp/server.mjs`

### 그 밖의 에이전트

Cursor, Windsurf, VS Code 등 MCP를 지원하는 곳이면 같은 방식(명령 `npx`, 인수 `-y github:ghk0409/team-ai-toolkit-mcp`)으로 붙일 수 있어요. 각 도구의 MCP 설정 화면을 따라 하세요.

## 팀 기본 도구 한 번에 설치 (setup)

팀 기본 스택 8개를 Claude Code에 한 번에 준비하는 명령이에요. MCP 서버와는 따로 돌고, 이 명령만 내 컴퓨터에 설치를 해요.

```bash
npx -y github:ghk0409/team-ai-toolkit-mcp setup
```

무엇을 설치할지, 설치하면 저절로 도는 것이 무엇인지 먼저 보여 주고 물어봐요. 이미 있는 도구는 건드리지 않고, 여러 번 실행해도 괜찮아요. 하나가 실패해도 나머지는 설치하고, 다시 실행하면 빠진 것만 해 봐요.

| 옵션 | 하는 일 |
|---|---|
| `--dry-run` | 보여 주기만 하고 끝내요 |
| `--yes` | 묻지 않고 설치해요 |
| `--remove` | 이 명령이 설치한 것만 지워요. 원래 있던 것은 남겨요 |

| 도구 | 설치하는 것 | 저절로 도는 것 |
|---|---|---|
| Superpowers | 플러그인(공식 마켓) | 대화를 시작할 때 훅 |
| Context7 | MCP 주소(로그인 없이 연결) | 없음 |
| Playwright MCP | 플러그인(공식 마켓) | 켤 때 npx로 서버 |
| GitHub MCP Server | 플러그인(공식 마켓) | 없음. 토큰을 넣기 전에는 연결 실패로 보여요 |
| code-review | 플러그인(공식 마켓) | 없음 |
| security-guidance | 플러그인(공식 마켓) | 파일을 고칠 때, 답이 끝날 때, 커밋할 때 훅. AI 검토는 사용량이 들고 Python 3.10 이상이 필요해요 |
| Anthropic Skills | 플러그인 1개(anthropics/skills의 문서 스킬) | 스킬 4개의 짧은 설명이 대화마다 실려요 |
| ccusage | 설치 안 함 | 쓸 때 `npx ccusage@latest` |

- **설치 뒤 직접 할 것:** code-review는 [GitHub CLI](https://cli.github.com)에서 `gh auth login`, GitHub MCP는 [토큰](https://github.com/settings/personal-access-tokens/new)을 만들어 환경 변수 `GITHUB_PERSONAL_ACCESS_TOKEN`에 넣기. setup은 토큰을 묻거나 저장하지 않아요.
- **예제 묶음(example-skills)은 2026-12-30에 뺐어요:** 대화마다 1,000토큰쯤 들어서예요. skill-creator 같은 예제 스킬이 필요하면 `claude plugin install example-skills@anthropic-agent-skills`로 따로 깔아요. 예전에 이 명령으로 깔았다면 다시 실행해도 그대로 남아 있고, `claude plugin uninstall example-skills@anthropic-agent-skills`로 뺄 수 있어요. `--remove`는 이것도 함께 지워요.
- **필요한 것:** Claude Code 2.1.144 이상, Node.js 18 이상, git
- **다른 에이전트:** Claude Code용이에요. Codex 등은 도구마다 `get_tool`로 설치 명령을 확인하세요.
- **업데이트:** 도구를 복사해 두지 않고 `claude plugin …` 명령으로 원래 마켓에서 받아요. 두 마켓 모두 Claude Code가 기본으로 자동 업데이트해요.
- **기록:** 무엇을 설치했는지는 `~/.claude/team-ai-toolkit-setup.json`에 이름만 남겨요. `--remove`가 이 목록을 봐요.
- **기본 스택을 바꿀 때:** 툴킷 `data.json`의 `guide.base`와 `lib/setup.mjs`의 `BASE`를 함께 고쳐요. 다르면 `npm test`가 실패로 알려 줘요.

플러그인 하나가 다른 플러그인을 불러오게 묶는 방법(`dependencies`)도 해 봤어요. 마켓 두 개를 먼저 등록해야 하고, 하나라도 빠지면 묶음이 켜지지 않아서 쓰지 않았어요.

**시험:** Actions → 기본 도구 설치 시험 → Run workflow. 빈 컴퓨터에서 처음 설치, 다시 실행, 일부가 이미 있을 때, 하나가 실패할 때, 예전 버전으로 깔았을 때, 되돌리기를 돌려 봐요. 예약은 없어요.

2026-12-30 결과(Claude Code 2.1.358): Linux와 Mac은 모두 통과했고, 켜 두면 드는 토큰은 합쳐서 1,478로 나왔어요. Windows는 설치와 되돌리기까지 됐지만, Playwright의 첫 연결이 30초를 넘겼고 security-guidance의 시작 훅이 오류로 끝난 적이 있어요. GitHub 토큰이나 로그인을 넣은 뒤의 기능은 보지 못했어요.

## 화면 점검 스킬 (screen-check)

에이전트가 화면을 만든 뒤 빈 화면, 오류, 인터넷 끊김, 글자 대비처럼 자주 빠지는 것을 스스로 확인하고 고치게 하는 스킬이에요. 점검표는 툴킷 용어 사전의 "화면 상태"와 "화면 디테일 다듬기"를 그대로 읽어요. 그래서 고칠 곳은 `terms.json` 한 곳이에요.

```bash
# Claude Code (모든 프로젝트)
npx skills add ghk0409/team-ai-toolkit-mcp --skill screen-check -a claude-code -g
# Codex (모든 프로젝트)
npx skills add ghk0409/team-ai-toolkit-mcp --skill screen-check -a codex -g
```

스킬은 설치만 해 두면 안 쓰고 넘어갈 때가 있어요. `CLAUDE.md`나 `AGENTS.md`에 이 한 줄도 넣어 주세요.

```
화면을 만들거나 고치면 끝내기 전에 screen-check 스킬로 점검해요.
```

- MCP를 연결하지 않아도 돼요. 그때는 스킬에 든 `check.mjs`가 툴킷 페이지에서 점검표를 읽어요. Node.js 18 이상이 필요해요.
- `check.mjs contrast "#글자색/#바탕색"`은 글자 대비를 계산해요.
- 새 버전은 `npx skills update screen-check -g`로 받아요. 점검표 내용은 다시 받지 않아도 바뀌어요.

2026-12-28에 화면 두 가지(할 일 앱, 미용실 예약)를 에이전트가 조건마다 여섯 번씩 만들게 하고, 어느 쪽인지 가린 채 두 채점자가 미리 정한 20가지로 코드를 채점한 결과예요. 두 채점자의 점수는 모두 같았어요.

| | MCP 0.3.0만 | 스킬과 한 줄까지 |
|---|---|---|
| 평균 점수(20점) | 18.8 | 19.7 |
| 글자 대비가 모자란 화면 | 6개 중 2개 | 0개 |
| 인터넷 끊김 안내가 없는 화면 | 6개 중 5개 | 1개 |

코드만 읽고 채점했고, 브라우저에 띄운 모습은 보지 않았어요.

## 데이터는 한 곳에서: team-ai-toolkit

데이터의 기준은 페이지 저장소 [ghk0409/team-ai-toolkit](https://github.com/ghk0409/team-ai-toolkit)예요. 서버는 시작할 때마다 그 저장소로 배포된 툴킷 페이지 [toolkit.weissflow.dev](https://toolkit.weissflow.dev)에서 파일을 직접 읽어요. 저장소 자체를 읽지 않으니, 저장소를 비공개로 돌려도 페이지가 열려 있는 한 MCP는 그대로 동작해요.

| 파일 | 내용 | 읽는 곳 |
|---|---|---|
| `data.json` | 도구, 팀 기본 스택, 상황별 추천, 게시물 목록 | https://toolkit.weissflow.dev/data.json |
| `atlas.json` | UI Pattern Atlas 패턴 630개 | https://toolkit.weissflow.dev/atlas.json |
| `terms.json` | 툴킷 용어 사전 | https://toolkit.weissflow.dev/terms.json |
| `tokens.json` | 플러그인·스킬을 켜 두면 대화마다 드는 토큰 (매달 자동으로 다시 재요) | https://toolkit.weissflow.dev/tokens.json |
| `reviews.json` | 팀원이 남긴 한 줄 후기 (사이트 관리자가 확인한 것만) | https://toolkit.weissflow.dev/reviews.json |

**게시물을 추가할 때는 team-ai-toolkit만 갱신하면 돼요.** 도구는 `data.json`, 용어는 `terms.json`을 고쳐 올리면 돼요. 페이지 배포가 끝나면(보통 1~2분) MCP도 다음 대화부터 같은 내용을 보여 줘요. 다시 설치할 필요도 없어요.

파일마다 4초 안에 못 읽으면(인터넷이 없거나 페이지가 열리지 않을 때) 이 저장소의 `data/` 폴더에 든 기본 데이터를 대신 써요. 그래서 오프라인에서도 동작해요. 이때는 답 끝에 예비 데이터로 답했다는 안내가 붙어요.

### 오프라인용 기본 데이터 맞추기

이 저장소의 `data/`는 툴킷 페이지를 못 읽을 때만 쓰는 예비 사본이에요. 평소에는 안 맞춰도 MCP가 최신 내용을 보여 줘요.

GitHub Actions가 매일 새벽 4시쯤(한국 시간) 툴킷 페이지의 데이터와 비교해서, 바뀌었을 때만 테스트를 거쳐 자동으로 커밋해요(`.github/workflows/sync-data.yml`). 바로 맞추고 싶으면 Actions 탭에서 "예비 데이터 맞추기"를 직접 실행하거나 아래처럼 해요.

```bash
npm install
npm run sync      # toolkit.weissflow.dev에서 data.json, atlas.json, terms.json, tokens.json, reviews.json을 받아 data/에 덮어써요
npm test          # 서버를 띄워 세 기능을 실제로 불러 보고, 저장해 둔 질문으로 확인해요
git add data && git commit -m "기본 데이터 맞추기" && git push
```

- 네 파일을 모두 받아 형식을 확인한 뒤에만 덮어써요. 하나라도 이상하면 아무것도 바꾸지 않아요.
- 내려받은 team-ai-toolkit 폴더에서 복사하려면 `npm run sync -- /폴더/경로`.

### 정답률 확인하기

`scripts/eval-questions.json`에 실제 작업에서 나올 법한 질문 90개(답이 "없음"인 질문 16개 포함)와 용어 질문 25개, 맞는 답이 들어 있어요. 데이터를 늘리거나 서버를 고친 뒤에 돌려 보세요.

```bash
npm run eval
```

맞는 도구가 주제에 들어 있는지, 용어를 앞쪽에서 찾는지, `claude-code`와 `Claude Code`처럼 표기만 다른 이름을 같게 보는지, 답이 얼마나 긴지를 알려 줘요. 에이전트가 최종으로 무엇을 고르는지는 이 명령만으로 알 수 없어요. 그건 에이전트에게 이 서버를 붙이고 질문을 하나씩 주어서 `ok`와 비교해요.

2026-12-28에 에이전트 두 개로 비교한 결과예요. 답이 "없음"인 질문도 포함해요.

| | 0.2.4 | 0.3.0 |
|---|---|---|
| 처음 질문 40개 정답 | 36, 37 | 35, 36 |
| 나중에 만든 질문 50개 정답 | 50, 50 | 50, 50 |
| 질문 하나에 읽은 답(처음 66개) | 2,581자, 4,416자 | 1,349자, 1,187자 |
| 이름을 `claude-code`로 보냈을 때 맞는 도구가 보인 질문 | 54개 중 30, 32 | `Claude Code`와 같음 |

최종 정답은 비슷하고, 읽는 양이 절반 아래로 줄었어요. 기능 설명을 500자쯤 줄인 0.3.1도 같은 지시문으로 90개를 다시 물었을 때 82개와 85개를 맞혀, 0.3.0의 84개와 비슷했어요.

### 읽는 곳 바꾸기

- 인터넷 없이 설치된 데이터만 쓰려면: `-e TOOLKIT_DATA_URL=off`
- 다른 곳에서 읽으려면 그 주소를 줘요(네 파일이 그 주소 바로 아래 있어야 해요): `-e TOOLKIT_DATA_URL=https://다른-주소`
- 내 컴퓨터 폴더의 데이터를 쓰려면: `-e TOOLKIT_DATA_DIR=/폴더/경로` (그 폴더에 위 파일이 있어야 해요. `tokens.json`과 `reviews.json`은 없어도 돼요)

## 폴더 구조

```
cli.mjs                 시작점. setup이면 설치, 아니면 MCP 서버
server.mjs              MCP 서버(stdio). 기능 3개
lib/setup.mjs           팀 기본 도구 한 번에 설치하기와 되돌리기
lib/data.mjs            데이터 읽기 (toolkit.weissflow.dev 최신 파일 → 못 읽으면 설치된 data/)
lib/topics.mjs          주제 목록과 에이전트 이름 맞추기
lib/search.mjs          한국어·영어 검색(단어 + 두 글자 조각, 드문 말에 가중치)
data/                   오프라인용 기본 데이터와 UI Pattern Atlas 라이선스
skills/screen-check/    화면 점검 스킬과 점검표·글자 대비를 보는 check.mjs
scripts/sync-data.mjs   툴킷 페이지에서 오프라인용 기본 데이터(data/) 맞추기
scripts/smoke-test.mjs  서버를 띄워 기능을 실제로 불러 보는 시험
scripts/setup-check.mjs 버려도 되는 컴퓨터에서 setup을 끝까지 돌려 보는 시험
scripts/eval.mjs        저장해 둔 질문(eval-questions.json)으로 답을 확인하는 시험
```

## 출처와 라이선스

- 패턴 데이터(`data/atlas.json`)는 [UI Pattern Atlas](https://github.com/ydj515/ui-pattern-atlas)(MIT, © 2026 ydj515)의 2026-12-20 커밋 `6aa8849`에서 이름·설명·분류를 옮긴 것이에요. 라이선스 전문은 `data/ATLAS-LICENSE`에 있어요. `search_terms` 결과에도 출처를 표시해요. UI Pattern Atlas는 자체 MCP도 제공하니, 패턴 코드까지 필요하면 함께 쓰면 좋아요.
- 도구 정보의 설치·사용 명령은 각 도구의 공식 README·문서에서 옮겼고, `get_tool` 결과에 명령 출처 주소가 함께 나와요.
- `get_tool`의 "설치 시험"은 팀 추천 도구를 새 리눅스 컴퓨터에 설치해 본 결과와 날짜예요. 지금 쓰는 컴퓨터에 깔려 있는지를 알려 주는 게 아니에요.
- 스크립트를 바로 실행하는 설치 명령(`curl ... | bash` 등)에는 결과에 확인 안내가 붙어요.
