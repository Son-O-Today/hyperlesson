---
name: hyperlesson-quiz
description: 강 내용으로 퀴즈.md를 만든다 (정답 *, 오답 -, 해설 >)
argument-hint: <강 id> [문항 수]
---

강 `$ARGUMENTS`의 퀴즈를 만든다.

1. 문항 수가 인자에 없으면 AskUserQuestion: "5문항 (추천)", "3문항", "8문항", 직접 입력. 과목에 이미 퀴즈가 있으면 그 문항 수를 추천으로 둔다.
2. `quiz-writer` 서브에이전트에게 lesson.mjs와 OUTLINE.md의 학습목표, 기존 퀴즈 한 개(형식 예시: 같은 과목 이전 강 또는 `courses/*/lessons/*/퀴즈.md`)를 넘긴다.
3. 받은 초안을 보여 주고 AskUserQuestion: "이대로 승인 (추천)", "문항 고치기", "다시 만들기".
4. `courses/<과목>/lessons/$ARGUMENTS/퀴즈.md`에 저장한다 (훅이 가운뎃점 검사). 다음 명령 `/hyperlesson-deliver $ARGUMENTS`를 알려 준다.

형식 (샘플과 같게):
```
# <강 id> <강 제목>

## 퀴즈
<질문>
* <정답>
- <오답>
- <오답>
> <해설>
```
