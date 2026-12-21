---
name: motion-catalog
description: 장면에 넣을 움직임을 고를 때 읽는다. HyperFrames 카탈로그 블록, LottieFiles 무료 Lottie, 원본 그림, 직접 그림(SVG/GSAP) 순서로 찾는 법과 기록 방법.
---

# 움직임 고르는 순서

1. **이미 써 본 것**: `library/catalog-notes.md`에서 비슷한 장면에 좋았던 것을 먼저 본다. 나빴다고 적힌 것은 다시 시험하지 않는다.
2. **HyperFrames 카탈로그**: 목록 전체를 한 번 읽고 고른다 (의미 검색 대신 전체 목록).
   - `npx -y hyperframes@<course.json hyperframes> catalog --json > build/catalog.json` (강 폴더의 `build/render`에서)
   - 블록(block)은 완성된 장면, 컴포넌트(component)는 장면 안에 넣는 조각이다. 이 엔진은 HyperFrames 프로젝트 구조가 아니라서 블록을 그대로 설치하지 않고, 블록의 HTML/CSS/GSAP 동작을 lesson.mjs 장면 HTML과 `data-*` 큐로 옮겨 쓴다. 옮기기 어려운 큰 블록은 고르지 않는다.
   - Lottie를 쓰는 블록: `lottie-character-walk` (캐릭터가 걸어 들어와 카드를 가리킴).
3. **Lottie (LottieFiles 무료)**: 캐릭터 반응, 아이콘 움직임, 축하, 날씨, 교통수단처럼 아이들 강의에 맞는 짧은 동작.
   - 이미 받은 파일: `library/lottie/`. 없으면 LottieFiles에서 무료 파일을 찾아 주소를 사용자에게 보여 주고 승인받아 JSON으로 받는다.
   - 받으면 `library/lottie/LICENSES.md`에 한 줄: 파일명, 출처 주소, 제작자, Lottie Simple License, 받은 날짜.
   - 넣는 법은 `hyperframes-lesson` 스킬의 Lottie 절.
   - 큰 파일(500KB 넘음)은 피한다. 납품 묶음이 무거워진다.
4. **원본 그림**: 교재/PPT 그림. 강사 사진, 영화 포스터는 쓰지 않는다.
5. **직접 그림**: 위가 다 안 맞을 때만 SVG와 큐로 직접 만든다. 왜 1~4를 못 썼는지 OUTLINE.md 해당 슬라이드에 한 줄 적는다.

# 기록

강을 끝낼 때 써 본 블록과 Lottie를 `library/catalog-notes.md`에 한 줄씩 적는다: 이름, 쓴 장면, 좋음/나쁨, 이유.
