---
name: hyperframes-lesson
description: lesson.mjs(한 강의 슬라이드, 대사, 화면 큐)를 쓰거나 고칠 때 읽는다. 엔진이 읽는 필드, 큐 문법, 화면 크기, Lottie 넣는 법, 샘플 패턴.
---

# lesson.mjs 작성법

한 강 = `courses/<과목>/lessons/<id>/lesson.mjs` 하나와 `assets/`. 엔진이 이것을 슬라이드쇼(`build/deck`)와 렌더 프로젝트(`build/render`)로 바꾼다. 완성 예시가 작업 폴더에 있으면 본다: `courses/ko-literacy/lessons/ko-01/lesson.mjs`, `courses/en-light/lessons/en-01/lesson.mjs`. 새 강은 같은 과목 이전 강의 도우미 함수와 css를 이어받는다.

## 모양

```js
export default {
  id: "ko-02", title: "...", subtitle: "...", lang: "ko",
  voices: { narr: { provider: "eleven", voice: "<id>", model: "eleven_v3", settings: {...}, fallback: { provider: "say", voice: "Yuna", rate: 172 } } },
  timing: { pre: 0.5, gap: 0.45, tail: 0.9 },   // 슬라이드 앞 쉼, 대사 사이, 슬라이드 끝 쉼 (초)
  css: `:root { --paper:..; --ink:..; --dim:..; --accent:..; --accent-2:..; --hl-bg:.. } ...`,
  slides: [
    { id: "goal", label: "학습목표",
      lines: [ { id: "g1", text: "화면 자막과 읽을 문장", say: "(선택) 읽는 문장이 다를 때", v: "narr", gap: 0.4, pause: 2.6, cap: false } ],
      html: `<div class="title" data-in="g1" data-fx="up">...</div>` },
  ],
};
```

- slide 선택 필드: `cls`(클래스), `caps: false`(자막 끔), `capVoices`(자막을 보일 목소리), `pre`, `tail`, `minDur`(대사 없는 장 길이), `notes`.
- line: `pause`는 그 줄 뒤 쉼(따라 말하기 시간), `gap`은 다음 줄까지 쉼. 느리게 말하게 하려면 속도를 낮추지 말고 쉼을 늘린다.
- 목소리는 `voices`의 키. 영어 문장은 `en`, `en2` 같은 별도 목소리를 둔다.

## 화면

- 1920x1080 고정. 위치는 `position:absolute`와 px로 정한다. 머리말(`.hdr`)은 왼쪽 위 56px, 40px.
- 글자는 본문 36px 이상을 권한다(어린 대상은 본문 40~48px, 제목 80px 이상). 출처 표기 같은 작은 글자도 24px 아래로 내리지 않는다.
- 자막(`.cap`)이 아래를 차지하므로 본문은 아래쪽 160px를 비운다.
- 테마 변수: `--paper --ink --dim --accent --accent-2 --hl-bg --good --bad --title --body`. 기본 클래스: `.title .card .chip .center .col .row .abs .count`.
- 코드와 명령어는 반드시 `<pre>`(여러 줄)나 `<code>`(짧은 조각) 안에, 원본 문장 인용은 `<blockquote>`나 `<q>` 안에 쓴다. 줄마다 `<span>`으로 감싸 강조하거나 줄 앞에 줄 번호를 그리는 것은 괜찮다. `engine/verify.mjs`가 이 안의 글을 원본과 글자까지 대조한다(공백은 무시). 다른 태그로 그리면 대조에서 빠진다.
- 글자 크기는 px로 쓴다. 24px 미만은 `engine/screen.mjs`가 막는다.
- 외부 URL 금지. 그림, 글꼴, 스크립트는 모두 `assets/` 또는 엔진이 넣는 것만.
- 글꼴은 엔진에 든 것만 쓴다: 제목 `Jua`, 본문 `Pretendard`, 코드와 터미널 `JetBrains Mono`(영문 고정폭, 한글은 Pretendard로 대체). 예: `font-family: "JetBrains Mono", "Pretendard", monospace`. 시스템 글꼴(`ui-monospace`, `Menlo`, `Consolas` 등)은 미리보기에서는 보여도 렌더한 영상에서는 다른 글꼴로 바뀔 수 있으니 쓰지 않는다.
- 타이핑처럼 한 글자씩 나오는 큐는 없다. 필요하면 글 위에 바탕색 덮개를 두고 `data-move`와 `steps(n)`으로 밀어 낸다.

## 큐 (말에 맞춰 움직이기)

시간은 늘 대사에 묶는다. 초를 직접 쓰는 것은 슬라이드 시작 직후 장식에만.

- 큐 값: `"g1"`(줄 시작), `"g1+0.4"`, `"g1@end"`(줄 끝), `"g1@end-0.2"`, `"3.5"`(슬라이드 기준 초), `"end-1"`
- `data-in="<큐>" data-fx="up|down|left|right|pop|fade|zoom|stamp|draw|grow" data-dur="0.5"` 등장
- `data-out="<큐>"` 사라짐
- `data-hl="<줄> <줄>" data-hl-keep="1|0"` 그 줄을 읽는 동안 강조 (이야기 읽기)
- `data-pulse="<큐>"` 짧게 깜빡여 주목
- `data-count="<줄>"` 그 줄 뒤 쉼 동안 줄어드는 막대 (따라 말하기)
- `data-kb="1>1.08"` 슬라이드 내내 천천히 확대
- `data-move="<큐>" data-to='{"x":0,"y":0,"scale":1.9}' data-move-dur="2.2"` 큐에 맞춰 이동

큐가 없는 줄 id를 가리키면 `engine/check.mjs`가 막는다.

## Lottie

```html
<div class="abs" style="left:1300px;top:420px;width:420px;height:420px" data-lottie="assets/lottie/cheer.json" data-loop="1" data-in="r3" data-fx="pop"></div>
```

- `.json`만 된다 (`.lottie`는 LottieFiles에서 JSON으로 받는다).
- 애니메이션은 그 슬라이드 시작부터 돈다. 특정 대사에 맞추려면 `data-in`으로 그때 보이게 하고, 짧은 반복 동작은 `data-loop="1"`.
- 엔진이 JSON을 페이지에 넣고 HyperFrames Lottie 어댑터에 등록한다. 직접 `lottie.loadAnimation`을 쓰지 않는다.
- 출처는 `library/lottie/LICENSES.md`에 반드시 적는다.

## 샘플에서 쓴 패턴

- 영어 따라 말하기: 같은 문장 두 번(`gap: 1.0`, 두 번째 `pause: 2.6`) + `data-count`.
- 이야기 읽기: 문장마다 `<span data-hl="a1">`, 자막 끔(`caps: false`), 그림은 `.scene card`.
- 원본에 없는 그림은 SVG로 직접 그린다 (국기, 지도 등). 실제 사진이 필요한데 없으면 그림으로 대체.
- 교재 인물 그림은 인물만 오린 투명 PNG를 쓴다 (`lesson-rules`의 그림 절). 말풍선은 꼬리가 말하는 인물을 향하게 클래스나 위치를 정한다.
- 영어 과목은 대사, 자막, 화면 글자를 모두 영어로 쓴다.

## 확인

`node engine/check.mjs <강>` (저장하면 훅이 자동 실행) → `node engine/build.mjs <강> --tts` → `node engine/snap.mjs <강>`.
