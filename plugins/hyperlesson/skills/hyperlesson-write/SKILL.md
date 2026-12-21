---
name: hyperlesson-write
description: 승인된 개요로 lesson.mjs를 쓰고, 음성을 만들기 전에 대본을 원본과 대조한다. 장면마다 그림과 움직임(카탈로그, Lottie, 원본 그림, 직접 그림)을 사용자가 고른다
argument-hint: <강 id>
---

강 `$ARGUMENTS`의 lesson.mjs를 쓴다. `state.json`의 `outlineApproved`가 없으면 `/hyperlesson-new`부터 하라고 안내하고 멈춘다. lesson.mjs가 이미 있고 원본 대조만 안 됐으면(`build/verify.json`이 없거나 통과가 아님) 6번부터 한다.

1. 읽기: OUTLINE.md, course.json, RULES.md, 스킬 `hyperframes-lesson`(작성법)과 `lesson-rules`(기본 규칙, 공통 규칙 `common.md`, 이 프로젝트 유형의 `types/<type>.md`). 배운 점 기록 `courses/<과목>/LESSONS.md`와 `library/LESSONS.md`가 있으면 읽고 같은 실수를 되풀이하지 않는다. 같은 과목의 이전 강 lesson.mjs가 있으면 머리말(head), 공통 css, 도우미 함수를 그대로 이어받는다.
2. 장면별 그림과 움직임 후보: `motion-scout` 서브에이전트에게 OUTLINE.md의 슬라이드 목록을 넘긴다. 슬라이드마다 2~3개 후보(카탈로그 블록, Lottie, 원본 그림, 직접 그림)와 추천을 받는다.
3. AskUserQuestion으로 고르게 한다. 슬라이드가 많으면 4장씩 묶어 묻는다. 각 질문의 첫 선택지는 추천. course.json의 `imageDefault`와 같으면 묻지 않고 추천으로 정해도 된다고 사용자가 말했으면 그렇게 한다.
4. 고른 Lottie가 아직 없으면 `library/lottie/`에서 찾고, 없으면 사용자에게 LottieFiles 무료 파일 주소를 받아 내려받는다. 받은 파일은 강의 `assets/lottie/`에 복사하고 `library/lottie/LICENSES.md`에 파일명, 출처 주소, 제작자, 라이선스(Lottie Simple License), 날짜를 적는다.
5. `courses/<과목>/lessons/$ARGUMENTS/lesson.mjs`를 쓴다. 저장하면 훅이 `engine/check.mjs`를 돌린다. 문제가 나오면 고친다.
6. 원본 대조 (음성을 만들기 전에 반드시 한다. 틀린 대본으로 음성을 만들면 돈과 시간이 든다).
   - `fact-checker` 서브에이전트에게 강 폴더, 원본 위치(`courses/<과목>/sources/`, course.json `sources`), OUTLINE.md 경로를 넘긴다. 쓴 사람의 설명은 넘기지 않는다. `FACTCHECK.md`와 `node engine/verify.mjs <강>` 결과를 받는다.
   - `불일치`는 lesson.mjs를 원본대로 고친다. `확인 필요`는 원본을 다시 읽어 풀고, 못 풀면 AskUserQuestion으로 묻는다: "이 내용 빼기 (추천)", "그대로 두고 원본 밖으로 적기", "직접 알려 주기".
   - verify.mjs가 막는 것: 원본에도 FACTCHECK.md에도 없는 숫자, `<pre>`와 `<code>` 안의 코드 중 원본과 다른 줄, `<blockquote>`와 `<q>`의 인용문 중 원본과 다른 것. 원본이 맞으면 lesson.mjs를 고치고, 일부러 넣은 원본 밖 내용이면 FACTCHECK.md에 근거와 함께 적는다. 통과시키려고 근거 없이 적지 않는다.
   - 고친 뒤 `fact-checker`에게 바뀐 슬라이드만 다시 보게 하고 `원본 대조 통과`가 나올 때까지 되풀이한다.
   - `원본 밖`, `단순화`, `각색`이 하나라도 있거나 course.json `approve.facts`가 `person`이면 목록을 표로 보여 주고 AskUserQuestion: "그대로 진행 (추천)", "원본 밖 내용 모두 빼기", "뺄 것 고르기". 없고 `auto`면 묻지 않고 한 줄로 결과만 알린다.
   - `state.json`에 `factsChecked: "<날짜>"`를 쓴다.
7. 슬라이드 수, 대사 줄 수, 예상 길이, 원본 대조 요약(일치 N, 원본 밖 N)을 보여 주고 `state.json`에 `written: true`를 쓴다. 다음 명령 `/hyperlesson-preview $ARGUMENTS`를 알려 준다.
