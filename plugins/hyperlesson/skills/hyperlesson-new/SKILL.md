---
name: hyperlesson-new
description: 자료(PDF, PPTX, 문서, 링크)를 주면 강의 프로젝트를 만들고 슬라이드 개요(OUTLINE.md)를 쓴다. 이미 있는 강 id를 주면 그 강의 개요를 만든다
argument-hint: <파일 경로나 링크 (여러 개 가능)> 또는 <강 id, 예: ko-02>
---

`$ARGUMENTS`로 강의를 시작한다. 인자가 없으면 AskUserQuestion으로 "파일 경로나 링크 붙여 넣기", "이미 있는 과목의 다음 강"을 묻는다.

## A. 인자가 이미 있는 강 id일 때 (`courses/*/course.json`의 lessons에 있음)

과목은 그 course.json으로 정해진다. 바로 "C. 개요"로 간다.

## B. 인자가 자료(파일, 폴더, 링크)일 때

1. 자료 읽기. 원본은 고치지 않는다.
   - 파일과 폴더: `material-reader` 서브에이전트에게 경로를 넘긴다. PDF, PPTX, DOCX, 글 파일, 그림을 읽는다.
   - 링크: WebFetch로 본문을 가져온다. 유튜브처럼 영상인 링크는 자막이나 설명 글만 쓸 수 있다. 가져오지 못하면 그 사실을 말하고 AskUserQuestion: "내용을 파일로 저장해서 다시 주기", "이 링크 빼고 진행", "멈추기".
   - 받은 것: 주제, 분량, 대상으로 보이는 사람, 쓸 수 있는 그림, 말하는 언어.
2. 묶을 곳. 과목이 하나라도 있으면 AskUserQuestion: "새 프로젝트로 만들기 (추천)", 그리고 자료와 주제가 맞아 보이는 기존 과목마다 "<과목 이름>에 다음 강으로 넣기". 기존 과목을 고르면 그 course.json의 lessons에 강을 추가하고 "C. 개요"로 간다. 과목이 없으면 묻지 않고 새 프로젝트다.
3. 새 프로젝트면 AskUserQuestion 한 번에 네 가지를 묻는다. 선택지마다 자료에서 읽은 근거를 한 줄 붙이고, 첫 번째가 추천이다.
   - 대상: 자료로 추정한 대상 (추천), 그 위아래 수준 하나씩. 예: "초등 고학년 (추천)", "중학생", "성인 입문".
   - 디자인: 자료 분위기에 맞춘 3안. 안마다 색 4개(바탕, 글자, 강조, 보조)와 분위기 한 줄. 글꼴은 엔진에 있는 것(Jua, Pretendard).
   - 길이와 편수: 분량으로 계산한 안 (추천, 예: "1편 약 7분"), 더 짧게 핵심만, 여러 편으로 나누기(편수 제안).
   - 규칙 묶음: "기본 (추천)": 영상이 깨지는 것만 검사. "수업 납품용": 첫 장 학습목표, 마지막 장 복습 정리, 퀴즈 필수, 가운뎃점 금지, 유튜브는 그림으로 대체.
   이어서 AskUserQuestion 한 번에 두 가지를 더 묻는다.
   - 영상 유형: 자료를 보고 맞는 것을 추천으로 둔다. "개념 설명" (개념과 원리를 그림과 예로), "코드와 프로그래밍" (화면의 코드를 원본과 글자까지 대조하고 검수는 사람이), "이야기" (역사, 사건, 인물, 동화), "도구 화면 따라 하기" (프로그램 화면 조작). 유형마다 쓰는 규칙이 다르다(`lesson-rules` 스킬의 `types/`).
   - 사람이 확인하는 곳: "유형 기본값 (추천)": 개요는 사람이 승인하고, 원본 대조와 검수는 문제가 있을 때만 묻는다(코드 유형과 수업 납품용은 검수도 사람이). "전부 사람이": 개요, 원본 대조, 검수를 모두 묻는다. 여러 강을 만들 계획이면 기본값이 덜 번거롭다고 알려 준다.
4. 목소리. AskUserQuestion: "기본 음성으로 시작 (추천, 무료)", "목소리 후보를 듣고 고르기" (`voice-pick` 스킬), ElevenLabs 키가 있으면 기존 과목에서 쓰던 목소리도 선택지로 낸다. 기본 음성은 `{"provider":"say"}`이고 나중에 `/hyperlesson-course <프로젝트>`에서 바꿀 수 있다.
5. 프로젝트 만들기.
   - 폴더 이름(프로젝트 id)은 주제로 짓는다: 영문 소문자, 숫자, 하이픈만, 20자 안 (예: `photosynthesis`). 이미 있으면 뒤에 숫자를 붙인다.
   - `courses/<id>/course.json`: `{ "title", "audience", "lang", "type": "concept|code|story|tool", "ruleset": "basic|classroom", "sources": [자료 경로와 링크], "lessons": [{"id": "<id>-01", "title", "range"}], "design": {...}, "voices": {"narr": {...}}, "hyperframes": "0.10.29", "render": {"quality":"looks","workers":"auto","gpu":false,"parallelStream":false}, "imageDefault": "source|svg|catalog|lottie" }`. 여러 편이면 lessons에 편마다 넣는다. "전부 사람이"를 골랐으면 `"approve": {"outline":"person","facts":"person","review":"person"}`도 넣는다.
   - 링크에서 가져온 본문은 `courses/<id>/sources/<이름>.md`에 저장하고 맨 위에 주소와 가져온 날짜를 적는다. 파일 자료(PDF, PPTX, DOCX)는 원본을 복사하지 않고 경로만 적되, 뽑은 글은 `courses/<id>/sources/text/<파일 이름>.txt`에 저장한다(`material-reader`가 저장한다. PPTX는 `python engine/tools/pptx_text.py`의 출력, PDF는 쪽 번호를 붙인 본문). 이 글이 있어야 나중에 대본의 숫자, 코드, 인용을 원본과 대조할 수 있다(`engine/verify.mjs`). 글 파일(md, txt, 코드)은 경로만 적어도 대조에 쓰인다. PPTX 안의 그림이 필요하면 `python engine/tools/pptx_text.py <파일> courses/<id>/sources/media`로 꺼낸다.
   - `courses/<id>/RULES.md`: 이 프로젝트만의 약속 (대상 눈높이, 말투, 자료에서 그대로 인용할 부분, 출처 표기).
   - 남의 자료면 그림과 본문의 사용 허락은 사용자가 확인해야 한다고 한 줄로 알려 주고, RULES.md에 출처를 적는다.

## C. 개요

1. `course.json`, `RULES.md`, `lesson-rules` 스킬(공통 규칙 `common.md`와 이 프로젝트 유형의 `types/<type>.md` 포함)을 읽는다. 규칙 묶음(`ruleset`)과 유형(`type`)에 따라 지킬 것이 다르다. `courses/<프로젝트>/LESSONS.md`와 `library/LESSONS.md`(이전 강에서 배운 점)가 있으면 읽고 개요에 반영한다.
2. 자료 범위: course.json의 `range`를 쓴다. 없으면 `material-reader`에게 이 강의 범위를 찾게 한다. B에서 이미 읽었으면 그 결과를 쓴다.
3. `material-reader`에게 그 범위를 읽혀 다음을 받는다: 쪽(또는 단락)마다 내용 요약, 그림 목록(쓸 수 있는지 여부), 빼야 할 것.
4. `courses/<과목>/lessons/<강 id>/OUTLINE.md`를 쓴다:
   - 제목, 학습목표 2~3개 ("~할 수 있다")
   - 슬라이드 목록: 번호, id, 제목, 다룰 내용, 원본 위치(쪽, 슬라이드 번호, 단락), 대략 길이(초)
   - 수업 납품용 묶음이면 첫 장은 학습목표, 마지막 장은 복습 정리. 기본 묶음에서도 이 구성을 추천하지만 강제하지 않는다.
   - "자료에 있지만 넣지 않은 것"과 그 이유
   - 예상 길이 합계. B에서 고른 길이를 따른다. 수업 납품용은 5~8분 권장이고 자료를 빠짐없이 넣느라 넘으면 그대로 둔다.
5. AskUserQuestion으로 확인받는다 (개요 승인은 기본이 사람이다. course.json `approve.outline`이 `auto`일 때만 묻지 않고 넘어간다):
   - "범위가 맞나요?" (맞음 (추천) / 범위 수정 / 직접 입력)
   - "빠진 내용이 없나요?" (없음 (추천) / 추가할 것 있음)
   - 바뀌면 OUTLINE.md를 고치고 다시 확인한다.
6. 승인되면 `state.json`에 `{"outlineApproved": true, "at": "<날짜>"}`를 쓰고, 다음 명령 `/hyperlesson-write <강 id>`를 알려 준다.
