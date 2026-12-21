// Video types: what kind of lesson a project is (course.json "type"). The type decides which source checks are
// required and where a person has to approve. The writing rules of each type are in the plugin:
// skills/lesson-rules/types/<id>.md (ported from lecture-studio ai-native/templates, 2026-12-11).
//   concept  ideas and principles (science, economics, statistics)            default
//   code     programming, commands, anything that shows code on screen
//   story    history, events, people, tales
//   tool     following along in an app screen (Figma, PowerPoint)
// Switches:
//   verbatim         code on screen must match the source letter for letter (verify.mjs treats a miss as a problem)
//   approve.outline  person | auto     who approves the outline
//   approve.facts    person | auto     auto: ask only when something is outside the source or does not match
//   approve.review   person | auto     auto: approve without asking when the reviewer finds no P1 and screen.mjs passes
// course.json may override single switches: "verbatim": false, "approve": { "review": "person" }
export const TYPES = {
  concept: { label: "개념 설명", fit: "과학, 경제, 통계처럼 개념과 원리를 그림과 예로 설명", verbatim: false, approve: { outline: "person", facts: "auto", review: "auto" } },
  code: { label: "코드와 프로그래밍", fit: "코드, 명령어, 실행 결과를 보여 주는 강의", verbatim: true, approve: { outline: "person", facts: "auto", review: "person" } },
  story: { label: "이야기", fit: "역사, 사건, 인물, 동화처럼 줄거리가 있는 내용", verbatim: false, approve: { outline: "person", facts: "auto", review: "auto" } },
  tool: { label: "도구 화면 따라 하기", fit: "Figma, PowerPoint 같은 프로그램 화면에서 따라 하기", verbatim: false, approve: { outline: "person", facts: "auto", review: "auto" } },
};
const ALL_PERSON = { outline: "person", facts: "person", review: "person" };
export function typeOf(course = {}) {
  const known = !!TYPES[course.type];
  const base = TYPES[course.type] || TYPES.concept;
  // projects made before types existed keep their old behaviour: a person approves everything
  const approve = { ...(known ? base.approve : ALL_PERSON) };
  // delivery to a client (classroom rule set): a person always approves the review
  if (course.ruleset === "classroom") approve.review = "person";
  Object.assign(approve, course.approve || {});
  return { id: known ? course.type : "concept", set: known, label: base.label, fit: base.fit, verbatim: course.verbatim ?? (known ? base.verbatim : false), approve };
}
