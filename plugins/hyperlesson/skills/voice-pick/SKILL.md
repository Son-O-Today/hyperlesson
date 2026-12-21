---
name: voice-pick
description: 과목의 내레이션 목소리를 정할 때 읽는다. 후보 샘플을 만들어 사용자가 듣고 고르게 하는 방법과 엔진의 목소리 설정.
---

# 목소리 고르기

엔진(`engine/tts.mjs`)이 아는 목소리 종류:

| provider | 언어 | 비용 | 설정 |
|---|---|---|---|
| eleven | 한국어, 영어 | 유료 (ELEVENLABS_API_KEY 필요) | voice(목소리 id), model(eleven_v3 등), settings(stability, similarity_boost), fallback |
| kokoro | 영어만 | 무료, 로컬 | voice (af_heart, am_adam, am_michael ...) |
| chatterbox | 한국어 포함 | 무료, 로컬 (`CHATTERBOX_PY` 또는 ~/chatterbox-local-kit) | lang, exaggeration, cfg |
| say | macOS 기본(Yuna), Windows 기본 음성 | 무료 | 임시용. 키가 없을 때 fallback |

샘플 강(2026-12-10)에서 정한 값: 한국어 내레이션 ElevenLabs `k5siOxi4qsPS2kASoRt7` (eleven_v3), 영어 문장 Kokoro af_heart, am_adam, am_michael. 이미 정한 과목은 다시 묻지 않는다.

## 순서
1. 과목 대상과 말투에 맞는 후보 3~6개를 정한다.
2. 같은 문장 2개(인사 한 줄, 수업 문장 한 줄)로 후보마다 mp3를 만든다: 임시 lesson 폴더에 한 장짜리 lesson.mjs를 만들고 `node engine/tts.mjs <폴더>`. ElevenLabs 키가 없으면 사용자에게 키를 어디서 가져올지 묻는다(허락 없이 다른 폴더의 키를 읽지 않는다).
3. 파일 경로를 번호와 함께 보여 주고 AskUserQuestion으로 고르게 한다.
4. 고른 값을 course.json `voices`에 저장한다.
