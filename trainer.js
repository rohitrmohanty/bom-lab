// Bom Lab trainer: multiple-choice and typed drills with spaced repetition and a placement test.
// Decks come from cards.js (window.PT_DECKS, window.PT_VERBS). Progress lives in state.cards.
(function () {
  "use strict";

  var GAPS = [0, 1, 3, 7, 16, 35, 75, 150];   // days until the next review, by box
  var MAX_REVIEWS = 25, MAX_NEW = 10, ROUND = 12;
  // New cards are dealt round-robin from these decks, in this order, so each day mixes them.
  var NEW_ORDER = ["falsos", "frases", "cognates", "verbs", "fam", "gender", "sons", "fala", "zap", "brpt"];
  var PERSONS = ["eu", "você / ele / ela", "nós", "vocês / eles"];

  // ---------- cards ----------
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  var decks = [], cards = [], byId = {}, byDeck = {};

  function build() {
    if (cards.length) return;
    decks = (window.PT_DECKS || []).slice();
    decks.forEach(function (d) {
      byDeck[d.id] = [];
      d.cards.forEach(function (c) {
        add(d.typed ? { deck: d.id, typed: true, q: c[0], a: c[1], accept: [c[1]].concat(c[2] || []), wrong: [], note: c[3] || "" }
                    : { deck: d.id, q: c[0], a: c[1], wrong: c[2] || [], note: c[3] || "" });
      });
    });
    // Verb deck, generated from the table: every verb, tense and person.
    var V = window.PT_VERBS || {}, vd = { id: "verbs", title: "Verbs", pt: "Verbos", blurb: "15 key verbs, present and past (pretérito perfeito)" };
    decks.splice(5, 0, vd);
    byDeck.verbs = [];
    Object.keys(V).forEach(function (inf) {
      [["pres", "present"], ["past", "past"]].forEach(function (t) {
        var forms = V[inf][t[0]];
        forms.forEach(function (f, i) {
          var wrong = forms.filter(function (x) { return x !== f; }).filter(function (x, j, arr) { return arr.indexOf(x) === j; });
          add({
            deck: "verbs", q: "**" + inf + "** (" + V[inf].m + ") · " + PERSONS[i] + " · " + t[1], a: f, wrong: wrong,
            note: inf + ", " + t[1] + ": " + forms.join(", ") + (i === 2 ? ". In speech, a gente + " + forms[1] + " is common." : ""), fill: t[0]
          });
        });
      });
    });
    function add(c) { c.id = c.deck + ":" + hash(c.q); byId[c.id] = c; byDeck[c.deck].push(c); cards.push(c); }
  }

  function deckOf(id) { return decks.filter(function (d) { return d.id === id; })[0]; }

  // Options: the answer plus the card's wrong options. Verb cards top up from other verbs in the same tense.
  function options(c) {
    var w = c.wrong.slice(0, 3);
    if (!c.wrong.length || (c.fill && w.length < 3)) {
      var pool = byDeck[c.deck].filter(function (x) { return x.a !== c.a && (!c.fill || x.fill === c.fill); }).map(function (x) { return x.a; });
      shuffle(pool).forEach(function (a) { if (w.length < 3 && w.indexOf(a) < 0) w.push(a); });
    }
    return shuffle([c.a].concat(w));
  }

  // ---------- typed answers ----------
  // Case, punctuation, extra spaces and a leading "eu" don't matter. Missing accents still count, with a warning.
  function norm(t) {
    return String(t).toLowerCase().replace(/[.,!?¿¡;:"'“”()…]/g, " ").replace(/\s+/g, " ").trim().replace(/^eu /, "");
  }
  function bare(t) { return norm(t).normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function check(c, typed) {
    var t = norm(typed), b = bare(typed);
    if (!t) return { ok: false };
    for (var i = 0; i < c.accept.length; i++) if (norm(c.accept[i]) === t) return { ok: true, exact: true };
    for (i = 0; i < c.accept.length; i++) if (bare(c.accept[i]) === b) return { ok: true, exact: false, match: c.accept[i] };
    return { ok: false };
  }

  // ---------- scheduling ----------
  function today(off) { var d = new Date(); d.setDate(d.getDate() + (off || 0)); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function rec(st, id) { st.cards = st.cards || {}; return st.cards[id]; }
  function isDue(r) { return r && r.due <= today(); }
  function strong(r) { return !!r && /111$/.test(r.h || "") && r.b >= 3; }
  function weak(r) { return !!r && ((r.h || "").slice(-4).split("0").length - 1) >= 2; }

  function answer(st, c, ok, schedule) {
    st.cards = st.cards || {};
    var r = st.cards[c.id], fresh = !r;
    if (!r) r = st.cards[c.id] = { b: 0, due: today(), n: 0, r: 0, h: "" };
    r.n++; if (ok) r.r++;
    r.h = (r.h + (ok ? "1" : "0")).slice(-6);
    r.t = Date.now();
    if (!ok) { r.b = 0; r.due = today(); r.w = 1; }
    else if (schedule && (fresh || isDue(r))) { r.b = Math.min(r.b + 1, GAPS.length - 1); r.due = today(GAPS[r.b]); }
    return fresh;
  }

  function newToday(st) { var n = st.newDay || {}; return n.d === today() ? n.n : 0; }
  function countNew(st) { if (!st.newDay || st.newDay.d !== today()) st.newDay = { d: today(), n: 0 }; st.newDay.n++; }

  function plan(st) {
    build();
    var due = cards.filter(function (c) { return isDue(rec(st, c.id)); });
    due.sort(function (a, b) { return rec(st, a.id).due < rec(st, b.id).due ? -1 : 1; });
    due = due.slice(0, MAX_REVIEWS);
    var room = Math.max(0, MAX_NEW - newToday(st)), fresh = [];
    var queues = NEW_ORDER.map(function (d) { return (byDeck[d] || []).filter(function (c) { return !rec(st, c.id); }); });
    for (var k = 0; fresh.length < room && queues.some(function (q) { return q.length; }); k++) {
      var q = queues[k % queues.length];
      if (q.length) fresh.push(q.shift());
    }
    return { due: due, fresh: fresh };
  }

  function nextDue(st) {
    var all = Object.keys(st.cards || {}).map(function (k) { return st.cards[k].due; }).filter(function (d) { return d > today(); }).sort();
    return all[0] || "";
  }

  function summary(st) {
    build();
    var p = plan(st), s = 0, seen = 0;
    cards.forEach(function (c) { var r = rec(st, c.id); if (r) seen++; if (strong(r)) s++; });
    return { due: p.due.length, fresh: p.fresh.length, strong: s, seen: seen, total: cards.length, next: nextDue(st), place: st.place || null };
  }

  // ---------- sessions ----------
  // A session is a queue of cards. A missed card comes back three questions later, once.
  var S = null;  // current session
  function startSession(kind, list, opts) {
    S = { kind: kind, queue: list.slice(), i: 0, right: 0, done: 0, missed: [], seen: {}, retried: {}, answers: [], opts: opts || {} };
  }

  function sample(list, n) { return shuffle(list.slice()).slice(0, n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function deckRound(st, id) {
    var list = byDeck[id] || [];
    // Weak and unseen cards first, then the rest at random.
    var w = list.filter(function (c) { return weak(rec(st, c.id)); });
    var u = list.filter(function (c) { return !rec(st, c.id); });
    var pick = shuffle(w).concat(shuffle(u)).concat(shuffle(list.slice()));
    var out = [];
    pick.forEach(function (c) { if (out.length < ROUND && out.indexOf(c) < 0) out.push(c); });
    return shuffle(out);
  }

  var PLACEMENT = [["falsos", 4], ["frases", 3], ["sons", 3], ["verbs", 4], ["gender", 3], ["fala", 3], ["brpt", 2], ["cognates", 2]];
  var AREA = {
    sons: { name: "Sounds", start: ["s1-vowels", "s5-chi-ji", "s7-rhythm"] },
    verbs: { name: "Verbs and grammar", start: ["g1-ser-estar", "g4-irregulars", "g8-past"] },
    gender: { name: "Gender and contractions", start: ["g2-gender", "c3-gender-flips", "g6-this-that-mine"] },
    falsos: { name: "False friends", start: ["c1-false-es", "c1-false-es", "c5-english-false"] },
    fala: { name: "Casual speech", start: ["o1-slow", "o2-reductions", "o4-questions"] },
    brpt: { name: "Brazil vs Portugal", start: ["c6-br-pt-words", "c6-br-pt-words", "c7-br-pt-grammar"] },
    cognates: { name: "Spanish → Portuguese", start: ["c4-spanish-habits", "c2-cognates", "c2-cognates"] },
    frases: { name: "Building sentences", start: ["f1-hello", "g3-present", "g8-past"] }
  };
  function placementList() {
    var out = [];
    PLACEMENT.forEach(function (p) { out = out.concat(sample(byDeck[p[0]], p[1])); });
    return shuffle(out);
  }

  // ---------- speech ----------
  var voice = null;
  function findVoice() {
    try {
      var vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
      voice = vs.filter(function (v) { return /^pt[-_]BR/i.test(v.lang); })[0] || vs.filter(function (v) { return /^pt/i.test(v.lang); })[0] || null;
    } catch (e) { voice = null; }
  }
  if (window.speechSynthesis) { findVoice(); try { speechSynthesis.onvoiceschanged = findVoice; } catch (e) {} }
  function bold(q) { var m = /\*\*(.+?)\*\*/.exec(q); return m ? m[1] : ""; }
  function sayText(c) {
    if (c.deck === "verbs" || c.deck === "cognates" || c.deck === "brpt" || c.deck === "fam") return c.a.replace(/\(.*?\)/g, "");
    if (c.deck === "gender") return c.a + " " + c.q.replace(/^_+\s*/, "").replace(/\(.*\)/, "");
    if (c.deck === "zap") return c.a.replace(/\(.*?\)/g, "");
    return bold(c.q).replace(/\//g, " ");
  }
  function speak(text) {
    if (!text || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "pt-BR"; if (voice) u.voice = voice; u.rate = 0.9;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  // ---------- rendering ----------
  var ctx, app;
  function esc(s) { return ctx.esc(s); }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }

  function css() {
    if (document.getElementById("tr-css")) return;
    var st = document.createElement("style"); st.id = "tr-css";
    st.textContent =
      ".tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:0 0 14px}" +
      ".tr-deck{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;text-align:left;box-shadow:var(--shadow)}" +
      ".tr-deck b{display:block;font-size:15px}.tr-deck i{font-style:normal;color:var(--muted);font-size:13px}" +
      ".tr-deck p{margin:6px 0 8px;font-size:13px;color:var(--muted);line-height:1.4}" +
      ".tr-meter{height:6px;background:var(--panel-2);border-radius:99px;overflow:hidden}.tr-meter>span{display:block;height:100%;background:var(--accent)}" +
      ".tr-big{font:800 34px/1 var(--sans);margin:4px 0}.tr-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
      ".tr-q{font-size:20px;line-height:1.4;margin:6px 0 16px}.tr-q b{color:var(--accent)}body.mistakes .tr-q b{color:inherit}" +
      ".tr-opts{display:grid;gap:8px}.tr-opt{display:flex;gap:10px;align-items:center;text-align:left;background:var(--panel);border:2px solid var(--line);border-radius:12px;padding:12px 14px;font-size:16px}" +
      ".tr-opt kbd{flex:none;width:22px;height:22px;border-radius:6px;background:var(--panel-2);display:grid;place-items:center;font:700 12px var(--sans);color:var(--muted)}" +
      ".tr-opt.ok{border-color:var(--good);background:color-mix(in srgb,var(--good) 14%,var(--panel))}" +
      ".tr-opt.no{border-color:var(--bad);background:color-mix(in srgb,var(--bad) 12%,var(--panel))}" +
      ".tr-opt:disabled{cursor:default;color:var(--text)}" +
      ".tr-fb{margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--panel-2);font-size:14px;line-height:1.5}" +
      ".tr-fb strong{display:block;font-size:15px;margin-bottom:2px}.tr-fb.ok strong{color:var(--good)}.tr-fb.no strong{color:var(--bad)}" +
      ".tr-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--muted);margin-bottom:6px}" +
      ".tr-list{margin:8px 0 0;padding:0;list-style:none}.tr-list li{padding:8px 0;border-top:1px solid var(--line);font-size:14px}" +
      ".tr-list li span{color:var(--muted)}.tr-chk{display:flex;gap:8px;align-items:center;font-size:14px;margin-top:10px}" +
      ".tr-areas td{padding:6px 8px 6px 0;font-size:14px;vertical-align:top}.tr-areas td:last-child{color:var(--muted)}" +
      ".tr-btn{display:inline-block;border:0;border-radius:999px;padding:10px 18px;font-weight:700;background:var(--accent);color:var(--on-accent);text-decoration:none}" +
      ".tr-btn.ghost{background:var(--panel-2);color:var(--text)}" +
      ".tr-in{width:100%;box-sizing:border-box;font:inherit;font-size:18px;padding:12px 14px;border:2px solid var(--line);border-radius:12px;background:var(--panel);color:var(--text)}" +
      ".tr-in.ok{border-color:var(--good)}.tr-in.no{border-color:var(--bad)}";
    document.head.appendChild(st);
  }

  function render(appEl, c, preset) {
    app = appEl; ctx = c; build(); css();
    if (preset === "placement") { startSession("placement", placementList()); return question(); }
    if (preset && byDeck[preset]) { startSession("deck", deckRound(ctx.state, preset), { deck: preset }); return question(); }
    home();
  }

  function home() {
    S = null;
    var st = ctx.state, sm = summary(st), p = plan(st);
    var h = '<a class="back" href="#">← All lines</a>' +
      '<div class="linehead"><span class="lbadge">T</span><div><h1>Trainer</h1><div class="jp">treino · practice</div></div></div>';

    h += '<div class="card"><h2>Today · Hoje</h2>';
    if (sm.due || sm.fresh) {
      h += '<div class="tr-big">' + (sm.due + sm.fresh) + '</div><p class="small" style="margin:0 0 12px">' +
        [sm.due ? sm.due + " to review" : "", sm.fresh ? sm.fresh + " new" : ""].filter(Boolean).join(" · ") + '</p>' +
        '<button class="tr-btn" id="tr-today">Start today\'s session</button>';
    } else {
      h += '<p style="margin:0">All caught up' + (sm.next ? ". Next review " + esc(sm.next) : "") + '. Free practice below still helps.</p>';
    }
    h += '<label class="tr-chk"><input type="checkbox" id="tr-speak"' + (st.speak ? " checked" : "") + '> Say the Portuguese aloud' +
      (window.speechSynthesis ? "" : " (not supported in this browser)") + '</label>' +
      '<div class="count">' + sm.strong + ' strong · ' + sm.seen + ' seen · ' + sm.total + ' cards</div></div>';

    h += '<div class="card"><h2>Placement test · Teste de nível</h2>';
    if (sm.place) {
      h += '<p style="margin:0 0 10px">Last test ' + esc(sm.place.date) + ': <b>' + sm.place.score + ' / ' + sm.place.total + '</b> (' +
        Math.round(100 * sm.place.score / sm.place.total) + '%).</p>' + areasTable(sm.place.areas) +
        '<a class="tr-btn ghost" href="#train/placement">Retake the test</a>';
    } else {
      h += '<p style="margin:0 0 12px">A little Spanish and a little Portuguese? 24 questions, about 6 minutes: false friends, three sentences you type, sounds, verbs, gender, casual speech and Brazil vs Portugal. You get a starting station for each area.</p>' +
        '<a class="tr-btn" href="#train/placement">Take the placement test</a>';
    }
    h += '</div>';

    var weakList = cards.filter(function (c) { return weak(rec(st, c.id)); });
    if (weakList.length) h += '<div class="card"><h2>Your weak cards</h2><p class="small" style="margin:0 0 10px">' + weakList.length +
      ' card' + (weakList.length > 1 ? 's' : '') + ' missed twice in the last four tries.</p><button class="tr-btn" id="tr-weak">Drill them</button></div>';

    h += '<h2 class="lines-h">Decks <span>baralhos</span></h2><div class="tr-grid">';
    decks.forEach(function (d) {
      var list = byDeck[d.id], s = 0, seen = 0;
      list.forEach(function (c) { var r = rec(st, c.id); if (r) seen++; if (strong(r)) s++; });
      h += '<a class="tr-deck" href="#train/' + esc(d.id) + '" style="text-decoration:none"><b>' + esc(d.title) + '</b><i>' + esc(d.pt) + '</i>' +
        '<p>' + esc(d.blurb) + '</p><div class="tr-meter"><span style="width:' + Math.round(100 * s / list.length) + '%"></span></div>' +
        '<div class="count">' + s + ' strong · ' + seen + ' / ' + list.length + ' seen</div></a>';
    });
    h += '</div>';
    app.innerHTML = h;

    var t = document.getElementById("tr-today");
    if (t) t.onclick = function () {
      startSession("today", shuffle(p.due.concat(p.fresh))); question();
    };
    var w = document.getElementById("tr-weak");
    if (w) w.onclick = function () { startSession("weak", shuffle(weakList).slice(0, 20)); question(); };
    var sp = document.getElementById("tr-speak");
    sp.onchange = function () { st.speak = sp.checked; ctx.save(); if (sp.checked) speak("Bom dia! Tudo bem?"); };
  }

  // Links back to the trainer page: if we're already on #train, the hash won't change, so redraw directly.
  function wireHome() {
    Array.prototype.forEach.call(app.querySelectorAll("[data-home]"), function (a) {
      a.onclick = function (e) { e.preventDefault(); if (location.hash !== "#train") location.hash = "train"; else home(); };
    });
  }

  function areasTable(areas) {
    if (!areas) return "";
    var h = '<table class="tr-areas"><tbody>';
    Object.keys(areas).forEach(function (k) {
      var a = areas[k], pct = Math.round(100 * a.r / a.n), lvl = pct < 50 ? 0 : pct < 85 ? 1 : 2;
      h += '<tr><td>' + esc(AREA[k].name) + '</td><td><b>' + pct + '%</b></td><td>Start at <a href="#' + esc(lineOf(AREA[k].start[lvl])) + '">' +
        esc(stationName(AREA[k].start[lvl])) + '</a></td></tr>';
    });
    return h + '</tbody></table>';
  }
  function stationName(id) {
    var n = ctx.station ? ctx.station(id) : null;
    return n ? n.no + " " + n.title : id;
  }
  function lineOf(id) {
    return { s: "sons", g: "gramatica", f: "familia", o: "ouvir", c: "cuidado" }[id.charAt(0)] || "";
  }

  function question() {
    if (!S || S.i >= S.queue.length) return finish();
    if (S.queue[S.i].typed) return typedQuestion();
    var c = S.queue[S.i], opts = options(c), st = ctx.state;
    var d = deckOf(c.deck);
    var label = S.kind === "placement" ? "Placement test" : S.kind === "today" ? "Today" : S.kind === "weak" ? "Weak cards" : d.title;
    var h = '<div class="tr-top"><a class="back" href="#train" data-home style="margin:0">← Trainer</a><span>' + esc(label) + ' · ' + (S.i + 1) + ' / ' + S.queue.length + '</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(100 * S.i / S.queue.length) + '%"></i></div>' +
      '<div class="small">' + esc(d.title) + (rec(st, c.id) ? "" : " · new") + '</div>' +
      '<div class="tr-q">' + md(c.q) + '</div><div class="tr-opts">';
    opts.forEach(function (o, i) { h += '<button class="tr-opt" data-o="' + i + '"><kbd>' + (i + 1) + '</kbd><span>' + esc(o) + '</span></button>'; });
    h += '</div><div id="tr-fb"></div>';
    app.innerHTML = h; wireHome();
    var t0 = Date.now(), answered = false;
    var btns = app.querySelectorAll(".tr-opt");
    function pick(i) {
      if (answered) return; answered = true;
      var ok = opts[i] === c.a;
      Array.prototype.forEach.call(btns, function (b, j) {
        b.disabled = true;
        if (opts[j] === c.a) b.classList.add("ok"); else if (j === i) b.classList.add("no");
      });
      record(c, ok, opts[i], Date.now() - t0);
      var fb = document.getElementById("tr-fb");
      fb.innerHTML = '<div class="tr-fb ' + (ok ? "ok" : "no") + '"><strong>' + (ok ? "Certo!" : "Quase. The answer is " + esc(c.a)) + '</strong>' +
        esc(c.note) + '</div><div class="tr-row" style="margin-top:12px"><button class="tr-btn" id="tr-next">Next</button></div>';
      document.getElementById("tr-next").onclick = next;
      if (st.speak) speak(sayText(c));
      document.getElementById("tr-next").focus();
    }
    function next() { S.i++; question(); }
    Array.prototype.forEach.call(btns, function (b) { b.onclick = function () { pick(+b.getAttribute("data-o")); }; });
    document.onkeydown = function (e) {
      if (!S || !app.querySelector(".tr-opts")) { document.onkeydown = null; return; }
      if (/^[1-4]$/.test(e.key) && !answered) { var k = +e.key - 1; if (k < opts.length) pick(k); }
      else if ((e.key === "Enter" || e.key === " ") && answered) { e.preventDefault(); next(); }
    };
  }

  function header(c) {
    var st = ctx.state, d = deckOf(c.deck);
    var label = S.kind === "placement" ? "Placement test" : S.kind === "today" ? "Today" : S.kind === "weak" ? "Weak cards" : d.title;
    return '<div class="tr-top"><a class="back" href="#train" data-home style="margin:0">← Trainer</a><span>' + esc(label) + ' · ' + (S.i + 1) + ' / ' + S.queue.length + '</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(100 * S.i / S.queue.length) + '%"></i></div>' +
      '<div class="small">' + esc(d.title) + (rec(st, c.id) ? "" : " · new") + '</div>';
  }

  // Typed card: write the Portuguese. Grading waits for Next, so "I was right" can overrule the checker.
  function typedQuestion() {
    var c = S.queue[S.i], st = ctx.state;
    app.innerHTML = header(c) + '<div class="small" style="margin-top:6px">Write it in Portuguese</div><div class="tr-q">' + md(c.q) + '</div>' +
      '<input id="tr-in" class="tr-in" autocomplete="off" autocapitalize="off" spellcheck="false" lang="pt-BR" placeholder="Em português…">' +
      '<div class="tr-row" style="margin-top:12px"><button class="tr-btn" id="tr-check">Check</button><button class="tr-btn ghost" id="tr-skip">Não sei</button></div>' +
      '<div id="tr-fb"></div>';
    wireHome();
    var inp = document.getElementById("tr-in"), t0 = Date.now(), res = null, typed = "";
    inp.focus();
    function show(r) {
      res = r; inp.disabled = true;
      inp.classList.add(r.ok ? "ok" : "no");
      document.getElementById("tr-check").parentNode.style.display = "none";
      var head = !r.ok ? (typed ? "Not quite." : "Here it is.") : r.exact ? "Certo!" : "Certo, but watch the accents.";
      var shown = r.ok && !r.exact ? r.match : c.a;
      var others = c.accept.filter(function (x) { return x !== shown; }).slice(0, 3);
      document.getElementById("tr-fb").innerHTML = '<div class="tr-fb ' + (r.ok ? "ok" : "no") + '"><strong>' + esc(head) + '</strong>' +
        '<div style="font-size:17px;margin:2px 0 4px"><b>' + esc(shown) + '</b></div>' +
        (others.length ? '<div class="small">Also right: ' + esc(others.join(" · ")) + '</div>' : '') +
        (c.note ? '<div style="margin-top:4px">' + esc(c.note) + '</div>' : '') + '</div>' +
        '<div class="tr-row" style="margin-top:12px"><button class="tr-btn" id="tr-next">Next</button>' +
        (!r.ok && typed ? '<button class="tr-btn ghost" id="tr-mine">I was right</button>' : '') + '</div>';
      if (st.speak) speak(c.a);
      document.getElementById("tr-next").onclick = function () { go(res.ok); };
      var mine = document.getElementById("tr-mine");
      if (mine) mine.onclick = function () { go(true); };
      document.getElementById("tr-next").focus();
    }
    function go(ok) { record(c, ok, typed, Date.now() - t0); S.i++; question(); }
    document.getElementById("tr-check").onclick = function () { typed = inp.value; show(check(c, typed)); };
    document.getElementById("tr-skip").onclick = function () { typed = ""; show({ ok: false }); };
    inp.onkeydown = function (e) { if (e.key === "Enter" && !res) { e.preventDefault(); typed = inp.value; show(check(c, typed)); } };
    document.onkeydown = function (e) {
      if (!S || !document.getElementById("tr-in")) { document.onkeydown = null; return; }
      if (e.key === "Enter" && res && e.target !== inp) { e.preventDefault(); go(res.ok); }
    };
  }

  function record(c, ok, picked, ms) {
    var st = ctx.state;
    S.done++; if (ok) S.right++;
    S.answers.push({ id: c.id, deck: c.deck, ok: ok, picked: picked, ms: ms });
    if (S.kind === "placement") { ctx.save(); return; }  // the test doesn't move review dates
    var first = !S.seen[c.id]; S.seen[c.id] = 1;
    var fresh = answer(st, c, ok, first);
    if (fresh && first) countNew(st);
    if (!ok) {
      if (S.missed.indexOf(c) < 0) S.missed.push(c);
      if (!S.retried[c.id]) { S.retried[c.id] = 1; S.queue.splice(Math.min(S.queue.length, S.i + 4), 0, c); }
    }
    ctx.save();
  }

  function finish() {
    if (!S) return home();
    document.onkeydown = null;
    var st = ctx.state, h = '<a class="back" href="#train" data-home>← Trainer</a>';
    if (S.kind === "placement") {
      var areas = {};
      S.answers.forEach(function (a) { var x = areas[a.deck] = areas[a.deck] || { n: 0, r: 0 }; x.n++; if (a.ok) x.r++; });
      st.place = { date: today(), score: S.right, total: S.done, areas: areas };
      ctx.save();
      var pct = Math.round(100 * S.right / Math.max(1, S.done));
      h += '<div class="card"><h2>Placement result</h2><div class="tr-big">' + S.right + ' / ' + S.done + '</div><p>' + pct + '%. ' +
        (pct < 40 ? "You're near the start: follow the Sounds and Grammar lines from station 1, and do the false friends deck early." :
         pct < 75 ? "A real head start. Skim the early stations, mark what you already know, and start properly where your areas below say." :
         "Strong. Mark the early stations as passed and focus on the Família and Ouvir lines.") + '</p>' + areasTable(areas) + '</div>';
    } else {
      h += '<div class="card"><h2>Round done · Pronto!</h2><div class="tr-big">' + S.right + ' / ' + S.done + '</div><p class="small" style="margin:0">' +
        'Missed cards come back today; right answers move further out (1, 3, 7, 16, 35, 75, 150 days).</p></div>';
    }
    if (S.missed.length) {
      h += '<div class="card"><h2>What you missed</h2><ul class="tr-list">';
      S.missed.forEach(function (c) { h += '<li>' + md(c.q) + '<br><span>→ ' + esc(c.a) + '</span></li>'; });
      h += '</ul><div class="tr-row" style="margin-top:12px"><button class="tr-btn" id="tr-drill">Drill these</button></div></div>';
    }
    h += '<div class="tr-row"><a class="tr-btn ghost" href="#train" data-home>Back to the trainer</a><a class="tr-btn ghost" href="#">Home</a></div>';
    var missed = S.missed.slice();
    app.innerHTML = h; wireHome();
    var dr = document.getElementById("tr-drill");
    if (dr) dr.onclick = function () { startSession("weak", shuffle(missed)); question(); };
  }

  window.PtTrainer = { render: render, summary: summary, _cards: function () { build(); return cards; }, _plan: plan };
})();
