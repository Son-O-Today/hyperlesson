---
name: hyperlesson-dashboard
description: 강의 진행 상황을 웹 화면으로 보여 주는 로컬 대시보드를 켠다. 프로젝트와 강마다 단계(개요부터 납품까지) 상태와 결과물 미리보기(개요, 슬라이드쇼, 검수 사진, 음성, 퀴즈, 영상)를 본다
argument-hint: [끄기]
---

진행 대시보드를 켠다. 대시보드는 읽기만 하고 아무 파일도 고치지 않는다. 맥과 윈도우에서 똑같이 돈다(Node만 필요).

1. 작업 폴더에 `engine/dashboard.mjs`가 없으면 엔진이 옛 버전이다. `/hyperlesson-setup`을 먼저 하라고 안내하고 멈춘다.
2. 이미 켜져 있는지 본다: `node -e "fetch('http://127.0.0.1:4318/api/ping').then(r=>r.json()).then(j=>console.log(j.root)).catch(()=>console.log('off'))"`. 이 작업 폴더 경로가 나오면 3번을 건너뛴다.
3. 켠다: `node engine/dashboard.mjs`를 백그라운드로 실행한다(Bash 도구의 run_in_background). 브라우저가 자동으로 열린다. 포트 4318이 다른 프로그램에 쓰이고 있으면 다음 번호로 켜지니, 출력에 나온 주소를 읽는다.
4. 사용자에게 알려 준다:
   - 주소 (보통 http://localhost:4318)
   - 화면은 4초마다 스스로 새로 고쳐진다. 단계마다 나오는 명령은 "복사"를 눌러 Claude 입력창에 붙여 넣으면 된다.
   - 이 대시보드는 지금 Claude 세션이 끝나면 같이 꺼진다. 계속 켜 두려면 터미널(윈도우는 PowerShell)에서 작업 폴더로 가서 `node engine/dashboard.mjs`를 실행하면 된다.
5. 인자가 "끄기"(또는 stop, off)면 3번에서 켠 백그라운드 작업을 끝낸다. 이 세션에서 켠 것이 아니면 끄는 방법만 알려 준다: 켠 터미널에서 Ctrl+C.

옵션: `--port <번호>`로 포트를 바꾸고, `--no-open`으로 브라우저를 열지 않는다.
