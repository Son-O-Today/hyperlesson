---
name: hyperlesson-deliver
description: 최종 승인 후 렌더하고 납품 묶음(deck, mp4, 있으면 퀴즈.md)을 만들어 납품 규칙을 검사한 뒤 배운 점을 기록한다
argument-hint: <강 id> [강 id ...] [--draft]
---

강 `$ARGUMENTS`를 납품한다. `reviewApproved`가 없으면 무엇이 빠졌는지 말하고 멈춘다. 퀴즈.md는 규칙 묶음이 수업 납품용(`ruleset: classroom`)일 때만 필수다. 기본 묶음에서 퀴즈가 없으면 AskUserQuestion: "퀴즈 없이 납품 (추천)", "퀴즈 먼저 만들기".

1. 렌더 설정 확인 (과목마다 첫 렌더 때 한 번만): course.json의 `render`에 `asked`도 `benchmarked`도 없으면 AskUserQuestion "렌더 설정을 어떻게 할까요?":
   - "기본값 (추천)": workers auto, GPU 끔, 병렬 스트림 끔. 대부분의 컴퓨터에서 안전하다.
   - "benchmark로 재기 (약 5분)": `build/render`에서 `npx -y hyperframes@<버전> benchmark`를 돌리고, 가장 빠른 workers와 gpu 값을 적고 `benchmarked: true`를 넣는다.
   - "직접 고르기": 이어서 AskUserQuestion 한 번에 세 가지를 묻는다. workers ("auto (추천)", "2", "4", "8", 직접 입력. worker 하나에 메모리 약 256MB), GPU ("끄기 (추천)", "켜기"), 병렬 스트림 `HF_CAPTURE_PARALLEL_STREAM` ("끄기 (추천)", "켜기 (맥 전용, 시험 기능)").
   고른 값은 course.json `render`의 `workers`, `gpu`, `parallelStream`에 적고 `asked: true`를 넣는다. 다음부터는 묻지 않는다. 사용자가 바꾸고 싶다고 하면 `/hyperlesson-course <과목>`에서 "렌더 설정"을 고르면 된다고 알려 준다.
   - 강 id가 여러 개면 AskUserQuestion "여러 강을 어떻게 렌더할까요?": "한 강씩 순서대로 (추천)", "2강 동시에". 동시 렌더는 12/7 시험에서 15% 정도만 빨랐고 메모리를 두 배로 쓴다고 알려 준다. 3강 이상 동시는 하지 않는다.
2. AskUserQuestion: "최종 승인할까요?" 선택지 "렌더하고 납품 (추천)", "빠른 확인용 draft만", "멈추기". 이 단계 전에는 렌더하지 않는다.
3. 렌더: `node engine/render.mjs <강>` (draft면 `--draft`). 강이 여러 개면 1단계에서 고른 방식대로 한다. 그 밖에 다른 렌더가 돌고 있으면 끝날 때까지 기다린다. 영상 길이와 걸린 시간을 보여 준다.
4. 영상 확인: `node engine/frames.mjs <강>`으로 mp4에서 슬라이드마다 한 장씩 뽑는다(`build/final-check/`). 그중 글자가 많은 장과 코드나 표가 있는 장을 포함해 5장 이상을 Read로 직접 보고, 검수 사진(`build/review/`)과 다른 곳(글꼴, 잘린 글자, 빈 화면)이 없는지 확인한다. 다르면 고치고 3번부터 다시 한다. 검수 사진은 미리보기 화면이라 렌더 결과와 다를 수 있다.
5. 납품: `node engine/package.mjs <강> <강>/build/<강 id>.mp4`. 결과는 `courses/<과목>/delivery/<강 id>/`. "rules: all pass"가 아니면 문제를 고치고 다시 한다. 원본 대조(`build/verify.json`)와 화면 검사(`build/screen.json`)가 통과가 아니면 납품되지 않는다(유형을 정하지 않은 옛 프로젝트는 NOTES로만 알린다).
5-1. 배운 점 기록. 이 강을 만들며 고친 것(`state.json`의 `fixes`, FACTCHECK.md의 불일치, screen.mjs와 검수에서 걸린 것, 영상 확인에서 다시 렌더한 이유)을 돌아보고, 다음에도 쓸 것만 규칙 한 줄로 적는다. 형식: `- [<날짜> <강 id>] <이렇게 한다 또는 하지 않는다> (왜: <이번에 생긴 일>)`.
   - 이 프로젝트에만 맞는 것(이 대상의 말투, 이 디자인의 치수)은 `courses/<과목>/LESSONS.md`.
   - 다른 프로젝트에도 통하는 것은 `library/LESSONS.md`에 `## 공통` 또는 `## 유형: <concept|code|story|tool>` 제목 아래.
   - 이미 같은 뜻의 줄이 있으면 더하지 않는다. 적을 것이 없으면 적지 않는다. 한 번 일어난 실수를 그대로 옮기지 말고 다음에 무엇을 다르게 할지로 쓴다.
   - `state.json`에 `learned: "<날짜>"`를 쓴다(적은 것이 없어도). 적은 줄을 사용자에게 보여 준다.
6. `state.json`에 `delivered: "<날짜>"`, 영상 길이를 쓴다. 다음 강이 있으면 `/hyperlesson-new <다음 강>`을 알려 준다.
7. 드라이브 업로드 같은 바깥 전송은 하지 않는다. 사용자가 따로 요청하면 그때 한다.
