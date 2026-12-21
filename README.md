# hyperlesson

어떤 자료(PDF, PPTX, 문서, 링크)든 HyperFrames 강의 슬라이드쇼와 영상으로 만드는 Claude Code 플러그인 마켓입니다. macOS와 Windows에서 씁니다.

## 설치 (Claude 데스크톱 앱, Code 탭)

1. 이 저장소를 마켓으로 추가하고 `hyperlesson` 플러그인을 설치합니다.
   - 데스크톱 앱: 입력창 옆 + 버튼 > Plugins(또는 Add plugins)에서 마켓 `Son-O-Today/hyperlesson`을 추가하고 hyperlesson을 설치합니다. 데스크톱 앱 채팅창의 `/plugin ...` 입력은 플러그인 화면만 엽니다.
   - 터미널(맥, 윈도우 공통): `claude plugin marketplace add Son-O-Today/hyperlesson` 다음 `claude plugin install hyperlesson@hyperlesson`
   - 업데이트: 터미널에서 `claude plugin marketplace update hyperlesson` 다음 `claude plugin update hyperlesson@hyperlesson`, 그리고 앱의 Code 세션을 새로 엽니다.
2. Code 탭에서 아무 폴더나 연 대화에 `/hyperlesson-setup` 을 입력합니다(입력창에서 `/`를 눌러 목록에서 골라도 됩니다). 홈 아래 `hyperlessons` 폴더를 작업 폴더로 만들고(다른 폴더를 고를 수도 있습니다), 엔진을 복사하고 부품을 설치한 뒤, 이 컴퓨터에 빠진 프로그램과 OS별 설치 명령을 알려 줍니다.
3. Code 탭에서 그 작업 폴더(`~/hyperlessons`)를 열고 새 대화를 시작합니다. 강의 명령은 여기서 씁니다.

필요한 것: Node.js 20 이상, ffmpeg, Chrome. 음성은 ElevenLabs 키(`ELEVENLABS_API_KEY`)가 있으면 쓰고, 없으면 OS 기본 음성으로 대신 만듭니다.

| | macOS | Windows |
|---|---|---|
| Node.js | `brew install node` | `winget install OpenJS.NodeJS.LTS` |
| ffmpeg | `brew install ffmpeg` | `winget install Gyan.FFmpeg` |
| Chrome | `brew install --cask google-chrome` | `winget install Google.Chrome` |
| 음성 키 | `launchctl setenv ELEVENLABS_API_KEY <키>` | `setx ELEVENLABS_API_KEY "<키>"` |

키를 넣은 뒤에는 Claude 앱을 다시 켭니다. Windows의 Claude Code는 Git for Windows가 필요합니다.

## 쓰는 순서

```
/hyperlesson-setup                    처음 한 번, 그리고 플러그인 업데이트 뒤 (프로그램과 키 점검만)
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

## 스튜디오 앱 (선택)

진행 상태를 보고 단계 버튼을 누르는 데스크톱 창입니다. 없어도 모든 명령을 그대로 쓸 수 있습니다.

1. Claude 데스크톱 앱의 Code 탭에서 `/hyperlesson-app` 을 입력합니다. 스튜디오 화면이 내 계정의 아티팩트로 게시됩니다.
2. 그 아티팩트를 열고 제목 메뉴의 "Install as app"을 누릅니다.
3. 앱을 열어 "컴퓨터 전체 접근"을 허용하고, "연결 상태" 화면의 "준비하기"를 차례로 누릅니다.

알아 둘 점:
- 전체 접근은 본인이 만든 앱에만 허용됩니다. 그래서 남이 게시한 스튜디오를 공유받는 대신 각자 자기 계정에 게시합니다.
- 앱은 터미널에 설치된 Claude Code를 쓰고, 없으면 Claude 데스크톱 앱에 들어 있는 것을 찾아 씁니다(macOS). 따로 설치하지 않아도 됩니다.
- 교육용 요금제나 관리자가 전체 접근을 끈 조직에서는 앱을 쓸 수 없습니다. `/hyperlesson-dashboard` 를 쓰세요.

## 라이선스

플러그인 코드는 MIT 라이선스입니다(`LICENSE`). 함께 들어 있는 글꼴(Pretendard, Jua, JetBrains Mono)과 lottie-web은 각 폴더의 라이선스 파일을 따릅니다.
