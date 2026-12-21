// Rule sets: which content rules check.mjs and package.mjs enforce for a project (course.json "ruleset").
// Things that break the video (missing files, bad cues, outside URLs) are always checked; these are extra.
//   basic      any material, no content rules (default)
//   classroom  school delivery: goals first, review last, quiz required, no interpunct, no YouTube, one language
// course.json may also override single rules: "rules": { "quiz": true }
export const RULESETS = {
  basic: { goalFirst: false, reviewLast: false, quiz: false, noInterpunct: false, noYoutube: false, singleLanguage: false },
  classroom: { goalFirst: true, reviewLast: true, quiz: true, noInterpunct: true, noYoutube: true, singleLanguage: true },
};
export const RULE_LABELS = {
  goalFirst: "첫 장은 학습목표", reviewLast: "마지막 장은 복습 정리", quiz: "퀴즈.md 필수",
  noInterpunct: "가운뎃점 금지", noYoutube: "유튜브는 그림으로 대체", singleLanguage: "영어 과목은 한국어 없이",
};
export function rulesOf(course = {}) {
  const base = RULESETS[course.ruleset] || RULESETS.basic;
  return { ...base, ...(course.rules || {}) };
}
