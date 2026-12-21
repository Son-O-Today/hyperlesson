---
name: hyperlesson-course
description: (선택) 여러 강을 같은 디자인, 목소리, 규칙으로 묶는 과목을 만들거나 고친다. 한 편만 만들 때는 필요 없다(/hyperlesson-new가 알아서 만든다)
argument-hint: <과목 폴더 이름, 예: ko-literacy>
---

과목 `$ARGUMENTS`를 만든다. 과목은 여러 강을 같은 디자인, 목소리, 규칙으로 묶을 때만 쓴다. 자료 하나로 강의를 만들 때는 `/hyperlesson-new <파일이나 링크>`가 프로젝트를 자동으로 만든다. 이미 `courses/$ARGUMENTS/course.json`이 있으면 내용을 보여 주고 AskUserQuestion으로 무엇을 바꿀지 묻는다 (여러 개 선택 가능): "강 목록과 범위", "디자인", "목소리", "렌더 설정 또는 규칙 묶음". 고른 항목만 아래 해당 단계를 다시 한다.

1. 사용자에게 AskUserQuestion으로 묻는다 (한 번에 최대 4문항):
   - 과목 이름과 대상 학년 (직접 입력)
   - 원본 자료 위치: 이 폴더 밖이면 읽기 전용 경로로 적는다 (예: `../materials/course-a`)
   - 강 수와 강마다 쓰는 자료 범위를 아는지 (모르면 3단계에서 자료를 읽고 제안)
2. 자료 폴더를 훑어 강 목록 초안을 만든다. 쪽수가 많은 PDF/PPT는 `material-reader` 서브에이전트에게 맡긴다.
3. 디자인: 기존 샘플(`courses/*/lessons/*/lesson.mjs`의 `css`)과 자료 분위기를 보고 3안을 만든다. 각 안은 색 4개(바탕, 글자, 강조, 보조)와 제목/본문 글꼴(엔진에 있는 Jua, Pretendard)로 적는다. AskUserQuestion으로 고르게 한다.
4. 목소리: `voice-pick` 스킬을 따른다. 후보 샘플 mp3를 만들어 경로를 알려 주고 듣게 한 뒤 고르게 한다.
5. 규칙 묶음을 AskUserQuestion으로 고르게 한다: "기본": 영상이 깨지는 것만 검사. "수업 납품용": 첫 장 학습목표, 마지막 장 복습 정리, 퀴즈 필수, 가운뎃점 금지, 유튜브는 그림으로 대체, 영어 과목은 한국어 없이. 학교 수업용 과목이면 수업 납품용을 추천으로 둔다. 그리고 렌더 설정 기본값을 넣는다: `{"quality":"looks","workers":"auto","gpu":false,"parallelStream":false}`. 첫 렌더 때 `/hyperlesson-deliver`가 한 번 묻고(기본값, benchmark, 직접 고르기) 여기에 저장한다.
6. 다음을 쓴다:
   - `courses/$ARGUMENTS/course.json`: `{ "title", "grade", "lang", "ruleset": "basic|classroom", "sources": [...], "lessons": [{"id","title","range"}], "design": {...}, "voices": {...}, "hyperframes": "0.10.29", "render": {...}, "imageDefault": "catalog|lottie|source|svg" }`
   - `courses/$ARGUMENTS/RULES.md`: 이 과목만의 규칙 (예: 이야기 본문은 교재 그대로, 영어 문장은 두 번 듣고 따라 말하기)
7. 정리해서 보여 주고, 다음 명령 `/hyperlesson-new <첫 강>`을 알려 준다.
