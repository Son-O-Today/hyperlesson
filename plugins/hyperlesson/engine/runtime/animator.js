/* Lesson animator: turns data-* cues on slide elements into one paused GSAP timeline per slide.
   Times come from window.__LESSON (narration timing measured from the real audio), so every cue lands on a spoken line.
   Cue syntax (relative to the slide):  "<line>"  "<line>+0.4"  "<line>@end"  "<line>@end-0.2"  "3.5"  "end-1"
   data-in="<cue>" data-fx="up|down|left|right|pop|fade|zoom|stamp|draw|grow" data-dur="0.5"   appear
   data-out="<cue>"                                                                           disappear
   data-hl="<line> [<line>...]"  data-hl-keep="1|0"      highlight while the line is spoken (story reading)
   data-pulse="<cue>"                                                                         short attention pulse
   data-count="<line>"                                                                        bar that empties during the pause after the line
   data-kb="1>1.08"                                                                           slow push-in over the whole slide
   data-move="<cue>" data-to='{"x":0,"y":0,"scale":1}'                                         move to a new pose at the cue */
(function () {
  var L = window.__LESSON;
  var css = getComputedStyle(document.documentElement);
  var HL_BG = css.getPropertyValue("--hl-bg").trim() || "rgba(255,214,102,.85)";
  var INK = css.getPropertyValue("--ink").trim() || "#222";
  var DIM = css.getPropertyValue("--dim").trim() || "#9a9a9a";

  L.slides.forEach(function (S) {
    var root = document.getElementById(S.id);
    var tl = gsap.timeline({ paused: true });
    var lines = {};
    S.lines.forEach(function (ln, i) { ln.next = S.lines[i + 1] ? S.lines[i + 1].start : S.duration; lines[ln.id] = ln; });

    function cue(str) {
      str = String(str).trim();
      if (/^-?\d+(\.\d+)?$/.test(str)) return +str;
      var m = /^end([+-]\d+(\.\d+)?)?$/.exec(str);
      if (m) return S.duration + (m[1] ? +m[1] : 0);
      m = /^([\w-]+?)(@end)?([+-]\d+(\.\d+)?)?$/.exec(str);
      if (!m || !lines[m[1]]) { console.warn("[lesson] unknown cue", str, "in", S.id); return 0; }
      var ln = lines[m[1]];
      return (m[2] ? ln.end : ln.start) + (m[3] ? +m[3] : 0);
    }
    function clampT(t) { return Math.max(0, Math.min(S.duration - 0.06, t)); }

    // slide entrance
    var stage = root.querySelector(".stage");
    tl.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power1.out" }, 0);

    var FX = {
      up: [{ opacity: 0, y: 46 }, { opacity: 1, y: 0, ease: "power3.out" }],
      down: [{ opacity: 0, y: -46 }, { opacity: 1, y: 0, ease: "power3.out" }],
      left: [{ opacity: 0, x: -90 }, { opacity: 1, x: 0, ease: "power3.out" }],
      right: [{ opacity: 0, x: 90 }, { opacity: 1, x: 0, ease: "power3.out" }],
      pop: [{ opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1, ease: "back.out(1.8)" }],
      fade: [{ opacity: 0 }, { opacity: 1, ease: "power1.out" }],
      zoom: [{ opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1, ease: "power2.out" }],
      stamp: [{ opacity: 0, scale: 1.8, rotation: -8 }, { opacity: 1, scale: 1, rotation: 0, ease: "back.out(2.2)" }],
      grow: [{ opacity: 0, scaleX: 0, transformOrigin: "left center" }, { opacity: 1, scaleX: 1, ease: "power2.out" }],
    };

    root.querySelectorAll("[data-in]").forEach(function (el) {
      var t = clampT(cue(el.dataset.in));
      var d = +(el.dataset.dur || 0.55);
      var fx = el.dataset.fx || "up";
      if (fx === "draw") {
        var len = el.getTotalLength ? el.getTotalLength() : 1000;
        tl.fromTo(el, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 }, { strokeDashoffset: 0, duration: d, ease: "power1.inOut" }, t);
        return;
      }
      var f = FX[fx] || FX.up;
      tl.fromTo(el, f[0], Object.assign({ duration: d }, f[1]), t);
    });
    root.querySelectorAll("[data-out]").forEach(function (el) {
      tl.to(el, { opacity: 0, duration: +(el.dataset.outDur || 0.35), ease: "power1.in" }, clampT(cue(el.dataset.out)));
    });
    root.querySelectorAll("[data-move]").forEach(function (el) {
      var to = JSON.parse(el.dataset.to || "{}");
      tl.to(el, Object.assign({ duration: +(el.dataset.moveDur || 0.8), ease: el.dataset.ease || "power2.inOut" }, to), clampT(cue(el.dataset.move)));
    });
    root.querySelectorAll("[data-hl]").forEach(function (el) {
      var keep = el.dataset.hlKeep !== "0";
      tl.set(el, { color: DIM, backgroundColor: "rgba(0,0,0,0)" }, 0);
      el.dataset.hl.split(/\s+/).forEach(function (id) {
        var ln = lines[id];
        if (!ln) { console.warn("[lesson] unknown hl line", id); return; }
        tl.to(el, { color: INK, backgroundColor: HL_BG, duration: 0.18 }, ln.start - 0.05);
        tl.to(el, { backgroundColor: "rgba(0,0,0,0)", color: keep ? INK : DIM, duration: 0.25 }, Math.max(ln.start + 0.2, ln.end - 0.05));
      });
    });
    root.querySelectorAll("[data-pulse]").forEach(function (el) {
      var t = clampT(cue(el.dataset.pulse));
      tl.to(el, { scale: 1.1, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }, t);
    });
    root.querySelectorAll("[data-count]").forEach(function (el) {
      var ln = lines[el.dataset.count];
      if (!ln) return;
      var bar = el.querySelector(".count-bar") || el;
      var gap = Math.max(0.5, ln.next - ln.end - 0.1);
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2 }, ln.end);
      tl.fromTo(bar, { scaleX: 1, transformOrigin: "left center" }, { scaleX: 0, duration: gap, ease: "none" }, ln.end);
      tl.to(el, { opacity: 0, duration: 0.2 }, ln.end + gap);
    });
    // repeated motion from a cue: data-loop="swing|bob|shake|nod|run|breathe" data-loop-at="<cue>" data-loop-n="6"
    var LOOP = {
      swing: [{ rotation: -9 }, { rotation: 9, duration: 0.7, ease: "sine.inOut" }],
      bob: [{ y: 0 }, { y: -18, duration: 0.6, ease: "sine.inOut" }],
      shake: [{ x: -6 }, { x: 6, duration: 0.07, ease: "none" }],
      nod: [{ rotation: 0 }, { rotation: 16, duration: 0.45, ease: "sine.inOut" }],
      run: [{ y: 0, rotation: -2 }, { y: -14, rotation: 2, duration: 0.16, ease: "sine.inOut" }],
      breathe: [{ scale: 1 }, { scale: 1.05, duration: 0.9, ease: "sine.inOut" }],
    };
    root.querySelectorAll("[data-loop]").forEach(function (el) {
      var L2 = LOOP[el.dataset.loop]; if (!L2) return;
      var t = clampT(cue(el.dataset.loopAt || "0"));
      var n = +(el.dataset.loopN || 0);
      if (!n) n = Math.max(1, Math.floor((S.duration - t) / L2[1].duration) - 1);
      if (n % 2 === 0) n -= 1;
      tl.fromTo(el, L2[0], Object.assign({ yoyo: true, repeat: n }, L2[1]), t);
    });
    root.querySelectorAll("[data-kb]").forEach(function (el) {
      var p = el.dataset.kb.split(">");
      tl.fromTo(el, { scale: +p[0] }, { scale: +p[1], duration: S.duration, ease: "none" }, 0);
    });
    // captions: one span per spoken line
    root.querySelectorAll(".cap [data-line]").forEach(function (sp) {
      var ln = lines[sp.dataset.line];
      if (!ln) return;
      tl.fromTo(sp, { opacity: 0 }, { opacity: 1, duration: 0.12 }, ln.start);
      tl.to(sp, { opacity: 0, duration: 0.12 }, Math.min(ln.next, ln.end + 0.6) - 0.12);
    });
    // keep the timeline exactly as long as the slide
    tl.set({}, {}, S.duration);
    window.__timelines[S.id] = tl;
  });
  window.__timelines["main"] = gsap.timeline({ paused: true }).set({}, {}, L.total);
})();
