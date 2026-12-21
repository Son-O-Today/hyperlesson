// hyperlesson dashboard: read-only view of the workspace. Routes: #/ (all projects), #/p/<project>, #/p/<project>/<lesson>/<stage>
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
  const fileUrl = (p) => "/f/" + enc(p);
  const api = async (u) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status); return r.json(); };
  const LABEL = { todo: "아직", passed: "완료", running: "진행 중", waiting: "확인 필요", failed: "문제 있음", stale: "다시 필요", skipped: "선택" };
  const WHO = { claude: "Claude", tool: "도구", hf: "HyperFrames", person: "사람" };
  const fmtDur = (s) => (s >= 60 ? `${Math.floor(s / 60)}분 ${Math.round(s % 60)}초` : `${Math.round(s)}초`);

  const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n || 0));
  const fmtUsd = (u) => "$" + (u.cost >= 100 ? u.cost.toFixed(0) : u.cost.toFixed(2)) + (u.unpriced ? "+" : "");
  const fmtMin = (ms) => (ms >= 3600000 ? `${Math.floor(ms / 3600000)}시간 ${Math.round((ms % 3600000) / 60000)}분` : `${Math.max(Math.round(ms / 60000), ms ? 1 : 0)}분`);
  const STEP_T = { new: "개요", write: "작성", preview: "미리보기", quiz: "퀴즈", deliver: "납품", etc: "기타 (설정, 질문, 상태 확인)" };
  const PRICE_NOTE = "금액은 토큰을 API 정가로 환산한 참고 값이에요. 구독 요금제에서는 이만큼 청구되지 않아요. + 표시는 단가를 모르는 모델이 섞였다는 뜻이에요.";
  const useLine = (u) => (u && u.n ? `토큰 ${fmtTok(u.tokens)}, ${fmtUsd(u)}, ${fmtMin(u.ms)}` : "");
  const engLine = (e) => {
    if (!e || !e.rows) return "";
    const v = Object.entries(e.tts).map(([p, t]) => `${p} ${t.chars.toLocaleString()}자`).join(", ");
    return [v ? `음성 ${v}` : "", e.render.count ? `렌더 ${e.render.count}번 ${fmtDur(e.render.sec)}` : ""].filter(Boolean).join(", ");
  };
  const sumUse = (list) => list.reduce((a, u) => { if (u) for (const k of ["tokens", "out", "cost", "unpriced", "ms", "n"]) a[k] += u[k] || 0; return a; }, { tokens: 0, out: 0, cost: 0, unpriced: 0, ms: 0, n: 0 });
  const bar = (v, max) => `<span class="ubar"><i style="width:${max ? Math.max(Math.round((v / max) * 100), v ? 2 : 0) : 0}%"></i></span>`;
  let usageOpen = false;

  let S = null;        // /api/state
  let L = null;        // current lesson detail
  let C = null;        // current project detail
  let view = { file: null, sig: "" };
  const textCache = new Map();

  const route = () => {
    const [, kind, p, l, st] = decodeURIComponent(location.hash.slice(1)).split("/");
    return kind === "p" && p ? { project: p, lesson: l || null, stage: st || null } : {};
  };
  const href = (p, l, st) => "#/" + ["p", p, l, st].filter(Boolean).map(encodeURIComponent).join("/");

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2200);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast(`복사했어요: ${text}`); }
    catch { toast(text); }
  }

  // ---------- left rail ----------
  function renderSide() {
    const r = route();
    $("#seriesNav").innerHTML = S.courses.map((c) => `
      <div class="s-group">
        <a class="s-head ${r.project === c.id && !r.lesson ? "on" : ""}" href="${href(c.id)}">
          <span class="s-name">${esc(c.title)}</span><span class="s-count">${c.lessons.length}강</span>
        </a>
        ${c.lessons.map((l) => `
          <a class="ep-link ${r.project === c.id && r.lesson === l.id ? "on" : ""}" href="${href(c.id, l.id)}">
            <span class="ep-title">${esc(l.id)} ${esc(l.title)}</span>
            <span class="ep-prog"><span class="ep-bar"><i style="width:${Math.round((l.done / l.stages.length) * 100)}%"></i></span>${l.done}/${l.stages.length}</span>
          </a>`).join("")}
      </div>`).join("") || `<p class="muted" style="padding:0 8px;font-size:13px">아직 프로젝트가 없어요.</p>`;
    $("#sideFoot").textContent = `${S.version ? "엔진 " + S.version + "  " : ""}${S.root}`;
  }

  // ---------- pieces ----------
  const minirail = (l) => `<div class="minirail" style="--n:${l.stages.length}">${l.stages.map((s) => `<i class="${s.status}" title="${esc(stageDef(s.id).t)}: ${LABEL[s.status]}"></i>`).join("")}</div>`;
  const stageDef = (id) => S.stages.find((s) => s.id === id) || { t: id };
  const nextBox = (l) => l.next
    ? `<span class="next">다음 <code>${esc(l.next.cmd)}</code><button class="btn sm" data-copy="${esc(l.next.cmd)}" type="button">복사</button></span>`
    : `<span class="next done">모든 단계 완료</span>`;
  const legend = () => `<div class="legend">${["passed", "running", "waiting", "failed", "stale", "todo"].map((k) => `<span><i class="dot s-${k}"></i>${LABEL[k]}</span>`).join("")}
    ${Object.entries(WHO).map(([k, v]) => `<span><span class="who ${k}">${v}</span></span>`).join("")}</div>`;

  // ---------- home ----------
  function renderHome() {
    if (!S.courses.length) {
      $("#main").innerHTML = `<div class="empty"><span class="eyebrow">hyperlesson</span><h1>아직 강의 프로젝트가 없어요</h1>
        <p>Claude 앱의 Code 탭에서 이 작업 폴더를 열고 자료를 주면 시작돼요. PDF, PPTX, 문서, 웹 링크를 받아요.</p>
        <p><span class="next">시작 <code>/hyperlesson-new &lt;파일 경로나 링크&gt;</code></span></p>
        <p class="muted mono" style="font-size:12px">${esc(S.root)}</p></div>`;
      return;
    }
    $("#main").innerHTML = `<div class="page">
      <div class="head"><div><span class="eyebrow">작업 폴더</span><h1>강의 프로젝트</h1>
        <div class="head-meta"><span class="mono">${esc(S.root)}</span></div>
        <div class="head-meta">${S.usage?.total?.n ? `<span>사용량 ${useLine(S.usage.total)}</span>${S.usage.other?.n ? `<span class="muted">이 중 강의에 붙이지 못한 것 ${useLine(S.usage.other)}</span>` : ""}<a href="/api/usage.csv">CSV 받기</a>` : `<span class="muted">${S.usage?.loading ? "사용량을 읽는 중이에요." : "사용량 기록을 아직 찾지 못했어요."}</span>`}</div></div>
        <div class="actions"><span class="next">새 강의 <code>/hyperlesson-new &lt;파일 경로나 링크&gt;</code></span></div></div>
      ${legend()}
      ${S.courses.map((c) => `
        <div class="sec-h"><h2 style="font-size:17px"><a href="${href(c.id)}" style="color:inherit;text-decoration:none">${esc(c.title)}</a>
          <span class="muted" style="font-weight:400;font-size:13px">${esc([c.audience, c.lang === "en" ? "영어" : "", c.typeSet ? c.type : "", c.ruleset === "classroom" ? "수업 납품용" : "기본 규칙", useLine(sumUse(c.lessons.map((l) => l.usage)))].filter(Boolean).join(", "))}</span></h2></div>
        <div class="eps">${c.lessons.map((l) => epCard(c, l)).join("")}</div>`).join("")}
    </div>`;
  }
  const epCard = (c, l) => `<a class="card ep-card" href="${href(c.id, l.id)}">
      <span class="eyebrow">${esc(l.id)}</span><h3>${esc(l.title || "(제목 미정)")}</h3>
      ${minirail(l)}
      <span class="muted" style="font-size:12px">${l.done}/${l.stages.length} 단계${l.delivered ? `, 납품 ${esc(l.delivered)}` : ""}</span>
      <span class="nx ${l.next ? "" : "done"}">${l.next ? esc(l.next.cmd) : "완료"}</span>
      ${l.note ? `<span class="muted" style="font-size:12px">${esc(l.note)}</span>` : ""}
      ${useLine(l.usage) ? `<span class="use">${useLine(l.usage)}</span>` : ""}
    </a>`;

  // ---------- project page ----------
  function renderProject() {
    const c = S.courses.find((x) => x.id === route().project);
    if (!c || !C || C.id !== c.id) return;
    const J = C.course, v = J.voices?.narr || {}, R = J.render || {};
    const field = (k, val) => (val ? `<div class="field">${esc(k)}<b>${esc(val)}</b></div>` : "");
    $("#main").innerHTML = `<div class="page">
      <div class="head"><div><span class="eyebrow">프로젝트 ${esc(c.id)}</span><h1>${esc(c.title)}</h1>
        <div class="head-meta"><span>${c.lessons.length}강</span><span>${esc(c.audience)}</span></div></div></div>
      <div class="card"><div class="settings">
        ${field("대상", J.audience || J.grade)}
        ${field("언어", J.lang === "en" ? "영어" : J.lang === "ko" ? "한국어" : J.lang)}
        ${field("영상 유형", C.type.set ? `${C.type.label} (${C.type.fit})` : "정하지 않음 (옛 프로젝트: 승인은 모두 사람이)")}
        ${field("사람이 승인하는 곳", [["outline", "개요"], ["facts", "원본 대조"], ["review", "검수"]].map(([k, t]) => `${t}: ${C.type.approve[k] === "person" ? "사람" : "문제 있을 때만"}`).join(", ") + (C.type.verbatim ? ". 화면 코드는 원본과 글자까지 같아야 함" : ""))}
        ${field("규칙 묶음", (C.ruleset === "classroom" ? "수업 납품용" : "기본") + (C.ruleList.length ? `: ${C.ruleList.join(", ")}` : " (영상이 깨지는 것만 검사)"))}
        ${field("목소리", [v.provider, v.model, v.voice].filter(Boolean).join(" / "))}
        ${field("렌더", `quality ${R.quality || "looks"}, workers ${R.workers ?? "auto"}, GPU ${R.gpu ? "켬" : "끔"}`)}
        ${field("그림 기본", J.imageDefault)}
        ${field("디자인", J.design ? [J.design.paper, J.design.ink, J.design.accent, J.design.accent2].filter(Boolean).join(" ") : "")}
        ${field("자료", (J.sources || []).join("\n"))}
      </div></div>
      <div class="eps">${c.lessons.map((l) => epCard(c, l)).join("")}</div>
      ${usageTable(c)}
      ${C.rules ? `<div class="card stage"><div class="stage-sec"><div class="sec-h"><span class="eyebrow">RULES.md</span></div><div class="viewer"><div class="viewer-body"><div class="md">${md(C.rules)}</div></div></div></div></div>` : ""}
    </div>`;
  }

  // ---------- usage ----------
  function usageTable(c) {
    const rows = c.lessons.filter((l) => l.usage && (l.usage.n || l.usage.engine?.rows));
    if (!rows.length) return "";
    const T = sumUse(rows.map((l) => l.usage)), max = Math.max(...rows.map((l) => l.usage.tokens));
    return `<div class="card stage"><div class="stage-sec"><div class="sec-h"><span class="eyebrow">사용량</span></div>
      <table class="data"><thead><tr><th>강</th><th>토큰</th><th></th><th>출력 토큰</th><th>정가 환산</th><th>작업 시간</th><th>음성과 렌더</th></tr></thead><tbody>
      ${rows.map((l) => `<tr><td><a href="${href(c.id, l.id)}">${esc(l.id)}</a></td><td class="n">${fmtTok(l.usage.tokens)}</td><td>${bar(l.usage.tokens, max)}</td><td class="n">${fmtTok(l.usage.out)}</td><td class="n">${l.usage.n ? fmtUsd(l.usage) : ""}</td><td class="n">${l.usage.n ? fmtMin(l.usage.ms) : ""}</td><td class="muted">${esc(engLine(l.usage.engine))}</td></tr>`).join("")}
      <tr class="scene-row"><td>합계</td><td class="n">${fmtTok(T.tokens)}</td><td></td><td class="n">${fmtTok(T.out)}</td><td class="n">${fmtUsd(T)}</td><td class="n">${fmtMin(T.ms)}</td><td></td></tr>
      </tbody></table><p class="muted" style="font-size:12px;margin:8px 0 0">${PRICE_NOTE}</p></div></div>`;
  }
  function usageCard() {
    const U = L.usageFull;
    if (!U || !(U.n || U.engine?.rows)) return `<details class="card usage" ${usageOpen ? "open" : ""}><summary><span class="eyebrow">사용량</span><span class="muted">${S.usage?.loading ? "읽는 중이에요." : "이 강의에 붙은 기록이 아직 없어요."}</span></summary>
      <div class="stage-sec"><p class="muted" style="font-size:13px">Claude Code가 이 작업 폴더에서 남긴 대화 기록에서 토큰을 읽어요. 다른 폴더에서 연 세션으로 만든 강의는 hyperlesson-workspace.json의 usageFrom에 그 폴더를 적으면 함께 읽어요. 음성 글자 수와 렌더 시간은 0.8.0부터 기록돼요.</p></div></details>`;
    const steps = ["new", "write", "preview", "quiz", "deliver", "etc"].filter((k) => U.byStep[k]);
    const max = Math.max(1, ...steps.map((k) => U.byStep[k].tokens));
    const models = Object.entries(U.byModel).sort((a, b) => b[1].tokens - a[1].tokens);
    const e = U.engine;
    return `<details class="card usage" ${usageOpen ? "open" : ""}><summary><span class="eyebrow">사용량</span><span>${[useLine(U), engLine(e)].filter(Boolean).join(", ")}</span></summary>
      <div class="stage-sec">
      ${U.n ? `<table class="data"><thead><tr><th>단계</th><th>토큰</th><th></th><th>입력</th><th>출력</th><th>캐시 쓰기</th><th>캐시 읽기</th><th>정가 환산</th><th>작업 시간</th><th>응답</th></tr></thead><tbody>
        ${steps.map((k) => { const u = U.byStep[k]; return `<tr><td>${STEP_T[k]}</td><td class="n">${fmtTok(u.tokens)}</td><td>${bar(u.tokens, max)}</td><td class="n">${fmtTok(u.in)}</td><td class="n">${fmtTok(u.out)}</td><td class="n">${fmtTok(u.cw)}</td><td class="n">${fmtTok(u.cr)}</td><td class="n">${fmtUsd(u)}</td><td class="n">${fmtMin(u.ms)}</td><td class="n">${u.n}</td></tr>`; }).join("")}
        <tr class="scene-row"><td>합계</td><td class="n">${fmtTok(U.tokens)}</td><td></td><td class="n">${fmtTok(U.in)}</td><td class="n">${fmtTok(U.out)}</td><td class="n">${fmtTok(U.cw)}</td><td class="n">${fmtTok(U.cr)}</td><td class="n">${fmtUsd(U)}</td><td class="n">${fmtMin(U.ms)}</td><td class="n">${U.n}</td></tr>
        </tbody></table>
        <table class="data" style="margin-top:12px"><thead><tr><th>모델</th><th>토큰</th><th>출력</th><th>정가 환산</th><th>응답</th></tr></thead><tbody>
        ${models.map(([m, u]) => `<tr><td class="n">${esc(m)}</td><td class="n">${fmtTok(u.tokens)}</td><td class="n">${fmtTok(u.out)}</td><td class="n">${u.unpriced ? "단가 모름" : fmtUsd(u)}</td><td class="n">${u.n}</td></tr>`).join("")}
        </tbody></table>` : `<p class="muted" style="font-size:13px">이 강의에 붙은 Claude 기록은 없어요.</p>`}
      ${e && e.rows ? `<table class="data" style="margin-top:12px"><thead><tr><th>도구</th><th>횟수</th><th>양</th><th>걸린 시간</th></tr></thead><tbody>
        ${Object.entries(e.tts).map(([p, t]) => `<tr><td>음성 ${esc(p)}${p === "eleven" ? " (유료, 글자 수로 청구)" : " (무료)"}</td><td class="n">${t.runs}번</td><td class="n">${t.lines}줄, ${t.chars.toLocaleString()}자</td><td class="n">${fmtDur(t.sec)}</td></tr>`).join("")}
        ${e.render.count ? `<tr><td>영상 렌더</td><td class="n">${e.render.count}번</td><td class="n">영상 ${fmtDur(e.render.video)}</td><td class="n">${fmtDur(e.render.sec)}</td></tr>` : ""}
        </tbody></table>` : `<p class="muted" style="font-size:12px;margin:10px 0 0">음성 글자 수와 렌더 시간은 0.8.0부터 기록돼요. 그전에 만든 것은 남아 있지 않아요.</p>`}
      <p class="muted" style="font-size:12px;margin:10px 0 0">${PRICE_NOTE} 어느 강의, 어느 단계인지는 세션이 마지막으로 만진 강의 폴더와 마지막으로 실행한 명령으로 나눈 것이라 조금 어긋날 수 있어요. 토큰에는 캐시 읽기가 들어 있어서 숫자가 커 보여요.</p>
      </div></details>`;
  }

  // ---------- lesson page ----------
  function renderLesson() {
    const r = route();
    const c = S.courses.find((x) => x.id === r.project);
    if (!c || !L || L.id !== r.lesson) return;
    const sel = r.stage || L.next?.stage || S.stages[0].id;
    const st = Object.fromEntries(L.stages.map((s) => [s.id, s.status]));
    const board = S.phases.map((ph, i) => {
      const list = S.stages.filter((s) => s.phase === ph.id);
      const done = list.filter((s) => ["passed", "skipped"].includes(st[s.id])).length;
      const live = list.some((s) => s.id === L.next?.stage);
      return `<div class="phase ${done === list.length ? "done" : live ? "live" : ""}">
        <div class="phase-head"><span class="ph-id">${i + 1}</span><span class="ph-t">${esc(ph.t)}</span><span class="ph-n">${done}/${list.length}</span></div>
        ${list.map((s) => `<a class="chip ${st[s.id]} ${s.id === sel ? "sel" : ""}" href="${href(c.id, L.id, s.id)}">
          <span class="c-id">${S.stages.indexOf(s) + 1}</span><span class="c-t">${esc(s.t)}</span>
          <span class="c-who"><span class="who ${s.who}">${WHO[s.who]}</span></span>
          <i class="dot st s-${st[s.id]}" title="${LABEL[st[s.id]]}"></i></a>`).join("")}
      </div>`;
    }).join("");
    const sig = `${L.id}/${sel}/${JSON.stringify(L.stages)}/${JSON.stringify(L.files[sel])}/${L.check?.out || ""}/${L.verify?.at || ""}/${L.screen?.at || ""}/${L.shots.length}/${L.audio.length}`;
    const keepStage = sig === view.sig && $("#stageCard");
    const html = `<div class="page">
      <div class="head"><div><span class="eyebrow"><a href="${href(c.id)}" style="color:inherit">${esc(c.title)}</a></span>
        <h1>${esc(L.id)} ${esc(L.title)}</h1>
        <div class="head-meta">${L.range ? `<span>${esc(L.range)}</span>` : ""}<span>${L.done}/${L.stages.length} 단계</span>${L.note ? `<span class="muted">${esc(L.note)}</span>` : ""}</div></div>
        <div class="actions">${nextBox(L)}</div></div>
      <div class="board" style="--cols:${S.phases.length}">${board}</div>
      ${legend()}
      ${usageCard()}
      <div id="stageSlot"></div>
    </div>`;
    if (keepStage) {
      // only the board changed (or nothing): keep the viewer so audio, video and scroll are not reset
      const card = $("#stageCard"); card.remove();
      $("#main").innerHTML = html; $("#stageSlot").replaceWith(card);
      return;
    }
    $("#main").innerHTML = html;
    view.sig = sig;
    renderStage(sel, st[sel]);
  }

  function renderStage(id, status) {
    const s = stageDef(id), ph = S.phases.find((p) => p.id === s.phase);
    const files = L.files[id] || [];
    const cmd = `${ph.cmd} ${L.id}`;
    const note = L.notes[id];
    let extra = "";
    if (id === "check" && L.check) {
      extra = L.check.busy ? `<p class="muted">검사하는 중이에요.</p>` : `<pre class="log">${esc(L.check.out).split("\n").map((ln) => `<span class="${/^문제|^\s{2}.*(없음|아님|금지|외부|중복)/.test(ln) && !L.check.ok ? "err" : /검사 통과/.test(ln) ? "ok" : /^주의/.test(ln) ? "warn" : ""}">${ln}</span>`).join("\n")}</pre>`;
    }
    if ((id === "facts" && L.verify) || (id === "screen" && L.screen)) {
      const r = id === "facts" ? L.verify : L.screen;
      const head = id === "facts" ? `원본 파일 ${r.count.sources}개, 숫자 ${r.count.numbers}개, 코드 ${r.count.code}줄, 인용 ${r.count.quotes}개` : r.ran ? `브라우저 검사 포함, 가장 작은 글자 기준 ${r.minFont}px` : `글자 크기만 봄 (기준 ${r.minFont}px)`;
      extra = `<pre class="log"><span>${esc(head)}</span>\n${r.problems.map((x) => `<span class="err">문제  ${esc(x)}</span>`).join("\n")}${r.problems.length && r.warnings.length ? "\n" : ""}${r.warnings.map((x) => `<span class="warn">주의  ${esc(x)}</span>`).join("\n")}${r.ok ? `\n<span class="ok">${id === "facts" ? "원본 대조 통과" : "화면 검사 통과"}</span>` : ""}</pre>`;
    }
    if (id === "write" && L.slides) {
      extra = `<div class="viewer"><div class="viewer-bar"><span>슬라이드 ${L.slides.length}장, 대사 ${L.slides.reduce((a, x) => a + x.lines, 0)}줄</span></div><div class="viewer-body" style="max-height:320px">
        <table class="data"><thead><tr><th>#</th><th>id</th><th>제목</th><th>대사</th><th>첫 대사</th></tr></thead><tbody>
        ${L.slides.map((x, i) => `<tr><td class="n">${i + 1}</td><td class="n">${esc(x.id)}</td><td>${esc(x.label)}</td><td class="n">${x.lines}</td><td class="muted">${esc(x.text)}</td></tr>`).join("")}
        </tbody></table></div></div>`;
    }
    if (id === "voice" && L.audio.length) {
      const total = L.audio.reduce((a, x) => a + (x.duration || 0), 0);
      extra = `<div class="viewer"><div class="viewer-bar"><span>전체 ${fmtDur(total)}, 슬라이드 ${L.audio.length}장</span><audio id="player" controls preload="none" style="height:28px;max-width:360px"></audio></div>
        <div class="timeline">${L.audio.map((x) => `<span style="flex:${Math.max(x.duration, 1)}" title="${esc(x.id)} ${fmtDur(x.duration)}">${esc(x.id)}</span>`).join("")}</div>
        <div class="viewer-body" style="max-height:420px"><table class="data"><tbody>
        ${L.audio.map((x) => `<tr class="scene-row"><td class="n">${x.audio ? `<button class="play" data-audio="${esc(x.audio)}" type="button" aria-label="${esc(x.id)} 듣기">▶</button>` : ""}</td><td>${esc(x.id)}</td><td class="n">${fmtDur(x.duration)}</td></tr>
          ${x.lines.map((ln) => `<tr><td class="n">${(ln.start ?? 0).toFixed(1)}</td><td>${esc(ln.cap || "")}</td><td class="n">${esc(ln.v || "")}</td></tr>`).join("")}`).join("")}
        </tbody></table></div></div>`;
    }
    if (id === "snap" && L.shots.length) {
      extra = `<div class="viewer"><div class="viewer-bar"><span>검수 사진 ${L.shots.length}장 (누르면 크게)</span></div><div class="viewer-body"><div class="shots">
        ${L.shots.map((p) => `<figure data-zoom="${esc(fileUrl(p))}"><img loading="lazy" src="${esc(fileUrl(p))}" alt=""><figcaption>${esc(p.split("/").pop())}</figcaption></figure>`).join("")}
      </div></div></div>`;
    }
    if (id === "render" && L.finals?.length) {
      extra = `<div class="viewer"><div class="viewer-bar"><span>영상에서 뽑은 장면 ${L.finals.length}장 (누르면 크게)</span></div><div class="viewer-body"><div class="shots">
        ${L.finals.map((p) => `<figure data-zoom="${esc(fileUrl(p))}"><img loading="lazy" src="${esc(fileUrl(p))}" alt=""><figcaption>${esc(p.split("/").pop())}</figcaption></figure>`).join("")}
      </div></div></div>`;
    }
    if ((id === "outlineOk" || id === "review") && Object.keys(L.state).length) {
      extra = `<table class="data"><tbody>${Object.entries(L.state).map(([k, v]) => `<tr><td class="n">${esc(k)}</td><td>${esc(typeof v === "string" ? v : JSON.stringify(v))}</td></tr>`).join("")}</tbody></table>`;
    }
    const showFiles = !(id === "outlineOk" || id === "review" || id === "check");
    const first = files.find((f) => f.exists);
    view.file = showFiles && first ? first.path : null;
    const card = document.createElement("div");
    card.id = "stageCard"; card.className = "card stage";
    card.innerHTML = `
      <div class="stage-top">
        <div class="stage-title"><span class="sid">${S.stages.indexOf(s) + 1}</span><h2>${esc(s.t)}</h2>
          <span class="pill ${status}"><i class="dot s-${status}"></i>${LABEL[status]}</span><span class="who ${s.who}">${WHO[s.who]}</span></div>
        <p class="does">${esc(s.does)}</p>
        ${note ? `<p class="note">${esc(note)}</p>` : ""}
        <div class="actions"><span class="next">이 단계의 명령 <code>${esc(cmd)}</code><button class="btn sm" data-copy="${esc(cmd)}" type="button">복사</button></span>
          <span class="muted" style="font-size:12px">Claude 앱의 Code 탭 입력창에 붙여 넣어요.</span></div>
      </div>
      ${extra ? `<div class="stage-sec">${extra}</div>` : ""}
      ${showFiles ? `<div class="stage-sec"><div class="sec-h"><span class="eyebrow">결과물</span></div>
        <div class="files">${files.map((f) => `<button type="button" class="file ${f.exists ? "" : "missing"} ${f.path === view.file ? "on" : ""}" ${f.exists ? `data-file="${esc(f.path)}" data-kind="${f.kind}"` : "disabled"} title="${esc(f.path)}">${esc(f.label)}${f.exists ? "" : " (아직 없음)"}</button>`).join("")}</div>
        <div id="viewer"></div></div>` : ""}`;
    $("#stageSlot").replaceWith(card);
    if (view.file) openFile(view.file, first.kind);
  }

  async function openFile(path, kind) {
    const el = $("#viewer"); if (!el) return;
    view.file = path;
    document.querySelectorAll(".file").forEach((b) => b.classList.toggle("on", b.dataset.file === path));
    const url = fileUrl(path), name = path.split("/").pop();
    const bar = `<div class="viewer-bar"><span>${esc(path)}</span><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">새 창으로 열기</a></div>`;
    let body = "";
    if (kind === "deck") body = `<div class="viewer-body frame"><iframe src="${esc(url)}" title="${esc(name)}" allow="autoplay; fullscreen"></iframe></div>`;
    else if (kind === "video") body = `<div class="media"><video controls preload="metadata" src="${esc(url)}"></video></div>`;
    else if (kind === "audio") body = `<div class="media"><audio controls src="${esc(url)}"></audio></div>`;
    else if (kind === "img") body = `<div class="media"><img src="${esc(url)}" alt=""></div>`;
    else if (kind === "md" || kind === "code") {
      let text = "";
      try { text = await (await fetch(url, { cache: "no-store" })).text(); } catch (e) { text = String(e); }
      if (view.file !== path) return;
      body = kind === "md"
        ? `<div class="viewer-body">${/퀴즈\.md$/.test(name) ? quiz(text) : `<div class="md">${md(text)}</div>`}</div>`
        : `<div class="viewer-body"><pre class="code">${esc(text.length > 400000 ? text.slice(0, 400000) + "\n… (이하 생략)" : text)}</pre></div>`;
    } else body = `<div class="md"><p class="muted">미리보기가 없는 파일이에요. 새 창으로 열어 보세요.</p></div>`;
    el.innerHTML = `<div class="viewer">${bar}${body}</div>`;
  }

  // ---------- tiny markdown (escaped first, so file text can never inject HTML) ----------
  function inline(t) {
    return esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function md(src) {
    const out = []; const lines = src.replace(/\r/g, "").split("\n"); let i = 0, list = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
    while (i < lines.length) {
      const ln = lines[i];
      if (/^```/.test(ln)) { close(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`); continue; }
      if (/^\s*\|.*\|\s*$/.test(ln) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
        close(); const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = row(ln); i += 2; const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
        out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
        continue;
      }
      let m;
      if ((m = /^(#{1,4})\s+(.*)$/.exec(ln))) { close(); const n = Math.min(m[1].length, 3); out.push(`<h${n}>${inline(m[2])}</h${n}>`); }
      else if ((m = /^\s*[-*]\s+(.*)$/.exec(ln))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push(`<li>${inline(m[1])}</li>`); }
      else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(ln))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push(`<li>${inline(m[1])}</li>`); }
      else if ((m = /^>\s?(.*)$/.exec(ln))) { close(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); }
      else if (!ln.trim()) close();
      else { close(); out.push(`<p>${inline(ln)}</p>`); }
      i++;
    }
    close();
    return out.join("\n");
  }
  // 퀴즈.md: question line, "* " right answer, "- " wrong answers, "> " explanation
  function quiz(src) {
    const out = []; let q = null;
    const flush = () => { if (q) out.push(`<div class="qz"><div class="q">${q.n}. ${inline(q.t)}</div>${q.a.join("")}${q.x ? `<div class="x">${inline(q.x)}</div>` : ""}</div>`); q = null; };
    let n = 0, title = "";
    for (const ln of src.replace(/\r/g, "").split("\n")) {
      const t = ln.trim(); if (!t) continue;
      if (/^#\s/.test(t)) { title = t.replace(/^#\s+/, ""); continue; }
      if (/^##/.test(t)) continue;
      if (/^\*\s+/.test(t) && q) q.a.push(`<div class="a right">${inline(t.replace(/^\*\s+/, ""))}</div>`);
      else if (/^-\s+/.test(t) && q) q.a.push(`<div class="a wrong">${inline(t.replace(/^-\s+/, ""))}</div>`);
      else if (/^>\s?/.test(t) && q) q.x = t.replace(/^>\s?/, "");
      else { flush(); q = { n: ++n, t, a: [], x: "" }; }
    }
    flush();
    return `<div class="quiz">${title ? `<h3>${esc(title)}</h3>` : ""}${out.join("")}</div>`;
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const us = e.target.closest("details.usage > summary"); if (us) { usageOpen = !us.parentElement.open; return; }
    const c = e.target.closest("[data-copy]"); if (c) { e.preventDefault(); return copy(c.dataset.copy); }
    const f = e.target.closest("[data-file]"); if (f) return openFile(f.dataset.file, f.dataset.kind);
    const z = e.target.closest("[data-zoom]"); if (z) { const d = $("#dlg"); d.innerHTML = `<img src="${esc(z.dataset.zoom)}" alt="">`; return d.showModal(); }
    const a = e.target.closest("[data-audio]"); if (a) { const p = $("#player"); if (p) { p.src = fileUrl(a.dataset.audio); p.play(); } return; }
    if (e.target.id === "dlg" || e.target.closest("#dlg")) $("#dlg").close();
  });

  // ---------- load and refresh ----------
  let busy = false;
  async function load(navigated) {
    if (busy) return; busy = true;
    try {
      S = await api("/api/state");
      const r = route();
      if (r.lesson) L = await api(`/api/lesson?c=${encodeURIComponent(r.project)}&l=${encodeURIComponent(r.lesson)}`);
      else if (r.project) C = await api(`/api/course?c=${encodeURIComponent(r.project)}`);
      if (navigated) { view.sig = ""; $("#main").scrollTop = 0; }
      renderSide();
      if (r.lesson) renderLesson(); else if (r.project) renderProject(); else renderHome();
      $("#brandSub").textContent = "강의 진행 대시보드";
    } catch (e) {
      $("#brandSub").textContent = "연결 끊김: 대시보드를 다시 켜 주세요";
      if (!S) $("#main").innerHTML = `<div class="empty"><h1>불러오지 못했어요</h1><p class="muted">${esc(e.message)}</p></div>`;
    } finally { busy = false; }
  }
  addEventListener("hashchange", () => load(true));
  setInterval(() => { if (!document.hidden) load(false); }, 4000);
  load(true);
})();
