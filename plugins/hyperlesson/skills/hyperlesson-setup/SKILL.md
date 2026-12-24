---
name: hyperlesson-setup
description: 이 컴퓨터(맥, 윈도우)에 강의 작업 폴더(기본은 홈 아래 hyperlessons)를 만들고 준비한다. 빠진 프로그램을 검사해 설치를 돕고, 끝나면 스튜디오 앱 설치까지 이어 준다
argument-hint: [작업 폴더, 기본은 홈 아래 hyperlessons]
---

강의 작업 폴더를 준비한다. 처음 쓰는 사람이 이 명령 하나로 "앱을 열어 강의를 만들 수 있는 상태"까지 가는 것이 목표다. 사용자는 Claude 앱만 쓴다고 가정한다. 직접 실행할 수 있는 명령은 사용자에게 시키지 말고 Bash 도구로 실행한다.

1. 플러그인 위치는 세션 시작 안내의 `HYPERLESSON_PLUGIN_ROOT`이다. 없으면 이 스킬 파일이 있는 폴더(`.../skills/hyperlesson-setup`)에서 두 단계 위 폴더가 플러그인 위치다(`engine/setup.mjs`가 있는지 확인). 그것도 모르면 `~/.claude/plugins/cache/hyperlesson/hyperlesson/` 아래 가장 높은 버전 폴더를 쓴다.
2. Node.js부터 본다: `node --version`. 준비 스크립트가 Node로 돌기 때문에 20 이상이 없으면 여기서 먼저 설치한다. 없거나 낮으면 AskUserQuestion: "지금 설치하기 (추천)", "설치 방법만 보기".
   - 맥, Homebrew가 있을 때(`brew --version`): `brew install node`를 실행한다.
   - 맥, Homebrew가 없을 때: Homebrew 설치는 맥 암호를 물어서 대신 할 수 없다. 사용자에게 이것 하나만 부탁한다: "맥의 '터미널' 앱을 열고 https://brew.sh 첫 화면의 설치 명령 한 줄을 붙여 넣은 뒤, 암호를 입력하고 끝날 때까지 기다려 주세요. 끝나면 알려 주세요." 끝났다고 하면 `brew --version`으로 확인하고(안 잡히면 `/opt/homebrew/bin/brew`, `/usr/local/bin/brew`를 직접 본다) `brew install node`를 실행한다.
   - 윈도우: `winget install OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements`를 실행한다. 관리자 확인 창이 뜨면 사용자가 "예"를 누른다고 미리 알려 준다.
   - 설치 뒤 `node --version`이 여전히 안 잡히면(윈도우는 대개 그렇다) "Claude 앱을 완전히 껐다 켜고 새 대화에서 `/hyperlesson-setup`을 다시 입력해 주세요"라고 안내하고 멈춘다.
3. 작업 폴더를 정한다. 기본 위치는 홈 아래 `hyperlessons`(맥 `~/hyperlessons`, 윈도우 `%USERPROFILE%\hyperlessons`)이고, 없으면 만든다.
   - 인자로 폴더를 받았으면 그 폴더를 쓴다.
   - 지금 폴더에 `hyperlesson-workspace.json`이 있거나 지금 폴더가 기본 위치 자체면 지금 폴더를 쓴다.
   - 기본 위치에 `hyperlesson-workspace.json`이 이미 있으면 묻지 않고 그 폴더를 쓴다.
   - 그 밖에는 AskUserQuestion: "홈 아래 hyperlessons 폴더를 만들어 쓰기 (추천)", "지금 연 폴더를 쓰기", "다른 폴더 이름 입력". 지금 연 폴더가 홈 폴더 자체이거나 다른 프로젝트(코드 저장소 등)로 보이면 "지금 연 폴더를 쓰기"는 내놓지 않는다.
4. 실행: `node "<HYPERLESSON_PLUGIN_ROOT>/engine/setup.mjs" "<정한 작업 폴더>"`. 폴더가 없으면 만들고, 엔진을 그 안의 `engine/`에 복사하고 부품을 설치한 뒤 준비 상태 검사(doctor)를 출력한다. 처음에는 HyperFrames CLI와 렌더용 브라우저를 내려받느라 몇 분 걸릴 수 있다고 먼저 알려 준다.
5. 검사 결과를 표로 보여 준다: 항목, 상태. "필요"가 하나라도 있으면 AskUserQuestion: "빠진 프로그램을 지금 설치하기 (추천)", "설치 방법만 보기". 설치하기를 고르면 검사 출력의 "설치:" 줄에 나온 명령을 직접 실행한다. PDF 자료를 쓸 사람이 많으니 "선택"인 pdftotext(poppler)도 같이 설치한다.
   - 맥에서 Homebrew가 없으면 2번과 같은 방법으로 Homebrew만 사용자에게 부탁한다.
   - 암호나 관리자 확인이 필요한 것은 사용자가 답해야 한다고 미리 말한다. 실패하면 출력의 원인을 그대로 알려 준다.
   - Kokoro, Python 같은 나머지 "선택" 항목은 묻지 않는 한 설치하지 않는다. 없어도 강의를 만들 수 있다.
6. 설치 뒤에는 작업 폴더에서 `node engine/doctor.mjs`로 다시 검사한다. 윈도우에서 방금 설치한 프로그램이 안 잡히면 Claude 앱을 껐다 켠 뒤 다시 검사하라고 안내한다.
7. 음성 키. ElevenLabs 키가 없으면 키 없이도 기본 음성(맥 Yuna, 윈도우 기본 음성)으로 만들 수 있다고 알려 준다. 키를 채팅에 붙여 넣으라고 하지 않는다. 키를 쓰고 싶다고 하면 검사 출력에 나온 방법을 알려 준다.
8. 스튜디오 앱으로 이어 간다. 필수 항목이 모두 준비됐으면, 새 강의를 권하기 전에 이것부터 한다.
   - 이 세션에 아티팩트를 게시하는 도구가 있으면 `hyperlesson-app` 스킬의 절차를 바로 이어서 실행한다(이미 게시한 스튜디오가 있으면 그 스킬이 정한 대로 묻는다).
   - 게시 도구가 없으면 "Claude 데스크톱 앱의 Code 탭에서 `/hyperlesson-app`을 입력하면 스튜디오 앱이 설치됩니다"라고 안내한다.
9. 마지막 안내는 이 순서로 한다.
   - 스튜디오 앱: 아티팩트 링크, "Install as app", 처음 열 때 "컴퓨터 전체 접근" 허용. 앱의 "새 시리즈"에서 자료 파일이나 링크를 넣으면 강의가 시작된다.
   - 작업 폴더의 전체 경로. 앱이 이 폴더를 스스로 찾는다.
   - 앱 없이 쓰는 방법은 한 줄만: Code 탭에서 작업 폴더를 열고 새 대화에서 `/hyperlesson-new <파일 경로나 링크>`.
   - 이 명령에서는 과목이나 주제를 묻지 않고, 이 대화에서 바로 강의를 만들기 시작하지 않는다.

플러그인을 업데이트한 뒤에는 `/hyperlesson-update`가 엔진까지 새로 복사한다. 이 명령을 다시 실행해도 엔진만 새로 복사된다(강의 파일은 그대로). 이미 준비된 폴더에서 다시 실행한 경우에는 8번을 건너뛰고, 스튜디오 앱이 없다면 `/hyperlesson-app`을 한 줄로 알려 주기만 한다.
