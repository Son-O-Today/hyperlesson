# hyperlesson

어떤 자료(PDF, PPTX, 문서, 링크)든 HyperFrames 강의 슬라이드쇼와 영상으로 만드는 Claude Code 플러그인 마켓입니다. macOS와 Windows에서 씁니다.

## 처음 설치 (Claude 데스크톱 앱만 사용)

준비물은 Claude 데스크톱 앱과, Code 탭을 쓸 수 있는 Claude 계정입니다. 나머지는 아래 순서에서 Claude가 검사하고 설치를 돕습니다.

1. **플러그인 설치.** Claude 데스크톱 앱에서 입력창 옆 + 버튼 > Plugins(또는 Add plugins)를 열고, 마켓 `Son-O-Today/hyperlesson`을 추가한 뒤 hyperlesson을 설치합니다. 설치 뒤 앱을 다시 켭니다.
2. **준비.** Code 탭에서 아무 폴더나 연 새 대화에 `/hyperlesson-setup` 을 입력합니다(입력창에서 `/`를 눌러 목록에서 골라도 됩니다). Claude가 차례로 합니다.
   - Node.js, ffmpeg 같은 빠진 프로그램을 검사하고, 설치할지 물은 뒤 직접 설치합니다.
   - 홈 아래 `hyperlessons` 폴더를 작업 폴더로 만들고 엔진과 부품, 렌더용 브라우저를 받습니다(처음 한 번, 몇 분).
   - 스튜디오 앱을 내 계정에 게시하고 링크를 줍니다.
3. **앱 설치.** 받은 링크의 아티팩트를 열고 제목 메뉴(또는 오른쪽 클릭)의 "Install as app"을 누릅니다. 앱을 처음 열 때 "컴퓨터 전체 접근"을 허용합니다.
4. **강의 만들기.** 스튜디오 앱의 "새 시리즈"에서 자료 파일이나 링크를 넣습니다. Claude가 자료를 읽고 채운 양식(강 목록, 대상, 디자인, 목소리 등)을 한 번 확인하고 "시작"을 누르면 끝까지 만듭니다.

사람이 직접 해야 하는 것:
- 맥에 Homebrew가 없으면 한 번 설치해야 합니다. 맥 암호를 묻기 때문에 Claude가 대신할 수 없습니다. 터미널 앱에 https://brew.sh 의 설치 명령 한 줄을 붙여 넣습니다. 준비 단계에서 Claude가 필요할 때 안내합니다.
- 맥에서 플러그인을 추가할 때 "명령어 라인 개발자 도구" 설치 창이 뜨면 설치를 누릅니다(git이 필요합니다). 윈도우는 Git for Windows가 필요합니다.
- 윈도우에서 프로그램을 설치한 뒤에는 Claude 앱을 껐다 켜야 새 프로그램이 잡힙니다.
- 앱 안의 터미널에서 Claude가 로그인을 물으면 같은 계정으로 한 번 로그인합니다.

음성은 ElevenLabs 키(환경 변수 `ELEVENLABS_API_KEY`)가 있으면 쓰고, 없으면 OS 기본 음성으로 만듭니다. 키가 없어도 강의를 끝까지 만들 수 있습니다.

업데이트는 대화에 `/hyperlesson-update` 를 입력합니다. 플러그인과 작업 폴더의 엔진을 함께 올립니다. 스튜디오 앱은 `/hyperlesson-app 업데이트` 로 올립니다.

스튜디오 앱을 쓸 수 없는 경우(교육용 요금제, 관리자가 전체 접근을 끈 조직)에는 Code 탭에서 작업 폴더(`~/hyperlessons`)를 열고 아래 명령을 직접 씁니다.

<details><summary>터미널로 설치하는 경우</summary>

`claude plugin marketplace add Son-O-Today/hyperlesson` 다음 `claude plugin install hyperlesson@hyperlesson`. 프로그램은 맥 `brew install node ffmpeg poppler`, 윈도우 `winget install OpenJS.NodeJS.LTS` 와 `winget install Gyan.FFmpeg`. 음성 키는 맥 `launchctl setenv ELEVENLABS_API_KEY <키>`, 윈도우 `setx ELEVENLABS_API_KEY "<키>"` 후 Claude 앱을 다시 켭니다.

</details>

## 쓰는 순서

```
/hyperlesson-setup                    처음 한 번 (프로그램 점검과 설치, 작업 폴더, 스튜디오 앱)
/hyperlesson-app                      스튜디오 앱을 내 계정에 게시 (업데이트: /hyperlesson-app 업데이트)
/hyperlesson-update                   플러그인과 엔진을 최신으로
/hyperlesson-run <시리즈> [강]        시리즈의 강을 개요부터 검수까지 이어서 만들기 (자동 또는 수동)
/hyperlesson-new <파일 경로나 링크>   자료를 읽고 대상, 디자인, 길이, 목소리를 고른 뒤 개요 확인
/hyperlesson-write <강>               장면별 그림과 움직임 고르기
/hyperlesson-preview <강>             검수 사진과 독립 검수, 고칠 것 고르기
/hyperlesson-quiz <강>                퀴즈 (원할 때, 수업 납품용 묶음은 필수)
/hyperlesson-deliver <강>             최종 승인, 렌더, 납품 묶음
/hyperlesson-status                   진행 표
/hyperlesson-dashboard                진행 상황과 결과물을 웹 화면으로 보기 (http://localhost:4318)
/hyperlesson-course <과목>            (선택) 여러 강을 같은 디자인, 목소리, 규칙으로 묶기
```

`<강>` 자리에는 강 id를 씁니다. 강 id는 `/hyperlesson-new`가 프로젝트 이름에 번호를 붙여 만들고(예: `photosynthesis-01`) 끝날 때 다음 명령과 함께 알려 줍니다. `/hyperlesson-status`에서도 볼 수 있습니다. 같은 프로젝트의 다음 편은 `/hyperlesson-new <다음 강 id>`(예: `photosynthesis-02`)로 시작하며, 디자인, 목소리, 유형, 규칙 묶음은 다시 묻지 않고 이어받습니다.

자료는 PDF, PPTX, DOCX, 글 파일, 웹 링크를 받습니다. 예: `/hyperlesson-new ~/Documents/광합성.pdf` 또는 `/hyperlesson-new https://example.com/article`. 영상 링크는 자막이나 글이 있을 때만 쓸 수 있습니다.

영상 유형도 프로젝트마다 고릅니다(개념 설명, 코드와 프로그래밍, 이야기, 도구 화면 따라 하기). 유형에 따라 쓰는 규칙과 사람이 승인하는 곳이 달라집니다. 어느 유형이든 음성을 만들기 전에 대본의 숫자, 화면 코드, 인용문을 원본과 대조하고(FACTCHECK.md, `engine/verify.mjs`), 검수 전에 기계가 화면을 먼저 검사하며(`engine/screen.mjs`), 납품 뒤 배운 점을 LESSONS.md에 남겨 다음 강에 반영합니다.

규칙 묶음은 프로젝트마다 고릅니다. 기본은 영상이 깨지는 것만 검사하고, 수업 납품용은 첫 장 학습목표, 마지막 장 복습 정리, 퀴즈 필수 같은 규칙까지 검사합니다.

슬라이드쇼(`build/deck/index.html`, 납품 묶음의 deck)는 더블클릭으로 열어도 내레이션 소리가 납니다(0.8.1부터). 0.8.1 전에 만든 슬라이드쇼는 `/hyperlesson-preview <강>`으로 다시 빌드해야 소리가 납니다.

## 구성

```
.claude-plugin/marketplace.json
plugins/hyperlesson/
  .claude-plugin/plugin.json
  skills/       명령 9개(hyperlesson-*)와 참고 스킬 4개. 데스크톱 앱이 commands/ 폴더는 못 찾아서 명령도 스킬로 둔다
  agents/       서브에이전트 5개 (자료 읽기, 원본 대조, 검수, 움직임 찾기, 퀴즈)
  hooks/        세션 시작 안내, 작업 폴더 밖 쓰기 차단, lesson.mjs 저장 때 규칙 검사 (작업 폴더에서만 동작)
  engine/       빌드 엔진 (/hyperlesson-setup 이 작업 폴더로 복사)
  workspace-template/  작업 폴더 기본 파일
```

발주처 자료, 음성 파일, 렌더 결과, API 키는 이 저장소에 넣지 않습니다.

## 라이선스 메모

- `engine/vendor/lottie.min.js`: lottie-web 5.13.0, MIT
- `engine/theme/fonts/`: Jua, Pretendard (SIL Open Font License)

## 진행 대시보드

작업 폴더에서 `/hyperlesson-dashboard`를 입력하거나, 터미널(윈도우는 PowerShell)에서 `node engine/dashboard.mjs`를 실행하면 브라우저에 진행 화면이 열립니다. 프로젝트와 강마다 14단계(개요, 범위 확인, 작성, 규칙 검사, 원본 대조, 음성, 빌드, 자동 화면 검사, 검수 사진, 검수 승인, 퀴즈, 렌더, 납품, 배운 점 기록)의 상태와 다음에 칠 명령, 결과물 미리보기(개요, 슬라이드쇼, 검수 사진, 음성, 퀴즈, 영상)를 봅니다. 읽기 전용이고 추가 설치가 없습니다. 포트는 `--port`로 바꿉니다.

## 사용량 리포트

대시보드가 강의마다 사용량을 보여 줍니다. 강의 카드에 한 줄, 강의 화면의 "사용량"을 펼치면 단계별과 모델별 표, 프로젝트 화면에 강의별 표와 합계, 첫 화면에 작업 폴더 합계와 CSV 받기가 있습니다. 터미널에서는 `node engine/usage.mjs` (`--json`, `--csv`).

| 항목 | 어디서 오나 |
|---|---|
| Claude 토큰(입력, 출력, 캐시 쓰기, 캐시 읽기), 응답 수, 작업 시간 | Claude Code가 이 작업 폴더에서 남긴 대화 기록(`~/.claude/projects/<폴더>/*.jsonl`, 서브에이전트 포함). 읽기만 하고 어디로도 보내지 않습니다. |
| 정가 환산 금액 | 토큰 수에 `engine/prices.json`의 API 정가를 곱한 참고 값. 구독 요금제의 실제 청구액이 아닙니다. 단가가 바뀌면 이 파일을 고칩니다. |
| 음성 글자 수(목소리 종류별), 렌더 횟수와 시간 | `engine/tts.mjs`와 `engine/render.mjs`가 강의 폴더의 `usage.jsonl`에 한 줄씩 적습니다(0.8.0부터). |

알아 둘 점:
- 대화 기록에는 "이 응답은 어느 강의 것"이라는 표시가 없습니다. 그래서 세션이 마지막으로 만진 강의 폴더와 마지막으로 실행한 명령으로 나눕니다. 한 세션에서 여러 강의를 오가면 조금 어긋날 수 있고, 어디에도 못 붙인 것은 "강의에 붙이지 못한 것"으로 따로 셉니다.
- 다른 폴더에서 연 세션으로 이 작업 폴더의 강의를 만들었다면 `hyperlesson-workspace.json`에 `"usageFrom": ["그 폴더 경로"]`를 적습니다. 그 폴더의 기록에서는 이 작업 폴더의 강의에 붙는 응답만 셉니다.
- 구독 요금제의 주간 한도 중 몇 퍼센트를 썼는지는 대화 기록에 남지 않아 보여 주지 못합니다.

## 스튜디오 앱

시리즈 폴더로 강의를 관리하고 만드는 데스크톱 창입니다. 없어도 모든 명령을 그대로 쓸 수 있습니다.

- **시리즈.** 강의는 시리즈 폴더(작업 폴더의 `courses/<이름>`)로 묶입니다. 한 시리즈의 강은 같은 디자인, 목소리, 규칙을 씁니다. 강 하나만 만들어도 강 1개짜리 시리즈가 됩니다. 예전에 만든 프로젝트는 그대로 시리즈로 보입니다.
- **강 화면.** 시리즈에서 강을 누르면 한 화면에 모입니다. 위에는 다섯 단계와 지금 하는 일 한 줄, 가운데에는 만든 화면(검수 사진, 개요, 퀴즈, 영상), 오른쪽에는 할 일(Claude의 질문, 검수할 것, 만들기 버튼)과 단계 목록, AI가 대신 정한 것, 결과물이 있습니다. 대화 기록은 "Claude에게 말하기"를 눌렀을 때만 아래에 펼쳐집니다.
- **새 시리즈.** 자료를 넣으면 Claude가 읽고 시작 양식을 추천값으로 채웁니다. 강 목록, 대상, 영상 유형, 디자인, 길이, 규칙 묶음, 목소리, 그림 방식, 퀴즈, 진행 방식을 한 장에서 정합니다.
- **자동.** 묻지 않고 끝까지 만들고, 영상을 렌더하기 전에 "검수할 것" 목록을 한 번 보여 줍니다. 승인하면 렌더하고, 고칠 것을 적으면 그 강만 다시 만듭니다. 자동 검사와 독립 검수는 그대로 돕니다.
- **수동.** 개요, 그림 고르기, 원본 대조, 검수, 렌더 전에 멈추고 묻습니다.
- 만드는 동안에는 지금 하는 일 한 줄과 진행 막대만 보입니다. Claude와 주고받은 내용은 "자세히 보기"를 눌러야 나옵니다.

1. `/hyperlesson-setup` 이 끝에서 스튜디오 화면을 내 계정의 아티팩트로 게시합니다. 따로 게시하려면 Code 탭에서 `/hyperlesson-app` 을 입력합니다.
2. 그 아티팩트를 열고 제목 메뉴의 "Install as app"을 누릅니다.
3. 앱을 열어 "컴퓨터 전체 접근"을 허용하고, "연결 상태" 화면의 "준비하기"를 차례로 누릅니다.

작업 폴더 안의 파일 고치기와 명령은 묻지 않고 진행하고, 작업 폴더 밖의 파일을 고치려 할 때만 승인 카드가 뜹니다. 강을 펼쳐 "단계별로 보기"를 열면 예전처럼 단계 하나씩 실행할 수 있고, "터미널로 실행"은 같은 단계를 예전 터미널 방식으로 다시 실행합니다.

알아 둘 점:
- 전체 접근은 본인이 만든 앱에만 허용됩니다. 그래서 남이 게시한 스튜디오를 공유받는 대신 각자 자기 계정에 게시합니다.
- 앱은 터미널에 설치된 Claude Code를 쓰고, 없으면 Claude 데스크톱 앱에 들어 있는 것을 찾아 씁니다. 맥에서는 확인했고, 윈도우에서는 아직 확인하지 못했습니다. 못 찾으면 "연결 상태" 화면에 claude 위치를 직접 넣을 수 있습니다.
- 교육용 요금제나 관리자가 전체 접근을 끈 조직에서는 앱을 쓸 수 없습니다. `/hyperlesson-dashboard` 를 쓰세요.

## 라이선스

플러그인 코드는 MIT 라이선스입니다(`LICENSE`). 함께 들어 있는 글꼴(Pretendard, Jua, JetBrains Mono)과 lottie-web은 각 폴더의 라이선스 파일을 따릅니다.
