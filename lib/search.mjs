// Small Korean/English text search: whole tokens plus character bigrams, weighted by rarity (IDF).
const JOSA = /(으로|에서|에게|까지|부터|처럼|보다|하고|이랑|랑|은|는|이|가|을|를|로|에|와|과|도|만|의|요)$/;

export const norm = (s) => String(s ?? "").normalize("NFKC").toLowerCase();

export function tokens(s) {
  return norm(s)
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((t) => t.replace(/^[.]+|[.]+$/g, ""))
    .map((t) => (/[가-힣]{3,}/.test(t) ? t.replace(JOSA, "") : t))
    .filter((t) => t.length >= 2);
}

export function bigrams(s) {
  const out = new Set();
  for (const w of norm(s).split(/[^\p{L}\p{N}]+/u)) {
    if (w.length === 1) continue;
    for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2));
  }
  return out;
}

// docs: [{ fields: [[text, weight], ...], ...anything }]
export function buildIndex(docs) {
  const df = new Map();
  for (const d of docs) {
    d._f = d.fields.map(([text, w]) => ({ text: norm(text), toks: new Set(tokens(text)), grams: bigrams(text), w }));
    const all = new Set();
    for (const f of d._f) for (const g of f.grams) all.add(g);
    for (const g of all) df.set(g, (df.get(g) || 0) + 1);
  }
  const N = docs.length;
  const idf = (g) => Math.log(1 + N / (df.get(g) || 0.5));
  return {
    docs,
    score(query) {
      const qt = tokens(query);
      const qg = [...bigrams(query)];
      const qmax = qg.reduce((a, g) => a + idf(g), 0) || 1;
      const qn = norm(query).trim();
      return docs.map((d) => {
        let s = 0;
        for (const f of d._f) {
          let gs = 0;
          for (const g of qg) if (f.grams.has(g)) gs += idf(g);
          let ts = 0;
          for (const t of qt) ts += f.toks.has(t) ? 1 : f.text.includes(t) ? 0.35 : 0;
          s += f.w * (gs / qmax + ts / Math.max(qt.length, 1));
          if (qn && f.text === qn) s += 3 * f.w; // exact name hit
        }
        return { doc: d, score: s };
      });
    },
  };
}

// Words found in almost any request ("만들고 싶어", "에이전트가") say nothing about which tool fits, so they are dropped before matching.
const FILLER = /^(만들고|만들어|만드는데|하고|하는|싶어|싶어요|싶은데|싶다|해|해줘|줘|주세요|좀|있어|있을까|있나|없나|어떻게|어떤|뭐|너무|자꾸|계속|우리|내가|제가|할|수|때|거|것|게|데|좋게|좋은|추천|도구|도구가|도구를|필요해|필요해요|찾아|찾고|에이전트(가|를|에게|한테|와|랑|로|의)?|ai(가|로|에게)?)$/;
export const dropFiller = (q) => norm(q).split(/\s+/).filter((w) => !FILLER.test(w.replace(/[?!.,~]+$/, ""))).join(" ") || q;

// English words -> Korean words used in the toolkit data, so English questions still find Korean entries.
const EN_KO = {
  video: "영상", design: "디자인", designer: "디자인", ui: "화면 디자인", ux: "디자인", screen: "화면", page: "페이지", landing: "랜딩 소개 페이지",
  test: "테스트", testing: "테스트", browser: "브라우저", review: "리뷰", security: "보안", secret: "비밀키", key: "키", token: "토큰", cost: "비용", usage: "사용량",
  plan: "계획", planning: "계획", spec: "명세", docs: "문서", documentation: "문서", document: "문서", word: "워드", excel: "엑셀", slides: "PPT", ppt: "PPT", pdf: "PDF",
  marketing: "마케팅", copy: "카피", seo: "SEO", ads: "광고", search: "검색", web: "웹", research: "리서치", memory: "기억", context: "컨텍스트",
  codebase: "코드베이스 코드", code: "코드", bug: "버그", fix: "수정", slack: "슬랙", bot: "봇", agent: "에이전트", agents: "에이전트", subagent: "서브에이전트",
  local: "로컬", model: "모델", meeting: "회의", schedule: "일정", scheduling: "일정 예약", transcription: "받아쓰기", voice: "음성", image: "이미지", motion: "모션", animation: "모션 애니메이션",
  demo: "데모", product: "제품", outdated: "오래된", latest: "최신", api: "API", github: "깃허브", pr: "PR", automation: "자동화", workflow: "워크플로 흐름",
};
export function expandEnglish(q) {
  const extra = norm(q).split(/[^a-z0-9]+/).map((w) => EN_KO[w]).filter(Boolean);
  return extra.length ? `${q} ${extra.join(" ")}` : q;
}
