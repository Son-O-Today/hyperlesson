---
name: hyperlesson-setup
description: 이 컴퓨터(맥, 윈도우)에 강의 작업 폴더(기본은 홈 아래 hyperlessons)를 만들고 준비한다. 필요한 프로그램을 검사하고 OS별 설치 방법을 알려 준다
argument-hint: [작업 폴더, 기본은 홈 아래 hyperlessons]
---

강의 작업 폴더를 준비한다.

1. 플러그인 위치는 세션 시작 안내의 `HYPERLESSON_PLUGIN_ROOT`이다. 없으면 이 스킬 파일이 있는 폴더(`.../skills/hyperlesson-setup`)에서 두 단계 위 폴더가 플러그인 위치다(`engine/setup.mjs`가 있는지 확인). 그것도 모르면 `~/.claude/plugins/cache/hyperlesson/hyperlesson/` 아래 가장 높은 버전 폴더를 쓴다.
2. 작업 폴더를 정한다. 기본 위치는 홈 아래 `hyperlessons`(맥 `~/hyperlessons`, 윈도우 `%USERPROFILE%\hyperlessons`)이고, 없으면 만든다.
   - 인자로 폴더를 받았으면 그 폴더를 쓴다.
   - 지금 폴더에 `hyperlesson-workspace.json`이 있거나 지금 폴더가 기본 위치 자체면 지금 폴더를 쓴다.
   - 기본 위치에 `hyperlesson-workspace.json`이 이미 있으면 묻지 않고 그 폴더를 쓴다.
   - 그 밖에는 AskUserQuestion: "홈 아래 hyperlessons 폴더를 만들어 쓰기 (추천)", "지금 연 폴더를 쓰기", "다른 폴더 이름 입력". 지금 연 폴더가 홈 폴더 자체이거나 다른 프로젝트(코드 저장소 등)로 보이면 "지금 연 폴더를 쓰기"는 내놓지 않는다.
3. 실행: `node "<HYPERLESSON_PLUGIN_ROOT>/engine/setup.mjs" "<정한 작업 폴더>"`. 폴더가 없으면 만들고, 엔진을 그 안의 `engine/`에 복사하고 부품을 설치한 뒤 준비 상태 검사(doctor)를 출력한다. 처음에는 HyperFrames CLI를 내려받느라 몇 분 걸릴 수 있다.
4. 검사 결과를 표로 보여 준다: 항목, 상태, 없으면 설치 명령. 설치 명령은 사용자가 직접 실행하도록 안내만 한다(관리자 권한이 필요할 수 있다). 사용자가 실행해 달라고 하면 그때 실행한다.
5. ElevenLabs 키가 없으면 키 없이도 기본 음성(맥 Yuna, 윈도우 기본 음성)으로 만들 수 있다고 알려 준다. 키를 채팅에 붙여 넣으라고 하지 않는다.
6. 설치 뒤에는 작업 폴더에서 `node engine/doctor.mjs`로 다시 검사한다.
7. 작업 폴더가 지금 연 폴더와 다르면, 작업 폴더의 전체 경로를 알려 주고 "Code 탭에서 이 폴더를 열고 새 대화를 시작하세요"라고 안내한다. 강의 명령은 작업 폴더를 연 대화에서 쓴다.
8. 끝나면 다음 명령을 알려 준다: `/hyperlesson-new <파일 경로나 링크>`로 바로 강의를 시작할 수 있다. 진행 중인 강이 있으면 `/hyperlesson-status`도 알려 준다. 이 명령에서는 과목이나 주제를 묻지 않는다.

플러그인을 업데이트한 뒤에도 이 명령을 다시 실행하면 엔진만 새로 복사된다 (강의 파일은 그대로).
