---
name: hyperlesson-update
description: hyperlesson 플러그인을 최신 버전으로 올리고 작업 폴더의 엔진도 새로 복사한다. 터미널을 열 필요 없이 Claude 앱 대화에서 쓴다
---

플러그인과 작업 폴더의 엔진을 최신으로 올린다. 사용자에게 터미널 명령을 치라고 하지 않고 직접 실행한다.

1. 지금 버전을 본다: `HYPERLESSON_PLUGIN_ROOT`의 `.claude-plugin/plugin.json`의 version.
2. 차례로 실행한다(Bash 도구): `claude plugin marketplace update hyperlesson` 다음 `claude plugin update hyperlesson@hyperlesson`.
   - `claude` 명령을 찾지 못하면 직접 실행할 수 없다. 이렇게 안내하고 멈춘다: "Claude 앱 입력창 옆 + 버튼의 Plugins 화면에서 hyperlesson 마켓을 새로 고치고 플러그인을 업데이트해 주세요."
   - 마켓 업데이트가 실패하면 출력의 원인을 그대로 알려 준다. 마켓을 지웠다가 다시 추가하는 것은 사용자가 그러라고 할 때만 한다.
3. 새 버전 위치는 `~/.claude/plugins/cache/hyperlesson/hyperlesson/` 아래 가장 높은 버전 폴더다. 버전이 그대로면 "이미 최신입니다"라고 알려 주고 4번으로 간다.
4. 지금 폴더에 `hyperlesson-workspace.json`이 있고 그 안의 `engine` 버전이 새 플러그인 버전과 다르면 `node "<새 버전 위치>/engine/setup.mjs" .`을 실행해 엔진을 새로 복사한다. 강의 파일은 바뀌지 않는다. 작업 폴더가 아니면 이 단계는 건너뛰고, 작업 폴더를 연 대화에서 `/hyperlesson-setup`을 한 번 실행하라고 알려 준다.
5. 결과를 짧게 알려 준다: 이전 버전, 새 버전, 엔진을 올렸는지. 그리고 "새 명령과 바뀐 지시문은 Claude 앱을 다시 켜고 새 대화를 열어야 적용됩니다"라고 알려 준다. 스튜디오 앱을 쓰고 있으면 `/hyperlesson-app 업데이트`도 알려 준다.
