---
name: hyperlesson-preview
description: 음성을 만들고 빌드한 뒤 자동 화면 검사와 검수 사진으로 독립 검수를 받고, 사용자에게 고칠 것을 고르게 한다
argument-hint: <강 id>
---

강 `$ARGUMENTS`를 미리 본다. 경로는 `courses/<과목>/lessons/$ARGUMENTS` (아래 `<강>`).

1. `node engine/check.mjs <강>` 통과 확인. 이어서 `node engine/verify.mjs <강>`이 `원본 대조 통과`인지 확인한다. 통과가 아니면 음성을 만들지 않고 `/hyperlesson-write $ARGUMENTS`의 원본 대조(6번)를 먼저 한다.
2. 음성과 빌드: `node engine/build.mjs <강> --tts`. 새로 만드는 대사 수가 출력된다. 50줄이 넘는 ElevenLabs 생성이면 만들기 전에 AskUserQuestion으로 묻는다(비용): "ElevenLabs로 <N>줄 만들기", "기본 음성(무료)으로 먼저 보기 (추천)", "멈추기". 기본 음성을 고르면 `node engine/build.mjs <강> --tts --free`로 만들고(ElevenLabs 대신 목소리마다 정해 둔 무료 대체 음성을 쓴다), 승인 직전에 ElevenLabs로 다시 만들지 한 번 더 묻는다.
3. 자동 화면 검사: `node engine/screen.mjs <강>`. 글자 크기(24px 미만)와 `hyperframes check`(넘치거나 겹친 글자, 실행 오류, 대비)를 슬라이드마다 본다. `문제`는 사람과 검수자에게 보이기 전에 lesson.mjs를 고치고 2번부터 다시 한다. 같은 문제가 세 번 고쳐도 남고 검사가 틀렸다고 판단되면(근거를 적는다) AskUserQuestion으로 묻는다: "이 항목은 넘어가기"(course.json `screen.ignore`에 그 코드를 적는다), "더 고쳐 보기", "멈추기". `주의`는 고치지 않아도 되지만 목록을 5번 표에 "기계 검사" 줄로 넣는다.
3-1. 검수 사진: `node engine/snap.mjs <강>` (움직임이 많은 강은 `--mid`). 결과 `build/review/index.html`.
4. `slide-reviewer` 서브에이전트에게 사진 폴더, lesson.mjs, OUTLINE.md, course.json, `lesson-rules` 스킬 경로(`common.md`와 이 유형의 `types/<type>.md` 포함), `build/screen.json`을 넘긴다. 만든 사람의 설명은 넘기지 않는다(새 눈으로 보게).
5. 검수 결과를 표로 보여 준다: 번호, 슬라이드, 문제, 심각도(P1 반드시/P2 권장), 제안.
6. 승인 방식은 course.json의 유형과 `approve.review`를 따른다(`node -e`로 읽지 말고 course.json의 `type`, `ruleset`, `approve`를 보고 판단: 유형이 없거나 `code`이거나 `ruleset`이 `classroom`이거나 `approve.review`가 `person`이면 사람). 사람이 아니면: P1이 없고 화면 검사가 통과일 때 묻지 않고 승인하고(`reviewApproved: true`, `reviewBy: "auto"`), 검수 표와 검수 페이지 경로를 보여 주며 "문제가 없어 자동 승인했다. 고칠 것이 있으면 말해 달라"고 알린다. P1이 있으면 P1을 고치고 2번부터 다시 하며, 두 번 고쳐도 P1이 남으면 사람에게 묻는다. 사람이면 AskUserQuestion: "어떻게 할까요?" 선택지: "P1만 고치기 (추천)", "전부 고치기", "고칠 것 직접 고르기", "그대로 승인". 직접 고르기면 번호를 받는다. 사용자는 사진을 보고 자유롭게 고칠 점을 적을 수도 있다.
7. 고치면 2~6을 다시 한다. 음성은 바뀐 줄만 새로 만든다. 대사나 화면의 숫자, 코드, 인용을 고쳤으면 `fact-checker`에게 바뀐 슬라이드를 다시 보게 하고 `node engine/verify.mjs <강>`을 다시 통과시킨다. 고친 것 중 다음 강에도 통할 것은 `state.json`의 `fixes` 배열에 한 줄씩 적어 둔다(납품 때 배운 점 기록에 쓴다).
8. 승인되면 `state.json`에 `reviewApproved: true`를 쓰고, 다음 명령을 알려 준다: 수업 납품용 묶음이면 `/hyperlesson-quiz $ARGUMENTS`, 기본 묶음이면 `/hyperlesson-deliver $ARGUMENTS`(퀴즈는 원할 때만). 사용자가 브라우저에서 직접 보려면 `build/deck/index.html`을 열면 된다고 알려 준다.
