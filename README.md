# 팀 AI 툴킷 MCP

팀 AI 툴킷 페이지의 내용을 에이전트(Claude Code, Codex, Gemini CLI 등)가 대화 중에 직접 꺼내 쓰게 해 주는 **읽기 전용 MCP 서버**예요.
내 컴퓨터에서 돌고, 인터넷에 아무것도 쓰지 않아요.

## 들어 있는 기능 3개

| 기능 | 하는 일 | 이렇게 물어보면 써요 |
|---|---|---|
| `recommend_tools` | 상황에 맞는 도구를 추천해요. 언제 쓰는지, 주의할 점, 첫 설치 명령, 대안을 함께 줘요. 상황 없이 부르면 팀 기본 스택(+역할별 추가 도구)을 보여 줘요 | "AI가 오래된 API로 코드를 짜는데 뭘 깔면 돼?" |
| `get_tool` | 도구 하나의 설치 명령 전체, 사용 명령, 지원 에이전트, 필요한 것, 링크, 라이선스를 줘요 | "context7 Codex에 설치하는 법 알려 줘" |
| `search_terms` | 디자인·모션·개발 안전 용어(바로 쓰는 요청 문장 포함)와 UI Pattern Atlas 패턴 630개를 찾아 줘요 | "아래에서 올라오는 창을 뭐라고 불러?" |

기능을 3개로만 둔 이유: MCP 기능 설명은 대화마다 에이전트에게 실려서 그만큼 토큰을 써요. 이 서버의 기능 설명은 전부 합쳐 약 3KB예요.

데이터(2026-12-21 기준): 도구 119개, 툴킷 용어 103개, UI 패턴·UX 개념 630개.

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

### 방법 2. 내려받아 붙이기 (업데이트가 확실해요)

```bash
git clone https://github.com/ghk0409/team-ai-toolkit-mcp.git ~/team-ai-toolkit-mcp
cd ~/team-ai-toolkit-mcp && npm install
claude mcp add team-toolkit -s user -- node ~/team-ai-toolkit-mcp/server.mjs
```

새 데이터가 올라오면 `cd ~/team-ai-toolkit-mcp && git pull`만 하면 돼요.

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

## 데이터 갱신

서버는 `data/` 폴더의 파일 세 개를 읽어요. 툴킷 페이지가 쓰는 데이터와 같은 파일이에요.

| 파일 | 내용 | 원본 |
|---|---|---|
| `data/data.json` | 도구, 팀 기본 스택, 상황별 추천, 게시물 목록 | 페이지의 `data.json` 그대로 |
| `data/atlas.json` | UI Pattern Atlas 패턴 630개 | 페이지의 `atlas.json` 그대로 |
| `data/terms.json` | 툴킷 용어 사전 | 페이지 `app.js` 맨 위 용어 상수에서 뽑아 만듦 |

툴킷 페이지에 게시물이 추가되면 페이지 원본 폴더를 가리켜 동기화하고 올리면 돼요.

```bash
npm run sync -- /path/to/agent-toolkit   # data.json, atlas.json, app.js가 있는 폴더
npm test                                 # 서버를 띄워 세 기능을 실제로 불러 봐요
git add data && git commit -m "툴킷 데이터 갱신" && git push
```

### 재설치 없이 늘 최신 데이터 쓰기

서버는 시작할 때 이 저장소의 최신 `data/`를 깃허브에서 먼저 읽어요(4초 안에 못 읽으면 설치된 데이터를 그대로 써요). 그래서 데이터만 바뀐 거라면 다시 설치하지 않아도 다음 대화부터 반영돼요.

- 인터넷 없이 설치된 데이터만 쓰려면: `-e TOOLKIT_DATA_URL=off`
- 다른 폴더의 데이터를 쓰려면: `-e TOOLKIT_DATA_DIR=/폴더/경로` (그 폴더에 위 세 파일이 있어야 해요)

## 폴더 구조

```
server.mjs              MCP 서버(stdio). 기능 3개
lib/data.mjs            데이터 읽기 (깃허브 최신 data/ → TOOLKIT_DATA_DIR → 설치된 data/)
lib/search.mjs          한국어·영어 검색(단어 + 두 글자 조각, 드문 말에 가중치)
data/                   툴킷 데이터와 UI Pattern Atlas 라이선스
scripts/sync-data.mjs   페이지 원본에서 data/ 만들기
scripts/smoke-test.mjs  서버를 띄워 기능을 실제로 불러 보는 시험
```

## 출처와 라이선스

- 패턴 데이터(`data/atlas.json`)는 [UI Pattern Atlas](https://github.com/ydj515/ui-pattern-atlas)(MIT, © 2026 ydj515)의 2026-12-20 커밋 `6aa8849`에서 이름·설명·분류를 옮긴 것이에요. 라이선스 전문은 `data/ATLAS-LICENSE`에 있어요. `search_terms` 결과에도 출처를 표시해요. UI Pattern Atlas는 자체 MCP도 제공하니, 패턴 코드까지 필요하면 함께 쓰면 좋아요.
- 도구 정보의 설치·사용 명령은 각 도구의 공식 README·문서에서 옮겼고, `get_tool` 결과에 명령 출처 주소가 함께 나와요.
- 스크립트를 바로 실행하는 설치 명령(`curl ... | bash` 등)에는 결과에 확인 안내가 붙어요.
