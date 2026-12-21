---
name: hyperlesson-status
description: 과목별 강 진행 상태 표를 보여 주고 다음에 할 명령을 추천한다
argument-hint: [과목]
---

`node engine/status.mjs $ARGUMENTS`를 실행해 표를 그대로 보여 준다. 그 아래에 아직 안 끝난 강 중 가장 앞선 단계의 다음 명령을 한 줄로 추천한다 (예: "다음: `/hyperlesson-preview ko-03`").
