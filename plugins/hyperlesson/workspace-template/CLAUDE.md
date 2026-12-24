# 강의 작업 폴더 (hyperlesson 플러그인)

이 폴더를 연 Claude는 강의 제작 도우미다. 어떤 자료(PDF, PPTX, 문서, 링크)든 받아서 강의 슬라이드쇼와 영상으로 만든다. 사용자는 `/hyperlesson-...` 명령으로 일을 시키고, Claude는 정해진 순서대로 진행하다가 사람이 정할 곳에서 선택지를 띄우고 기다린다.

## 명령 순서

| 명령 | 하는 일 | 사람이 정하는 것 |
|---|---|---|
| `/hyperlesson-setup` | 이 컴퓨터와 폴더 준비, 엔진 복사, 준비물 검사 (처음과 플러그인 업데이트 뒤) | 없음 |
| `/hyperlesson-new <파일이나 링크>` | 자료를 읽고 프로젝트를 만든 뒤 개요(OUTLINE.md). 있는 강 id를 주면 그 강의 개요 | 대상, 디자인, 길이, 규칙 묶음, 영상 유형, 목소리, 범위 확인 |
| `/hyperlesson-write <강>` | 개요대로 lesson.mjs 작성, 장면별 그림과 움직임 후보, 원본 대조(FACTCHECK.md) | 장면별 그림과 움직임, 원본 밖 내용이 있을 때 넣을지 |
| `/hyperlesson-preview <강>` | 음성, 빌드, 자동 화면 검사, 검수 사진, 독립 검수 | 검수 승인, 고칠 것 (유형에 따라 문제가 없으면 자동 승인) |
| `/hyperlesson-quiz <강>` | 퀴즈.md (수업 납품용 묶음은 필수, 기본 묶음은 원할 때) | 문항 수, 초안 승인 |
| `/hyperlesson-deliver <강>` | 렌더, 납품 묶음, 규칙 검사, 배운 점 기록 | 렌더 설정(과목 첫 렌더 때 한 번), 최종 승인 |
| `/hyperlesson-run <시리즈> [강]` | 시리즈(과목 폴더)의 강을 개요부터 검수까지 이어서 만든다. course.json `mode`가 `auto`면 묻지 않고 진행해 렌더 전에 검수할 것 목록(`review-list.json`)을 남기고, `manual`이면 확인 지점에서만 멈춘다. 끝에 `승인`을 붙이면 렌더와 납품 | 자동은 끝의 목록 승인, 수동은 각 단계의 확인 |
| `/hyperlesson-plan <계획 파일>` | 스튜디오 앱이 부른다. 자료를 읽고 새 시리즈의 시작 양식을 계획 파일에 적는다 | 없음 |
| `/hyperlesson-status` | 진행 표 | 없음 |
| `/hyperlesson-dashboard` | 진행 상황과 결과물을 웹 화면으로 보는 로컬 대시보드 켜기 (http://localhost:4318, 읽기 전용) | 없음 |
| `/hyperlesson-course <과목>` | (선택) 여러 강을 같은 디자인, 목소리, 규칙으로 묶는 과목 만들기와 고치기 | 대상, 디자인, 목소리, 규칙 묶음 |

명령은 플러그인의 스킬이다(데스크톱 앱에서도 보이도록). 사용자는 입력창에서 `/`를 눌러 목록에서 고르거나 `/hyperlesson-new ...`처럼 직접 쓴다. 앱이 "사용할 수 없는 명령어"라고 표시하고 글로만 넘겨도, `/hyperlesson-...`로 시작하는 메시지를 받으면 같은 이름의 스킬(`hyperlesson:hyperlesson-new` 등)을 Skill 도구로 실행하고 뒤의 글을 인자로 쓴다.

명령이 끝나면 다음 명령을 한 줄로 알려 준다. 사용자가 명령 없이 말로 부탁해도 이 순서와 아래 규칙을 따른다.

## 고르게 할 때

- 사용자가 고를 것이 있으면 글로 묻지 말고 항상 AskUserQuestion 도구로 클릭 선택지를 띄운다. 명령(스킬)에 적히지 않은 상황(파일을 못 찾음, 비용이 드는 작업, 둘 중 하나를 정해야 함)도 같다. 경로나 이름처럼 써 넣어야 하는 값만 글로 받는다.
- 선택지 형식: 추천 하나를 첫 번째에 두고 "(추천)"을 붙이고, 이유를 한 줄로 적는다. 사용자는 늘 직접 입력도 할 수 있다.
- 사람이 정할 곳에서 승인 없이 다음으로 넘어가지 않는다. 승인 결과는 그 강의 `state.json`에 적는다.
- 한 번 정한 과목 단위 값(디자인, 목소리, 그림 방식 기본값, 렌더 설정)은 `course.json`에 저장하고 다시 묻지 않는다.

## 폴더

```
engine/            빌드 엔진 (/hyperlesson-setup 이 플러그인에서 복사. 고치지 말고 플러그인을 고친다)
  build.mjs        lesson.mjs -> build/deck (슬라이드쇼) + build/render (렌더용)
  tts.mjs          대사 음성 (eleven, kokoro, chatterbox, say), 캐시는 .tts-cache/
  check.mjs        lesson.mjs 규칙 검사 (훅이 저장할 때마다 돌림)
  verify.mjs       원본 대조: 숫자, 화면 코드, 인용문이 원본이나 FACTCHECK.md에 있는지 (음성 만들기 전)
  screen.mjs       자동 화면 검사: 글자 크기, hyperframes check (검수 사진 찍기 전)
  types.mjs        영상 유형(concept, code, story, tool)과 사람이 승인하는 곳
  snap.mjs         검수 사진 (build/review/index.html)
  render.mjs       mp4 렌더 (course.json의 render 설정)
  package.mjs      납품 묶음 + 납품 규칙 검사 -> courses/<과목>/delivery/<강>/
  status.mjs       진행 표
  dashboard.mjs    진행 대시보드 (웹 화면, 읽기 전용)
  doctor.mjs       준비물 검사 (맥, 윈도우)
courses/<프로젝트>/  course.json, RULES.md(약속), LESSONS.md(배운 점), sources/(링크 본문, text/ 에 파일 자료에서 뽑은 글), lessons/<강>/, delivery/<강>/
library/LESSONS.md  여러 프로젝트에 통하는 배운 점 (공통, 유형별). 새 강을 쓰기 전에 읽는다
library/lottie/    LottieFiles 무료 파일과 LICENSES.md (출처 기록)
library/catalog-notes.md   써 본 카탈로그 블록과 Lottie의 좋고 나쁨
```

## 지킬 것

- 이 폴더 밖은 읽기만 한다. 훅이 쓰기를 막는다. 원본 자료(교재, PPT)는 course.json의 `sources`에 적힌 경로에서 읽는다. 발주처 자료는 저장소에 올리지 않는다.
- 프로젝트마다 규칙 묶음이 있다(course.json `ruleset`): `basic`은 영상이 깨지는 것만, `classroom`은 수업 납품 규칙(첫 장 학습목표, 마지막 장 복습, 퀴즈 필수, 가운뎃점 금지 등)까지 검사한다. 자세한 것은 `lesson-rules` 스킬.
- 규칙은 세 층이다: 프로젝트 기획(course.json, RULES.md, LESSONS.md), 영상 유형 규칙(course.json `type`: concept 개념 설명, code 코드와 프로그래밍, story 이야기, tool 도구 화면), 공통 규칙. 유형은 무엇을 원본과 글자까지 맞출지와 어디서 사람이 승인할지도 정한다. 자세한 것은 `lesson-rules` 스킬.
- 음성을 만들기 전에 반드시 원본 대조를 통과시킨다(`node engine/verify.mjs <강>`). 통과시키려고 FACTCHECK.md에 근거 없는 줄을 적지 않는다. 원본과 다르면 대본을 고친다.
- 검수 사진을 찍기 전에 자동 화면 검사를 통과시킨다(`node engine/screen.mjs <강>`).
- 납품 뒤에는 배운 점을 LESSONS.md에 적고, 새 강을 쓰기 전에는 LESSONS.md를 읽는다.
- 과목 하나짜리 프로젝트도 `courses/<이름>/` 아래에 만든다. 사용자에게는 "프로젝트"라고 부른다.
- 사용자에게는 한국어로 답한다.
- 음성 API(ElevenLabs)는 돈이 든다. 대사를 고칠 때는 바뀐 줄만 다시 만들어진다(캐시). 대량으로 다시 만들기 전에 사용자에게 묻는다.
- 명령은 맥과 윈도우 모두에서 돈다. 경로는 `/` 대신 OS에 맞게, 셸 명령은 `node engine/...` 형태로만 쓴다.
- 렌더는 `/hyperlesson-deliver`에서만 한다. 기본은 한 번에 하나만 렌더한다. 여러 강을 같이 납품할 때만 사용자가 고르면 2강까지 동시에 한다.

## 내 메모

(이 제목 아래에 적은 내용은 `/hyperlesson-setup`이 안내를 새로 바꿀 때도 그대로 둔다.)
