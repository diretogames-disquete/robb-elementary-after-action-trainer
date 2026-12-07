/* Robb Elementary After-Action Trainer — app engine (vanilla JS, no dependencies).
   Data: window.CIR (from the DOJ report, built by build.py) and window.EXTERNAL (outside sources). */
(function () {
  "use strict";
  const CIR = window.CIR || {};
  const EXT = window.EXTERNAL || {};
  const view = document.getElementById("view");
  const nav = document.getElementById("nav");

  /* ---------- roles ---------- */
  const ROLES = [
    { id: "patrol", name: "Patrol officer", sub: "First on scene, any agency" },
    { id: "tactical", name: "SWAT / tactical", sub: "Special teams, breachers, snipers" },
    { id: "ems", name: "EMS / fire", sub: "Medics, rescue, transport, hospital" },
    { id: "dispatch", name: "Dispatch / 911", sub: "Call-takers, radio, comms centers" },
    { id: "school", name: "School staff", sub: "Teachers, admin, school police, SROs" },
    { id: "command", name: "Supervisor / commander", sub: "Sergeants to chiefs, incident command" },
    { id: "pio", name: "PIO / officials", sub: "Public information, elected and appointed" },
    { id: "military", name: "Federal / military", sub: "Federal agents, Border Patrol, service members" },
    { id: "citizen", name: "Parent / citizen", sub: "Families, volunteers, community" }
  ];
  const roleName = id => (ROLES.find(r => r.id === id) || {}).name || id;

  /* ---------- modules ---------- */
  const MODS = [
    { id: "m1", key: "timeline", n: 1, title: "The 77 Minutes", sub: "Incident timeline reconstruction", ch: "Chapter 1" },
    { id: "m2", key: "ch2", n: 2, title: "Active Shooter, Not Barricaded", sub: "Tactics and equipment", ch: "Chapter 2" },
    { id: "m3", key: "ch3", n: 3, title: "Who Is in Command?", sub: "Leadership, incident command, coordination, medical response", ch: "Chapter 3" },
    { id: "m4", key: "ch4", n: 4, title: "After the Last Shot", sub: "Post-incident response and investigation", ch: "Chapter 4" },
    { id: "m5", key: "ch5", n: 5, title: "Communicating in Crisis", sub: "Public communications during and after", ch: "Chapter 5" },
    { id: "m6", key: "ch6", n: 6, title: "Reunification, Notification, Recovery", sub: "Trauma and support services", ch: "Chapter 6" },
    { id: "m7", key: "ch7", n: 7, title: "Doors, Locks, and Alerts", sub: "School safety and security", ch: "Chapter 7" },
    { id: "m8", key: "ch8", n: 8, title: "Before It Happens", sub: "Pre-incident planning and preparation", ch: "Chapter 8" }
  ].filter(m => CIR[m.key]);
  const modByKey = k => MODS.find(m => m.key === k);

  /* ---------- state ---------- */
  const SKEY = "robbcir.v1";
  let S = { ack: false, roles: [], items: {}, mods: {}, recs: {}, notes: {}, commits: [], pre: null, exams: [], dps: {} };
  try { const raw = localStorage.getItem(SKEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) { /* storage unavailable */ }
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  const modState = id => (S.mods[id] = S.mods[id] || { brief: false, decide: 0, check: 0, apply: false, reflect: false });

  /* ---------- helpers ---------- */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // first page label in a citation such as "86", "xiv", "86-87", "pp. 10-12"
  const citeLabel = p => { const m = String(p).toLowerCase().match(/\b[ivxlc]+\b|\d+/); return m ? m[0] : ""; };
  function cite(p) {
    if (p == null || p === "" || p === 0) return "";
    const label = "CIR p. " + esc(p);
    const l = citeLabel(p);
    if (l) return `<a class="cite" href="#book-${l}" title="Open the report at page ${esc(l)}">${label}</a>`;
    return `<span class="cite" title="Page in the DOJ Critical Incident Review">${label}</span>`;
  }
  const ext = (src, url) => `<span class="ext">Outside source</span> <a href="${esc(url)}" target="_blank" rel="noopener">${esc(src)}</a>`;
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
  const roleMatch = roles => !S.roles.length || !roles || !roles.length || roles.some(r => S.roles.includes(r));
  const today = () => Math.floor(Date.now() / 86400000);

  /* ---------- question bank ---------- */
  const BANK = [];
  MODS.forEach(m => (CIR[m.key].quiz || []).forEach((q, i) => {
    if (!q || !q.choices || q.choices.length < 2) return;
    BANK.push(Object.assign({ id: m.key + "-q" + i, mod: m.id }, q));
  }));
  const itemState = id => (S.items[id] = S.items[id] || { box: 0, due: 0, seen: 0, right: 0 });
  const INTERVALS = [0, 1, 3, 7, 16, 35];
  function record(q, correct, conf) {
    const st = itemState(q.id);
    st.seen++; if (correct) st.right++;
    st.box = correct ? Math.min(5, (st.box || 0) + 1) : 1;
    st.due = today() + (correct ? INTERVALS[st.box] : 0);
    st.last = { correct, conf, at: Date.now() };
    save();
  }
  function dueItems() { const t = today(); return BANK.filter(q => S.items[q.id] && S.items[q.id].seen && S.items[q.id].due <= t); }
  function weightedSample(pool, n) {
    const w = pool.map(q => ({ q, k: Math.random() ** (1 / (roleMatch(q.roles) && S.roles.length ? 3 : 1)) }));
    return w.sort((a, b) => b.k - a.k).slice(0, n).map(x => x.q);
  }
  function interleave(n) {
    // round-robin across modules so practice is mixed, weighted toward the learner's roles
    const per = MODS.map(m => shuffle(weightedSample(BANK.filter(q => q.mod === m.id), 12)));
    const out = []; let i = 0;
    while (out.length < n && per.some(a => a.length)) { const a = per[i % per.length]; if (a.length) out.push(a.shift()); i++; }
    return out;
  }

  /* ---------- quiz runner ---------- */
  // opts: {items, title, onDone(results), conf:true, reveal:true}
  function runQuiz(host, opts) {
    const items = opts.items; let i = 0; const results = [];
    const CONF = [["guess", "Guessing"], ["unsure", "Unsure"], ["sure", "Sure"]];
    function render() {
      if (i >= items.length) { opts.onDone && opts.onDone(results); return; }
      const q = items[i]; const m = MODS.find(x => x.id === q.mod);
      let picked = null, conf = null;
      const order = shuffle(q.choices.map((c, k) => k));
      host.innerHTML = `<div class="q panel">
        <div class="progress-line"><span>${esc(opts.title || "Check")} · ${i + 1} of ${items.length}</span><span>${m ? "Module " + m.n : ""} ${q.bloom ? "· " + esc(q.bloom) : ""}</span></div>
        <div class="meter"><i style="width:${(i / items.length) * 100}%"></i></div>
        <p class="stem">${esc(q.q)}</p>
        <div class="stack" style="gap:8px">${order.map((k, j) => `<button class="opt" data-k="${k}"><span class="k">${"ABCD"[j]}</span><span>${esc(q.choices[k])}</span></button>`).join("")}</div>
        ${opts.conf === false ? "" : `<div class="conf"><span class="muted" style="font-size:.88rem">How sure are you?</span>${CONF.map(c => `<button data-c="${c[0]}">${c[1]}</button>`).join("")}</div>`}
        <div class="row"><button class="btn primary" id="qsubmit" disabled>Check answer</button></div>
        <div id="qfb"></div></div>`;
      const sub = host.querySelector("#qsubmit");
      const ready = () => { sub.disabled = picked == null || (opts.conf !== false && !conf); };
      host.querySelectorAll(".opt").forEach(b => b.onclick = () => { host.querySelectorAll(".opt").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); picked = +b.dataset.k; ready(); });
      host.querySelectorAll(".conf button").forEach(b => b.onclick = () => { host.querySelectorAll(".conf button").forEach(x => x.classList.remove("on")); b.classList.add("on"); conf = b.dataset.c; ready(); });
      sub.onclick = () => {
        const correct = picked === q.answer;
        results.push({ id: q.id, mod: q.mod, correct, conf });
        if (opts.record !== false) record(q, correct, conf);
        host.querySelectorAll(".opt").forEach(b => { b.disabled = true; const k = +b.dataset.k; if (k === q.answer) b.classList.add("right"); else if (k === picked) b.classList.add("wrong"); });
        host.querySelectorAll(".conf button").forEach(b => b.disabled = true);
        sub.remove();
        if (opts.reveal === false) { i++; render(); return; }
        let note = "";
        if (!correct && conf === "sure") note = `<p style="margin-top:6px"><b>High-confidence miss.</b> These are the errors most worth correcting. Once fixed, they tend to stick. This item will come back in your review deck.</p>`;
        else if (correct && conf === "guess") note = `<p style="margin-top:6px">Right, but you were guessing. It goes back into review so you can make it solid.</p>`;
        host.querySelector("#qfb").innerHTML = `<div class="fb ${correct ? "good" : "bad"}"><b>${correct ? "Correct." : "Not quite."}</b> ${esc(q.explain || "")} ${cite(q.page)}${note}</div>
          <div class="row" style="margin-top:12px"><button class="btn primary" id="qnext">${i + 1 < items.length ? "Next question" : "See results"}</button></div>`;
        host.querySelector("#qnext").onclick = () => { i++; render(); };
        host.querySelector("#qnext").focus();
      };
    }
    render();
  }

  /* ---------- decision point runner ---------- */
  function renderDP(host, dp, onDone) {
    const opts = shuffle((dp.options || []).map((o, k) => Object.assign({ k }, o)));
    host.innerHTML = `<div class="panel stack">
      <div class="row"><span class="dp-time">${dp.t ? esc(dp.t) : "Decision point"}</span>${dp.role_view ? `<span class="tag">You are: ${esc(dp.role_view)}</span>` : ""}${cite(dp.page)}</div>
      <div class="dp-sit">${esc(dp.situation)}</div>
      <p class="stem" style="font-weight:600;font-size:1.08rem">${esc(dp.question || "What should you do?")}</p>
      <div class="stack" style="gap:8px">${opts.map((o, j) => `<button class="opt" data-j="${j}"><span class="k">${"ABCD"[j]}</span><span>${esc(o.text)}</span></button>`).join("")}</div>
      <div>
        <label class="lbl" for="why-${esc(dp.id)}">Before you commit: why? <span class="muted" style="font-weight:400">(optional, one line)</span></label>
        <input type="text" id="why-${esc(dp.id)}" placeholder="My reasoning is…">
      </div>
      <div id="dpout"></div></div>`;
    host.querySelectorAll(".opt").forEach(b => b.onclick = () => {
      const o = opts[+b.dataset.j];
      host.querySelectorAll(".opt").forEach(x => { x.disabled = true; const oo = opts[+x.dataset.j]; if (oo.best) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
      const why = host.querySelector("input").value.trim();
      S.dps[dp.id] = { best: !!o.best, why, at: Date.now() }; save();
      const others = opts.filter(x => x !== o && x.feedback).map(x => `<li><b>${x.best ? "Best option" : "Option"}:</b> ${esc(x.text)}. <span class="muted">${esc(x.feedback)}</span></li>`).join("");
      host.querySelector("#dpout").innerHTML = `<div class="stack">
        <div class="fb ${o.best ? "good" : "bad"}"><b>${o.best ? "This matches generally accepted practice." : "This is not the best choice."}</b> ${esc(o.feedback || "")}</div>
        ${why ? `<p class="muted" style="font-size:.9rem">Your reasoning: “${esc(why)}”. Compare it with the report's reasoning below.</p>` : ""}
        <div class="reveal">
          ${dp.what_happened ? `<div class="panel flat"><p class="eyebrow">What actually happened</p><p>${esc(dp.what_happened)}</p></div>` : ""}
          ${dp.report_assessment ? `<div class="panel flat"><p class="eyebrow">What the CIR concluded</p><p>${esc(dp.report_assessment)}</p></div>` : ""}
        </div>
        ${others ? `<details class="fold"><summary>Why the other options fall short</summary><div class="in"><ul class="facts">${others}</ul></div></details>` : ""}
        ${onDone ? `<div class="row"><button class="btn primary" id="dpnext">Continue</button></div>` : ""}
      </div>`;
      if (onDone) host.querySelector("#dpnext").onclick = onDone;
    });
  }

  /* ---------- time helpers for the timeline ---------- */
  function tsec(t) {
    if (!t) return null;
    const m = String(t).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*([ap])?/i);
    if (!m) return null;
    let h = +m[1]; const mi = +m[2], s = +(m[3] || 0); const ap = (m[4] || "").toLowerCase();
    if (ap === "p" && h < 12) h += 12; else if (!ap && h < 7) h += 12;
    return h * 3600 + mi * 60 + s;
  }
  function fmtWall(sec) { let h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60); const ap = h >= 12 ? "p.m." : "a.m."; h = h % 12 || 12; return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; }
  const ampm = sec => (Math.floor(sec / 3600) >= 12 ? "p.m." : "a.m.");
  const ENTRY = tsec("11:33:00"); // the subject entered the West Building (CIR p. xiv)

  /* ---------- navigation ---------- */
  function renderNav(route) {
    const due = dueItems().length;
    const links = [["home", "Overview"], ["learn", "Modules"], ["review", "Practice" + (due ? `<span class="due-dot">${due}</span>` : "")], ["exam", "Final check"], ["plan", "Action plan"], ["book", "Report"], ["beyond", "Beyond the report"], ["sources", "Sources"]];
    const base = route.replace(/-.*/, "");
    nav.innerHTML = links.map(([h, l]) => `<a href="#${h}" class="${base === h || (h === "learn" && /^m\d/.test(route)) ? "on" : ""}">${l}</a>`).join("");
  }

  /* ---------- views ---------- */
  function vGate() {
    view.innerHTML = `<div class="gate panel stack" style="gap:18px">
      <p class="eyebrow">Content advisory</p>
      <h1>Before you begin</h1>
      <p>This training is built on the U.S. Department of Justice <i>Critical Incident Review</i> of the law enforcement response to the mass shooting at Robb Elementary School in Uvalde, Texas, on May 24, 2022. Nineteen students and two teachers were killed.</p>
      <p>The material describes the events of that day, including the age of the victims, and some readers may find it distressing. Following the report's own practice, the attacker is never named. Only elected officials and agency chiefs are named. Everyone else appears by role. ${cite("iii")}</p>
      <div class="fb warn">Free, confidential support is available 24/7. Call or text <b class="mono">988</b> (Suicide &amp; Crisis Lifeline, 988lifeline.org).</div>
      <p>The purpose is the one the report states: to identify lessons learned and generally accepted practices so that, in the future, responders act quickly, save lives, and prevent injuries. ${cite("xvi")}</p>
      <div class="row"><button class="btn primary" id="ack">I understand. Continue.</button><a class="btn ghost" href="#memorial" id="mem">Read the names first</a></div>
    </div>`;
    view.querySelector("#ack").onclick = () => {
      S.ack = true; save();
      const target = S.roles.length ? "#home" : "#start";
      if (location.hash === target) route(); else location.hash = target; // hashchange renders it
    };
    view.querySelector("#mem").onclick = () => { S.ack = true; save(); };
  }

  /* ---------- home: interactive "heard and known" timeline ---------- */
  // Scrub through 11:21 a.m.-1:15 p.m. by pointer, touch or keyboard; each minute shows what the report
  // records (with page cites) and can hand off to the replay player in Module 1 at that moment.
  let REPLAY_AT = null;                        // {s, play}: picked up by player()
  const TLX_A = tsec("11:21"), TLX_B = tsec("13:15");
  const hm = s => { let h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `${h % 12 || 12}:${String(m).padStart(2, "0")}`; };
  const wallMin = s => `${hm(s)} ${ampm(s)}`;
  // first sentence, not fooled by rank and title abbreviations ("UPD Lt. 1", "Sgt.", "a.m.")
  const ABBR = /(?:^|\s)(?:Lt|Sgt|Ofc|Det|Dep|Capt|Cpl|Lieut|Chief|Sr|Jr|St|No|Mr|Ms|Mrs|Dr|Gov|Rep|Sen|U\.S|a\.m|p\.m|approx|vs|e\.g|i\.e)\.$/i;
  const firstSentence = t => {
    t = String(t); let cut = t.length;
    const rx = /[.!?](?=\s|$)/g; let m;
    while ((m = rx.exec(t))) { if (!ABBR.test(t.slice(0, m.index + 1))) { cut = m.index + 1; break; } }
    const s = t.slice(0, cut).trim();
    return s.length > 130 ? s.slice(0, s.lastIndexOf(" ", 127)) + "…" : s;
  };
  function tlxData() {
    const T = CIR.timeline;
    const ev = (T.events || []).map(e => Object.assign({ s: tsec(e.t) }, e)).filter(e => e.s != null && e.s >= TLX_A && e.s <= TLX_B).sort((a, b) => a.s - b.s);
    const dps = (T.decision_points || []).map(d => Object.assign({ s: tsec(d.t) }, d)).filter(d => d.s != null && d.s >= TLX_A && d.s <= TLX_B).sort((a, b) => a.s - b.s);
    // key moments, taken from the timeline's own gunfire events
    const ms = ["11:33", "11:36", "12:21", "12:50"].map(t => ev.find(e => e.t === t && e.type === "gunfire")).filter(Boolean);
    return { T, ev, dps, ms };
  }
  function timeStrip() {
    if (!CIR.timeline) return "";
    const { T, ev, dps } = tlxData(), A = TLX_A, B = TLX_B;
    const X = s => ((s - A) / (B - A) * 100).toFixed(2);
    const gun = ev.filter(e => e.type === "gunfire"), stim = ev.filter(e => e.stimulus);
    const nMin = Math.ceil((B - A) / 60), per = new Array(nMin + 1).fill(0);
    ev.forEach(e => per[Math.floor((e.s - A) / 60)]++);
    const maxC = Math.max(1, ...per);
    const ph = (T.phases || []).filter(p => tsec(p.start) < B);
    const e0 = tsec("11:33"), e1 = tsec("12:49:58");
    const axis = []; for (let s = tsec("11:30"); s <= B; s += 900) axis.push(s);
    const tick = (e, cls) => `<i class="${cls}" style="left:${X(e.s)}%"></i>`;
    return `<div class="tlx" id="tlx">
      <div class="tlx-chips" role="group" aria-label="Show on the timeline">
        <button type="button" class="tlx-chip" data-k="gun" aria-pressed="true"><i class="sw gun"></i>Gunfire <b>${gun.length}</b></button>
        <button type="button" class="tlx-chip" data-k="trig" aria-pressed="true" title="Information signalling an active threat or victims needing aid"><i class="sw trig"></i>Trigger points <b>${stim.length}</b></button>
        <button type="button" class="tlx-chip" data-k="all" aria-pressed="true"><i class="sw all"></i>All events per minute <b>${ev.length}</b></button>
      </div>
      <div class="tlx-track" tabindex="0" role="slider" aria-label="Timeline from 11:21 a.m. to 1:15 p.m. Use the arrow keys to move a minute, Shift plus arrow to jump between events, Enter to replay from there." aria-valuemin="${A}" aria-valuemax="${B}" aria-valuenow="${A}" aria-valuetext="11:21 a.m.">
        <div class="tlx-phases">${ph.map(p => { const s = Math.max(A, tsec(p.start)), e = Math.min(B, tsec(p.end) || B); return `<div class="tlx-ph" style="left:${X(s)}%;width:${(X(e) - X(s)).toString()}%" title="Phase ${esc(p.id)} · ${esc(p.start)}–${esc(p.end)} · ${esc((p.label || "").replace(/^Phase [IVX]+:\s*/, ""))}"><span>${esc(p.id)}</span></div>`; }).join("")}</div>
        <div class="tlx-pins" aria-hidden="true">${dps.map(d => `<span class="tlx-pin" style="left:${X(d.s)}%" title="Decision point · ${esc(d.t)}"></span>`).join("")}</div>
        <div class="tlx-lane l-gun" aria-hidden="true">${gun.map(e => tick(e, "")).join("")}</div>
        <div class="tlx-lane l-trig" aria-hidden="true">${stim.map(e => tick(e, "")).join("")}</div>
        <div class="tlx-lane l-all" aria-hidden="true">${per.map((c, i) => c ? `<i style="left:${X(A + i * 60)}%;height:${Math.max(12, Math.round(c / maxC * 100))}%"></i>` : "").join("")}</div>
        <div class="tlx-span" style="left:${X(e0)}%;width:${(X(e1) - X(e0)).toString()}%" title="77 minutes: the subject entered at 11:33 and was stopped at 12:49:58"><span>77 min</span></div>
        <div class="tlx-cursor" hidden><span class="tlx-bub"></span></div>
      </div>
      <div class="tlx-axis" aria-hidden="true">${axis.map(s => `<span style="left:${X(s)}%"${X(s) > 95 ? ` class="last"` : ""}>${hm(s)}</span>`).join("")}</div>
      <div class="tlx-read" aria-live="polite"></div>
    </div>`;
  }
  function mountTLX(root) {
    if (!root) return;
    const { T, ev, dps, ms } = tlxData(), A = TLX_A, B = TLX_B;
    const track = root.querySelector(".tlx-track"), curEl = root.querySelector(".tlx-cursor"), bub = root.querySelector(".tlx-bub"), read = root.querySelector(".tlx-read");
    const show = { gun: true, trig: true, all: true };
    let sel = null, pinned = false, dragging = false;
    const minuteOf = s => A + Math.floor((s - A) / 60) * 60;
    const visible = e => show.all || (show.gun && e.type === "gunfire") || (show.trig && e.stimulus);
    const inMin = m => ev.filter(e => e.s >= m && e.s < m + 60 && visible(e));
    const phaseOf = s => (T.phases || []).find(p => s >= tsec(p.start) && s <= (tsec(p.end) || B));
    const kind = e => e.type === "gunfire" ? ["gun", "Gunfire"] : e.stimulus ? ["trig", "Trigger point · " + e.type] : ["", e.type];
    const intro = () => {
      sel = null; pinned = false; curEl.hidden = true;
      read.innerHTML = `<p class="tlx-hint">Point at the strip, tap it, or focus it and use <kbd>←</kbd> <kbd>→</kbd> to see what was reported in any minute. Key moments:</p>
        <ol class="tlx-ms">${ms.map(e => `<li><button type="button" data-go="${minuteOf(e.s)}"><span class="mono">${hm(e.s)}</span><span>${esc(firstSentence(e.text))}</span></button></li>`).join("")}</ol>`;
    };
    function render(m) {
      const list = inMin(m), p = phaseOf(m), d = m - ENTRY;
      const rel = d >= 0 ? `${Math.floor(d / 60)} min after the subject entered` : `${Math.ceil(-d / 60)} min before the subject entered`;
      const dp = dps.find(x => minuteOf(x.s) === m);
      let near = "";
      if (!list.length) {
        const nx = ev.find(e => e.s >= m + 60 && visible(e)), pv = ev.filter(e => e.s < m && visible(e)).pop();
        near = `<p class="muted">Nothing recorded in this minute.${pv ? ` <button type="button" class="tlx-lnk" data-go="${minuteOf(pv.s)}">← ${hm(pv.s)}</button>` : ""}${nx ? ` <button type="button" class="tlx-lnk" data-go="${minuteOf(nx.s)}">${hm(nx.s)} →</button>` : ""}</p>`;
      }
      read.innerHTML = `<div class="tlx-rh"><b class="mono">${wallMin(m)}</b>${p ? `<span class="tag">Phase ${esc(p.id)}</span>` : ""}<span class="muted">${rel}</span></div>
        ${dp ? `<div class="tlx-dp"><b>Decision point.</b> ${esc(dp.question || "")} <button type="button" class="tlx-lnk" data-replay="${dp.s - 20}">Decide it in the replay →</button></div>` : ""}
        ${list.length ? `<ul class="tlx-evs">${list.slice(0, 4).map(e => { const [c, l] = kind(e); return `<li class="${c}"><span class="tlx-k">${esc(l)}${e.loc ? ` · ${esc(e.loc)}` : ""}</span><span>${esc(e.text.length > 170 ? e.text.slice(0, 167) + "…" : e.text)} ${cite(e.page)}</span></li>`; }).join("")}</ul>${list.length > 4 ? `<p class="muted" style="font-size:.8rem">+${list.length - 4} more in this minute, all in the replay.</p>` : ""}` : near}
        <div class="row" style="gap:8px"><button type="button" class="btn sm primary" data-replay="${m}">Replay from ${hm(m)} →</button>${pinned ? `<button type="button" class="btn sm ghost" data-clear>Back to key moments</button>` : ""}</div>`;
    }
    function place(m, pin) {
      m = Math.max(A, Math.min(minuteOf(B), minuteOf(m)));
      if (pin !== undefined) pinned = pin;
      if (m === sel && pin === undefined) return;
      sel = m;
      const pct = (m + 30 - A) / (B - A) * 100;
      curEl.hidden = false; curEl.style.left = pct + "%"; bub.textContent = hm(m);
      curEl.classList.toggle("edge-l", pct < 7); curEl.classList.toggle("edge-r", pct > 93);
      const n = inMin(m).length;
      track.setAttribute("aria-valuenow", m);
      track.setAttribute("aria-valuetext", `${wallMin(m)}: ${n ? n + (n > 1 ? " events" : " event") : "no events"}`);
      render(m);
    }
    const fromX = x => { const r = track.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (x - r.left) / r.width)); return A + f * (B - A); };
    track.addEventListener("pointermove", e => { if (dragging || (!pinned && e.pointerType === "mouse")) place(fromX(e.clientX)); });
    track.addEventListener("pointerdown", e => { dragging = true; place(fromX(e.clientX), true); try { track.setPointerCapture(e.pointerId); } catch (x) { } });
    const endDrag = () => { dragging = false; };
    track.addEventListener("pointerup", endDrag); track.addEventListener("pointercancel", endDrag);
    track.addEventListener("pointerleave", () => { if (!pinned && !dragging) intro(); });
    track.addEventListener("keydown", e => {
      const m = sel == null ? A : sel; let to = null;
      const evMins = [...new Set(ev.filter(visible).map(x => minuteOf(x.s)))];
      if (e.key === "ArrowRight" || e.key === "ArrowUp") to = e.shiftKey ? (evMins.find(x => x > m) ?? m) : m + 60;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") to = e.shiftKey ? (evMins.filter(x => x < m).pop() ?? m) : m - 60;
      else if (e.key === "PageUp") to = m + 600; else if (e.key === "PageDown") to = m - 600;
      else if (e.key === "Home") to = A; else if (e.key === "End") to = B;
      else if (e.key === "Enter" && sel != null) { e.preventDefault(); go(sel, true); return; }
      else if (e.key === "Escape") { intro(); return; }
      if (to != null) { e.preventDefault(); place(to, true); }
    });
    function go(s, play) { REPLAY_AT = { s, play }; location.hash = "#m1"; }
    root.addEventListener("click", e => {
      const r = e.target.closest("[data-replay]"); if (r) { e.preventDefault(); go(+r.dataset.replay, true); return; }
      const g = e.target.closest("[data-go]"); if (g) { place(+g.dataset.go, true); track.focus({ preventScroll: true }); return; }
      if (e.target.closest("[data-clear]")) { intro(); return; }
      const c = e.target.closest(".tlx-chip");
      if (c) {
        const k = c.dataset.k; show[k] = !show[k]; c.setAttribute("aria-pressed", show[k]);
        root.classList.toggle("hide-" + k, !show[k]);
        if (sel != null) render(sel);
      }
    });
    intro();
  }
  function homeStats() {
    const pips = MODS.map(m => { const s = modState(m.id); const c = s.check >= 80 ? "done" : (s.brief || s.decide > 0 || s.check > 0 || s.apply) ? "part" : ""; return `<i class="${c}" title="Module ${m.n}: ${esc(m.title)}${c === "done" ? " · mastered" : c ? " · in progress" : ""}"></i>`; }).join("");
    const mastered = MODS.filter(m => modState(m.id).check >= 80).length;
    const due = dueItems().length, seen = BANK.filter(q => S.items[q.id] && S.items[q.id].seen).length;
    const recs = allRecs(), rated = recs.filter(x => S.recs[x.id]).length, gaps = recs.filter(x => S.recs[x.id] === "gap").length;
    return `<div class="kpis">
      <a class="kpi" href="#learn"><span class="k-n">${mastered}<small>/${MODS.length}</small></span><span class="k-l">modules mastered (80%+)</span><span class="pips" aria-hidden="true">${pips}</span></a>
      <a class="kpi" href="#review"><span class="k-n">${due}</span><span class="k-l">review items due today</span><span class="k-sub">${seen ? `${seen} of ${BANK.length} questions seen` : "Answer a module check to begin"}</span></a>
      <a class="kpi" href="#plan"><span class="k-n">${gaps}</span><span class="k-l">gaps you flagged</span><span class="k-bar" aria-hidden="true"><i style="width:${recs.length ? (rated / recs.length * 100).toFixed(1) : 0}%"></i></span><span class="k-sub">${rated} of ${recs.length} rated</span></a>
    </div>`;
  }

  function vHome() {
    const total = MODS.length; const mastered = MODS.filter(m => modState(m.id).check >= 80).length;
    const due = dueItems().length;
    view.innerHTML = `<div class="stack" style="gap:34px">
      <section class="hero">
        <div class="stack" style="gap:16px">
          <p class="eyebrow">May 24, 2022 · Robb Elementary School, Uvalde, Texas</p>
          <div class="clock">77<small>minutes</small></div>
          <p style="font-size:1.12rem;max-width:60ch">That is how long passed between the first officers' arrival and the moment the subject was stopped, while he remained an active threat to children and teachers. The report calls the most significant failure the decision to treat an active shooter as a barricaded subject. ${cite("xvi")}</p>
          <p class="muted" style="max-width:60ch">This trainer turns the DOJ Critical Incident Review into practice: you predict, decide, retrieve, and plan, so the lessons are ready when you need them and not just read once.</p>
          <div class="row">${S.roles.length ? `<a class="btn primary" href="#${nextStep()}">Continue training</a><a class="btn" href="#start">Change role</a>` : `<a class="btn primary" href="#start">Start: choose your role</a>`}<a class="btn ghost" href="#m1">Open the timeline</a></div>
          ${S.roles.length ? `<p class="muted" style="font-size:.9rem">Training as: ${S.roles.map(r => `<span class="tag">${esc(roleName(r))}</span>`).join(" ")}</p>` : ""}
        </div>
        <div class="panel stack">
          <p class="eyebrow">What was heard and known, minute by minute</p>
          ${timeStrip()}
          ${homeStats()}
        </div>
      </section>

      <section class="stack">
        <h2>How each module works</h2>
        <p class="muted" style="max-width:70ch">The sequence follows well-tested learning research: attempting answers before study, practising decisions under realistic uncertainty, retrieving from memory with honest confidence ratings, spacing review over days, and ending with a concrete plan. <a href="#method">Why it's built this way</a></p>
        <div class="cycle">
          <div><b>Predict</b>A pre-check primes what to look for.</div>
          <div><b>Brief</b>Core ideas, myths and facts, with report page cites.</div>
          <div><b>Decide</b>Stand at a real moment and commit to a choice.</div>
          <div><b>Check</b>Retrieval questions with confidence ratings.</div>
          <div><b>Apply</b>Rate your agency against each recommendation.</div>
          <div><b>Commit</b>Write when–then plans into your action plan.</div>
        </div>
      </section>

      <section class="stack">
        <div class="row" style="justify-content:space-between"><h2>Modules</h2><span class="muted mono" style="font-size:.85rem">Report chapters 1–8</span></div>
        ${modGrid()}
      </section>

      <section class="grid">
        <a class="mcard" href="#review"><span class="num">PRACTICE</span><h3>Spaced review</h3><p class="muted">Items you've answered come back on a schedule: tomorrow, in 3 days, then a week. Mixed across chapters.</p></a>
        <a class="mcard" href="#exam"><span class="num">ASSESS</span><h3>Final check</h3><p class="muted">25 interleaved questions with a calibration chart, compared against your starting pre-check.</p></a>
        <a class="mcard" href="#plan"><span class="num">TRANSFER</span><h3>Action plan</h3><p class="muted">Your gaps, commitments, and after-action notes in one place, ready to copy for your team.</p></a>
        <a class="mcard" href="#beyond" style="border-color:var(--outside)"><span class="num" style="color:var(--outside)">OUTSIDE THE REPORT</span><h3>Beyond the report</h3><p class="muted">Trials, other investigations, new laws, prevention, and training programs, each clearly sourced.</p></a>
        <a class="mcard" href="#memorial"><span class="num">REMEMBRANCE</span><h3>In memory</h3><p class="muted">The 21 people killed on May 24, 2022, as listed in the report.</p></a>
      </section>
    </div>`;
    mountTLX(view.querySelector("#tlx"));
  }

  function nextStep() {
    if (!S.pre) return "start";
    for (const m of MODS) { if (modState(m.id).check < 80) return m.id; }
    return dueItems().length ? "review" : "exam";
  }

  function modGrid() {
    return `<div class="grid">${MODS.map(m => {
      const st = modState(m.id); const d = CIR[m.key];
      const steps = [st.brief, st.decide > 0, st.check >= 80, st.apply, st.reflect];
      return `<a class="mcard" href="#${m.id}">
        <span class="num">MODULE ${m.n} · ${esc(m.ch.toUpperCase())}${d.pages ? " · PP. " + esc(d.pages) : ""}</span>
        <h3>${esc(m.title)}</h3><p class="muted" style="font-size:.9rem">${esc(m.sub)}</p>
        <div class="pips" title="Brief · Decide · Check · Apply · Reflect">${steps.map(s => `<span class="${s ? "on" : ""}"></span>`).join("")}</div>
        <span class="mono muted" style="font-size:.76rem">${st.check ? "Best check score " + st.check + "%" : "Not started"}</span>
      </a>`;
    }).join("")}</div>`;
  }

  function vLearn() { view.innerHTML = `<div class="stack" style="gap:20px"><p class="eyebrow">Modules</p><h1>Eight chapters, one response</h1><p class="muted" style="max-width:70ch">Work in order for the full picture, or start with the module closest to your role. Each pip shows a step done: Brief, Decide, Check (80% or better), Apply, Reflect.</p>${modGrid()}</div>`; }

  /* ----- onboarding: role + pre-check ----- */
  function vStart() {
    view.innerHTML = `<div class="stack" style="gap:22px">
      <p class="eyebrow">Step 1 of 2</p><h1>Who are you training as?</h1>
      <p class="muted" style="max-width:70ch">Pick every role that fits. Questions, decision points, and recommendations are weighted toward your roles, but nothing is hidden. Everyone who could be at a school on a day like this needs the whole picture.</p>
      <div class="roles">${ROLES.map(r => `<button class="role ${S.roles.includes(r.id) ? "on" : ""}" data-r="${r.id}" aria-pressed="${S.roles.includes(r.id)}"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></button>`).join("")}</div>
      <div class="row"><button class="btn primary" id="go" ${S.roles.length ? "" : "disabled"}>Next: 8-question pre-check</button>${S.pre ? `<a class="btn ghost" href="#home">Skip, I've done the pre-check</a>` : ""}</div>
    </div>`;
    view.querySelectorAll(".role").forEach(b => b.onclick = () => {
      const r = b.dataset.r; S.roles = S.roles.includes(r) ? S.roles.filter(x => x !== r) : S.roles.concat(r); save();
      b.classList.toggle("on"); b.setAttribute("aria-pressed", S.roles.includes(r)); view.querySelector("#go").disabled = !S.roles.length;
    });
    view.querySelector("#go").onclick = vPre;
  }
  function vPre() {
    const items = interleave(8);
    view.innerHTML = `<div class="stack" style="gap:18px"><p class="eyebrow">Step 2 of 2 · Pre-check</p><h1>Guess first</h1>
      <p class="muted" style="max-width:70ch">You are not expected to know these yet. Trying to answer before you study makes the answers easier to learn when you meet them. Answers are not shown now. You'll see them in the modules, and your final check is compared with this score.</p><div id="qhost"></div></div>`;
    runQuiz(view.querySelector("#qhost"), { items, title: "Pre-check", reveal: false, record: false, onDone: res => {
      S.pre = { at: Date.now(), score: Math.round(res.filter(r => r.correct).length / res.length * 100), res }; save();
      view.innerHTML = `<div class="panel stack gate"><p class="eyebrow">Pre-check recorded</p><h2>Baseline: ${S.pre.score}%</h2>
        <p>That's your starting point. Each module ends with a check, and the final check measures your growth from here.</p>
        <div class="row"><a class="btn primary" href="#m1">Begin Module 1: The 77 Minutes</a><a class="btn" href="#learn">See all modules</a></div></div>`;
    } });
  }

  /* ----- module view ----- */
  const TABS = [["brief", "Brief"], ["decide", "Decide"], ["check", "Check"], ["apply", "Apply"], ["reflect", "Reflect"]];
  function vModule(id, tab) {
    const m = MODS.find(x => x.id === id); if (!m) return vHome();
    const d = CIR[m.key]; tab = tab || "brief";
    const idx = MODS.indexOf(m);
    view.innerHTML = `<div class="stack" style="gap:18px">
      <div class="stack" style="gap:8px">
        <p class="eyebrow">Module ${m.n} · ${esc(m.ch)}: ${esc(d.title || m.sub)} ${d.pages ? `· report pp. ${esc(d.pages)}` : ""}</p>
        <h1>${esc(m.title)}</h1>
        ${d.summary ? `<p style="max-width:75ch">${esc(d.summary)}</p>` : ""}
      </div>
      <div class="tabs" role="tablist">${TABS.map(([k, l], j) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" data-t="${k}"><span class="n">${j + 1}</span>${l}</button>`).join("")}</div>
      <div id="tab"></div>
      <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:16px">
        ${idx > 0 ? `<a class="btn ghost" href="#${MODS[idx - 1].id}">← Module ${MODS[idx - 1].n}</a>` : "<span></span>"}
        ${idx < MODS.length - 1 ? `<a class="btn" href="#${MODS[idx + 1].id}">Module ${MODS[idx + 1].n}: ${esc(MODS[idx + 1].title)} →</a>` : `<a class="btn" href="#exam">Final check →</a>`}
      </div></div>`;
    view.querySelectorAll(".tabs button").forEach(b => b.onclick = () => { history.replaceState(null, "", "#" + id + "-" + b.dataset.t); vModule(id, b.dataset.t); });
    const host = view.querySelector("#tab");
    ({ brief: tBrief, decide: tDecide, check: tCheck, apply: tApply, reflect: tReflect }[tab] || tBrief)(host, m, d);
  }

  function tBrief(host, m, d) {
    modState(m.id).brief = true; save();
    const parts = [];
    if (m.key === "timeline") parts.push(`<div id="player"></div>`);
    if (d.big_ideas && d.big_ideas.length) parts.push(`<section class="stack"><h2>Core ideas</h2><div class="grid">${d.big_ideas.map(b => `<div class="idea"><h3>${esc(b.title)}</h3><p>${esc(b.text)} ${cite(b.page)}</p></div>`).join("")}</div></section>`);
    if (d.phases && m.key === "timeline") parts.push(`<section class="stack"><h2>The five phases</h2>${d.phases.map(p => `<details class="fold"><summary><span><span class="mono muted">Phase ${esc(p.id)} · ${esc(p.start)}–${esc(p.end)}</span> ${esc(p.label || "")}</span></summary><div class="in"><p>${esc(p.summary)} ${cite(p.page)}</p></div></details>`).join("")}</section>`);
    if (d.misconceptions && d.misconceptions.length) parts.push(`<section class="stack"><h2>Myth or fact?</h2><p class="muted">Read the belief, decide what's wrong with it, then tap to reveal what the report found.</p>${d.misconceptions.map(x => `<div class="myth hidden"><div class="m"><p class="lab">Belief</p><p>${esc(x.myth)}</p></div><div class="f" tabindex="0" role="button" aria-label="Reveal the report's finding"><p class="lab">What the report found</p><p>${esc(x.fact)} ${cite(x.page)}</p></div></div>`).join("")}</section>`);
    parts.push(extras(m, d));
    if (d.quotes && d.quotes.length) parts.push(`<section class="stack"><h2>In the record</h2><div class="grid">${d.quotes.map(q => `<p class="quote">“${esc(q.text)}”<span class="who">${esc(q.source || q.who || "")}${q.t ? " · " + esc(q.t) : ""} ${cite(q.page)}</span></p>`).join("")}</div></section>`);
    if (d.key_facts && d.key_facts.length) parts.push(`<details class="fold"><summary>All key facts (${d.key_facts.length})</summary><div class="in"><ul class="facts">${d.key_facts.map(f => `<li>${esc(f.text)} ${cite(f.page)}</li>`).join("")}</ul></div></details>`);
    if (d.observations && d.observations.length) parts.push(`<details class="fold"><summary>The report's observations (${d.observations.length})</summary><div class="in"><ol class="facts">${d.observations.map(o => `<li value="${esc(o.num)}">${esc(o.text)} ${cite(o.page)}</li>`).join("")}</ol></div></details>`);
    if (d.external_refs_cited_in_report && d.external_refs_cited_in_report.length) parts.push(`<details class="fold"><summary>Standards and sources the report itself cites (${d.external_refs_cited_in_report.length})</summary><div class="in"><p class="muted" style="margin-bottom:8px">These references appear inside the CIR, so they are part of the report's content.</p><ul class="facts">${d.external_refs_cited_in_report.map(r => `<li><b>${esc(r.name)}</b>: ${esc(r.context)} ${cite(r.page)}</li>`).join("")}</ul></div></details>`);
    parts.push(`<div class="row"><button class="btn primary" id="toDecide">Next: decision points →</button></div>`);
    host.innerHTML = `<div class="stack" style="gap:26px">${parts.join("")}</div>`;
    host.querySelectorAll(".myth .f").forEach(f => { const go = () => f.parentElement.classList.remove("hidden"); f.onclick = go; f.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }; });
    host.querySelector("#toDecide").onclick = () => { history.replaceState(null, "", "#" + m.id + "-decide"); vModule(m.id, "decide"); };
    if (m.key === "timeline") player(host.querySelector("#player"), d);
  }

  function table(rows, cols) {
    return `<div class="tablewrap"><table class="data"><thead><tr>${cols.map(c => `<th>${esc(c[1])}</th>`).join("")}<th>Page</th></tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c[0]])}</td>`).join("")}<td>${cite(r.page)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function figure(src, cap, p) { return `<figure><img src="${(window.ROBBCIR_IMG && window.ROBBCIR_IMG[src]) || "img/" + src}" alt="${esc(cap)}" loading="lazy"><figcaption>${esc(cap)} Figure reproduced from the report. ${cite(p)}</figcaption></figure>`; }

  function extras(m, d) {
    const out = [];
    if (m.key === "timeline") {
      if (d.key_numbers && d.key_numbers.length) out.push(`<section class="stack"><h2>The numbers</h2><div class="grid">${d.key_numbers.map(k => `<div class="panel flat"><p style="font-family:var(--f-display);font-size:1.7rem;font-weight:700;line-height:1">${esc(k.label)}</p><p class="muted" style="font-size:.92rem;margin-top:4px">${esc(k.text)} ${cite(k.page)}</p></div>`).join("")}</div></section>`);
      out.push(`<section class="stack"><h2>From the report's figures</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${figure("fig1-1.jpg", "Figure 1-1. Map of locations in the West Building of Robb Elementary.", 8)}${figure("fig1-2.jpg", "Figure 1-2. West Building room clearing and evacuation status as of 12:21 p.m.", 11)}${figure("fig1-3.jpg", "Figure 1-3. Aerial view of Robb Elementary School, Hillcrest Memorial Funeral Home, and adjacent streets.", 14)}</div></section>`);
    }
    if (m.key === "ch2") {
      out.push(`<section class="stack"><h2>From the report's figures</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${figure("fig2-1.jpg", "Figure 2-1. References to a \"barricaded\" or \"contained\" subject during the response.", 97)}${figure("fig2-2.jpg", "Figure 2-2. Room clearing and evacuation status as of entry into classrooms 111 and 112.", 99)}</div></section>`);
      if (d.equipment && d.equipment.length) out.push(`<section class="stack"><h2>Equipment: what was sought, and was it needed?</h2>${table(d.equipment, [["item", "Item"], ["what_report_says", "What the report says"]])}</section>`);
    }
    if (m.key === "ch3") {
      if (d.leaders && d.leaders.length) out.push(`<section class="stack"><h2>Leaders on scene</h2><p class="muted">The report examines each agency's leadership. Read what they did, then the CIR's assessment.</p>${d.leaders.map(l => `<details class="fold"><summary><span>${esc(l.who)} <span class="muted" style="font-weight:400">· ${esc(l.agency)}${l.arrival ? " · arrived " + esc(l.arrival) : ""}</span></span></summary><div class="in stack" style="gap:8px"><p>${esc(l.what_they_did)}</p><p class="fb warn"><b>CIR assessment:</b> ${esc(l.report_assessment)} ${cite(l.page)}</p></div></details>`).join("")}</section>`);
      out.push(`<section class="stack"><h2>Command structures the report describes</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${figure("fig3-1.jpg", "Figure 3-1. Sample incident command structure with a single incident commander.", 119)}${figure("fig3-2.jpg", "Figure 3-2. Sample unified command structure.", 120)}</div></section>`);
      if (d.ics_terms && d.ics_terms.length) out.push(`<section class="stack"><h2>Command vocabulary</h2>${table(d.ics_terms, [["term", "Term"], ["definition", "As the report uses it"]])}</section>`);
      if (d.ems && d.ems.length) out.push(`<section class="stack"><h2>The medical response</h2><ul class="facts">${d.ems.map(f => `<li>${esc(f.text)} ${cite(f.page)}</li>`).join("")}</ul></section>`);
    }
    if (m.key === "ch4" && d.investigations && d.investigations.length) out.push(`<section class="stack"><h2>Investigations and reviews (as of the report)</h2>${table(d.investigations, [["name", "Investigation"], ["by", "By"], ["status_per_report", "Status per report"]])}<p class="muted" style="font-size:.9rem">For what happened after the review period, including indictments and a trial, see <a href="#beyond">Beyond the report</a> <span class="ext">Outside source</span>.</p></section>`);
    if (m.key === "ch5") {
      if (d.messages && d.messages.length) out.push(`<section class="stack"><h2>Message audit</h2><p class="muted">Each message below was actually published or spoken. Decide what's wrong (or right) with it before you open it.</p>${d.messages.map(x => `<details class="fold"><summary><span><span class="mono muted">${esc(x.when)}</span> · ${esc(x.source)}: “${esc(x.said)}”</span></summary><div class="in"><p>${esc(x.problem_or_strength)} ${cite(x.page)}</p></div></details>`).join("")}</section>`);
      if (d.comms_terms && d.comms_terms.length) out.push(`<section class="stack"><h2>Communications vocabulary</h2>${table(d.comms_terms, [["term", "Term"], ["definition", "As the report uses it"]])}</section>`);
    }
    if (m.key === "ch6" && d.phases_of_support && d.phases_of_support.length) out.push(`<section class="stack"><h2>Support over time</h2><div class="tablewrap"><table class="data"><thead><tr><th>Phase</th><th>What happened</th><th>What should happen</th><th>Page</th></tr></thead><tbody>${d.phases_of_support.map(p => `<tr><td><b>${esc(p.phase)}</b></td><td>${esc(p.what_happened)}</td><td>${esc(p.what_should_happen)}</td><td>${cite(p.page)}</td></tr>`).join("")}</tbody></table></div></section>`);
    if (m.key === "ch7") {
      if (d.doors_and_alerts && d.doors_and_alerts.length) out.push(`<section class="stack"><h2>Doors, keys, and alerts on May 24</h2><ul class="facts">${d.doors_and_alerts.map(f => `<li>${esc(f.text)} ${cite(f.page)}</li>`).join("")}</ul></section>`);
      if (d.checklist && d.checklist.length) out.push(`<section class="stack"><h2>Campus audit checklist</h2><p class="muted">Derived directly from the chapter's recommendations. Your checks are saved in this browser.</p><div class="stack" style="gap:6px">${d.checklist.map((c, i) => { const k = "ck7-" + i; return `<label class="row" style="gap:10px;align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" data-ck="${k}" ${S.notes[k] ? "checked" : ""} style="margin-top:5px"><span>${esc(c.item)} <span class="tag">Rec. ${esc(c.rec)}</span> ${cite(c.page)}</span></label>`; }).join("")}</div></section>`);
    }
    if (m.key === "ch8") {
      if (d.training_by_agency && d.training_by_agency.length) out.push(`<section class="stack"><h2>Training by agency</h2>${table(d.training_by_agency, [["agency", "Agency"], ["active_shooter_training", "Active shooter training"], ["ics_training", "ICS training"], ["other", "Other"]])}</section>`);
      if (d.conclusion) out.push(`<section class="panel stack"><p class="eyebrow">The report's conclusion</p><p>${esc(d.conclusion)} ${cite(409)}</p></section>`);
    }
    return out.join("");
  }

  function tDecide(host, m, d) {
    const dps = (d.decision_points || []).slice().sort((a, b) => (roleMatch(b.roles || []) ? 1 : 0) - (roleMatch(a.roles || []) ? 1 : 0));
    if (!dps.length) { host.innerHTML = `<p class="muted">No decision points for this module.</p>`; return; }
    let k = 0;
    function show() {
      host.innerHTML = `<div class="stack"><div class="progress-line"><span>Decision point ${k + 1} of ${dps.length}</span><span>${dps.filter(x => S.dps[x.id]).length} answered</span></div><p class="muted" style="max-width:72ch">You only know what responders knew at that moment. Commit to a choice before you see what happened. This is how decision-forcing cases build judgment.</p><div id="dp"></div>
      <div class="row">${dps.map((x, j) => `<button class="btn sm ${j === k ? "primary" : ""}" data-j="${j}" aria-label="Decision point ${j + 1}">${S.dps[x.id] ? (S.dps[x.id].best ? "✓" : "✗") : j + 1}</button>`).join("")}</div></div>`;
      host.querySelectorAll("[data-j]").forEach(b => b.onclick = () => { k = +b.dataset.j; show(); });
      renderDP(host.querySelector("#dp"), dps[k], () => {
        modState(m.id).decide = Math.max(modState(m.id).decide, k + 1); save();
        if (k + 1 < dps.length) { k++; show(); } else { history.replaceState(null, "", "#" + m.id + "-check"); vModule(m.id, "check"); }
      });
    }
    show();
  }

  function tCheck(host, m) {
    const pool = BANK.filter(q => q.mod === m.id);
    const st = modState(m.id);
    host.innerHTML = `<div class="stack"><div class="panel flat stack"><h2>Retrieval check</h2><p class="muted">Ten questions drawn from this chapter, weighted toward your roles. Rate your confidence honestly; it drives what comes back in review. Score 80% or better to master the module. ${st.check ? `Your best so far: <b>${st.check}%</b>.` : ""}</p><div class="row"><button class="btn primary" id="go">Start check (${Math.min(10, pool.length)} questions)</button></div></div><div id="qhost"></div></div>`;
    host.querySelector("#go").onclick = () => {
      host.querySelector(".panel").hidden = true;
      runQuiz(host.querySelector("#qhost"), { items: weightedSample(pool, 10), title: "Module " + m.n + " check", onDone: res => {
        const sc = Math.round(res.filter(r => r.correct).length / res.length * 100);
        st.check = Math.max(st.check, sc); save();
        const sureWrong = res.filter(r => !r.correct && r.conf === "sure").length;
        host.querySelector("#qhost").innerHTML = `<div class="panel stack"><p class="eyebrow">Module ${m.n} check</p><h2>${sc}%${sc >= 80 ? " · mastered" : ""}</h2>
          <p>${sc >= 80 ? "You've met the mastery bar. These items will return in spaced review so they stay available." : "Below the 80% mastery bar. Revisit the Brief and retake. The questions change each time."}</p>
          ${sureWrong ? `<p class="fb warn">${sureWrong} confident ${sureWrong > 1 ? "answers were" : "answer was"} wrong. Those matter most to revisit.</p>` : ""}
          <div class="row"><button class="btn" id="again">Retake</button><button class="btn primary" id="toApply">Next: apply to your agency →</button></div></div>`;
        host.querySelector("#again").onclick = () => tCheck(host, m);
        host.querySelector("#toApply").onclick = () => { history.replaceState(null, "", "#" + m.id + "-apply"); vModule(m.id, "apply"); };
      } });
    };
  }

  function recId(m, r) { return m.key + "-" + r.num; }
  function tApply(host, m, d) {
    const recs = d.recommendations || [];
    let mine = S.roles.length > 0;
    function draw() {
      const list = recs.filter(r => !mine || roleMatch(r.roles));
      const RATES = [["in", "In place"], ["partial", "Partial"], ["gap", "Gap"], ["na", "N/A"]];
      host.innerHTML = `<div class="stack">
        <div class="panel flat stack"><h2>Gap analysis</h2><p class="muted" style="max-width:75ch">For each recommendation, rate your own agency, school, or community honestly. Gaps go into your <a href="#plan">action plan</a>. Ratings are stored only in this browser.</p>
        <div class="row"><button class="btn sm ${mine ? "primary" : ""}" id="fMine" ${S.roles.length ? "" : "disabled"}>For my roles (${recs.filter(r => roleMatch(r.roles)).length})</button><button class="btn sm ${mine ? "" : "primary"}" id="fAll">All (${recs.length})</button></div></div>
        <div>${list.map(r => { const id = recId(m, r); return `<div class="rec"><div><span class="mono" style="font-weight:600">Rec. ${esc(r.num)}</span> ${esc(r.text)} ${cite(r.page)}<div class="row" style="gap:4px;margin-top:6px">${(r.roles || []).map(x => `<span class="tag">${esc(roleName(x))}</span>`).join("")}</div></div><div class="rate" data-id="${esc(id)}">${RATES.map(([v, l]) => `<button data-v="${v}" class="${S.recs[id] === v ? "on" : ""}" aria-pressed="${S.recs[id] === v}">${l}</button>`).join("")}</div></div>`; }).join("") || `<p class="muted">No recommendations tagged for your roles. Show all.</p>`}</div>
        <div class="row"><button class="btn primary" id="toReflect">Next: reflect →</button></div></div>`;
      host.querySelector("#fMine").onclick = () => { mine = true; draw(); };
      host.querySelector("#fAll").onclick = () => { mine = false; draw(); };
      host.querySelectorAll(".rate").forEach(g => g.querySelectorAll("button").forEach(b => b.onclick = () => {
        const id = g.dataset.id; S.recs[id] = S.recs[id] === b.dataset.v ? undefined : b.dataset.v; if (!S.recs[id]) delete S.recs[id];
        modState(m.id).apply = true; save();
        g.querySelectorAll("button").forEach(x => { x.classList.toggle("on", S.recs[id] === x.dataset.v); x.setAttribute("aria-pressed", S.recs[id] === x.dataset.v); });
      }));
      host.querySelector("#toReflect").onclick = () => { history.replaceState(null, "", "#" + m.id + "-reflect"); vModule(m.id, "reflect"); };
    }
    draw();
  }

  function tReflect(host, m) {
    const k = m.id;
    host.innerHTML = `<div class="stack" style="gap:18px">
      <div class="panel flat stack"><h2>After-action reflection</h2><p class="muted" style="max-width:75ch">The after-action review asks four questions: what was supposed to happen, what happened, why, and what we will sustain or improve. Write in your own words. Explaining something yourself is one of the strongest ways to learn it.</p></div>
      <div><label class="lbl" for="r1">In one or two sentences, explain the central lesson of this chapter to a new colleague in your role.</label><textarea id="r1">${esc(S.notes[k + "-r1"] || "")}</textarea></div>
      <div><label class="lbl" for="r2">Where does your own agency or school look most like the conditions the report describes?</label><textarea id="r2">${esc(S.notes[k + "-r2"] || "")}</textarea></div>
      <div class="panel stack"><p class="eyebrow">Commitment: when–then plan</p><p class="muted">Specific “When X happens, I will Y” plans are far more likely to be carried out under stress than general intentions.</p>
        <div class="row" style="flex-wrap:nowrap;gap:8px"><span class="mono" style="font-weight:600">When</span><input type="text" id="cw" placeholder="I hear gunfire inside a classroom and the door is closed"></div>
        <div class="row" style="flex-wrap:nowrap;gap:8px"><span class="mono" style="font-weight:600">I will</span><input type="text" id="ct" placeholder="treat it as an active shooter and push to the door with the tools I have"></div>
        <div class="row"><button class="btn primary" id="addc">Add to action plan</button><span class="muted" id="cc">${S.commits.filter(c => c.mod === k).length} saved from this module</span></div></div>
      <div class="row"><button class="btn primary" id="done">Save reflection</button></div></div>`;
    host.querySelector("#addc").onclick = () => {
      const w = host.querySelector("#cw").value.trim(), t = host.querySelector("#ct").value.trim();
      if (!w || !t) { toast("Fill in both the When and the I will parts."); return; }
      S.commits.push({ mod: k, when: w, then: t, at: Date.now() }); modState(k).reflect = true; save();
      host.querySelector("#cw").value = ""; host.querySelector("#ct").value = "";
      host.querySelector("#cc").textContent = S.commits.filter(c => c.mod === k).length + " saved from this module"; toast("Added to your action plan");
    };
    host.querySelector("#done").onclick = () => {
      S.notes[k + "-r1"] = host.querySelector("#r1").value; S.notes[k + "-r2"] = host.querySelector("#r2").value;
      if (S.notes[k + "-r1"].trim() || S.notes[k + "-r2"].trim()) modState(k).reflect = true; save(); toast("Reflection saved");
    };
  }

  /* ----- timeline player ----- */
  // order matters: the most specific physical place wins; radio/dispatch/off-site is the fallback
  const ZONES = [
    { id: "r111", re: /111|112/ },
    { id: "r109", re: /\b10[89]\b|\b110\b/ },
    { id: "T", re: /t-?intersection/i },
    { id: "nhall", re: /north hallway|northside|fire doors|janitor|restroom|north \/ south/i },
    { id: "ne", re: /northeast|east hallway/i },
    { id: "west", re: /northwest door|room 116/i },
    { id: "south", re: /south/i },
    { id: "hall", re: /hallway|corridor|vestibule/i },
    { id: "rooms", re: /rooms? \d/i },
    { id: "outside", re: /outside|exterior|funeral|ditch|street|parking|fence|bus|geraldine|grove|\blot\b|perimeter/i }
  ];
  const zoneOf = loc => { for (const z of ZONES) if (z.re.test(loc || "")) return z.id; return "offsite"; };
  function mapSVG() {
    // schematic after Figure 1-1 (CIR p. 8); not to scale
    const R = (x, y, w, h, label, z) => `<g class="z ${z || ""}" data-z="${z || ""}"><rect class="room" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/><text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle">${label}</text></g>`;
    let s = `<svg viewBox="0 0 520 380" role="img" aria-label="Schematic of the West Building of Robb Elementary, after Figure 1-1 of the report">`;
    s += `<rect class="hall" x="40" y="78" width="440" height="22"/><rect class="hall" x="120" y="78" width="26" height="272"/>`;
    [["132", 40], ["131", 98], ["130", 156], ["129", 214], ["127", 300], ["126", 358]].forEach(([n, x]) => s += R(x, 20, 56, 56, n, "rooms"));
    s += R(150, 102, 34, 30, "Boys'", "rooms") + R(186, 102, 34, 30, "Girls'", "rooms") + R(222, 102, 70, 30, "Lounge", "rooms") + R(300, 102, 80, 30, "Computer", "rooms") + R(300, 134, 130, 62, "Library", "rooms");
    s += R(62, 102, 56, 40, "116", "rooms");
    [["106", 150], ["105", 186], ["104", 222], ["103", 258], ["102", 294]].forEach(([n, y]) => s += R(62, y, 56, 34, n, "rooms"));
    s += R(148, 134, 60, 14, "Janitor", "nhall");
    s += `<g class="z" data-z="nhall"><text x="133" y="122" text-anchor="middle" style="font-size:8px">fire doors</text></g>`;
    s += `<g class="z" data-z="ne"><text x="400" y="93" text-anchor="middle">Northeast hallway</text></g>`;
    s += `<g class="z critical" data-z="r111">${R(148, 150, 60, 36, "112", "").replace(/<g class="z " data-z="">|<\/g>$/g, "")}${R(148, 188, 60, 36, "111", "").replace(/<g class="z " data-z="">|<\/g>$/g, "")}</g>`;
    s += `<g class="z" data-z="r109">${R(148, 226, 60, 34, "110", "").replace(/<g class="z " data-z="">|<\/g>$/g, "")}${R(148, 262, 60, 34, "109", "").replace(/<g class="z " data-z="">|<\/g>$/g, "")}${R(148, 298, 60, 34, "108", "").replace(/<g class="z " data-z="">|<\/g>$/g, "")}</g>`;
    s += `<g class="z" data-z="T"><circle cx="133" cy="89" r="9" fill="none" stroke="var(--muted)" stroke-dasharray="2 2"/><text x="133" y="70" text-anchor="middle">T-intersection</text></g>`;
    s += `<g class="z" data-z="west"><text x="20" y="86" text-anchor="middle">North-</text><text x="20" y="96" text-anchor="middle">west</text><text x="20" y="106" text-anchor="middle">door</text><line x1="38" y1="80" x2="38" y2="98" stroke="var(--muted)" stroke-width="3"/></g>`;
    s += `<g class="z" data-z="south"><text x="133" y="368" text-anchor="middle">South entrance</text><line x1="122" y1="352" x2="144" y2="352" stroke="var(--muted)" stroke-width="3"/></g>`;
    s += `<g class="z" data-z="hall"><text x="133" y="240" text-anchor="middle" transform="rotate(-90 133 240)">West Building hallway</text></g>`;
    s += `<g class="z" data-z="outside"><rect class="room" x="250" y="230" width="230" height="60" rx="4" style="fill:none;stroke-dasharray:4 3"/><text x="365" y="256" text-anchor="middle">Outside: grounds, crash site,</text><text x="365" y="268" text-anchor="middle">funeral home, streets</text></g>`;
    s += `<g class="z" data-z="offsite"><rect class="room" x="250" y="302" width="230" height="44" rx="4" style="fill:none;stroke-dasharray:4 3"/><text x="365" y="322" text-anchor="middle">Off-site or radio: dispatch, residence,</text><text x="365" y="334" text-anchor="middle">hospital, civic center, other campuses</text></g>`;
    s += `<circle id="pulse" class="pulse" r="7" cx="-20" cy="-20"/></svg>`;
    return s;
  }
  const ZXY = { outside: [365, 260], r111: [178, 188], r109: [178, 262], south: [133, 345], west: [40, 89], T: [133, 89], nhall: [133, 128], ne: [330, 89], hall: [133, 220], rooms: [90, 200], offsite: [365, 324] };

  function player(host, T) {
    const ev = (T.events || []).map(e => Object.assign({ s: tsec(e.t) }, e)).filter(e => e.s != null).sort((a, b) => a.s - b.s);
    if (!ev.length) { host.innerHTML = ""; return; }
    const dps = (T.decision_points || []).map(d => Object.assign({ s: tsec(d.t) }, d)).filter(d => d.s != null).sort((a, b) => a.s - b.s);
    const start = ev[0].s, end = ev[ev.length - 1].s;
    let cur = tsec("11:21:00"), playing = false, speed = 30, timer = null, pauseAt = true, seenDP = new Set(), shownIdx = -1;
    host.innerHTML = `<section class="stack">
      <div class="row" style="justify-content:space-between"><h2>Replay the response</h2><span class="tag">${ev.length} events from the reconstructed timeline</span></div>
      <p class="muted" style="max-width:75ch">The report synchronized body-worn camera, CCTV, radio, and 911 records to one clock ${cite(7)}. Press play. At key moments the replay stops and asks what you would do, before you see what happened.</p>
      <div class="phasebar" id="phases">${(T.phases || []).map(p => `<button data-s="${tsec(p.start)}">Phase ${esc(p.id)} · ${esc(p.start)}</button>`).join("")}</div>
      <div class="player">
        <div class="stack">
          <div class="panel stack" style="gap:10px">
            <div class="pclock"><span class="wall" id="wall"></span><span class="el" id="el"></span></div>
            <input type="range" id="scrub" min="${start}" max="${end}" step="1" aria-label="Timeline position">
            <div class="row"><button class="btn primary sm" id="play">Play</button><button class="btn sm" id="back">−1 min</button><button class="btn sm" id="fwd">+1 min</button>
              <label class="row" style="gap:6px;font-size:.86rem">Speed <select id="speed" class="btn sm" style="padding:4px 8px"><option value="15">15×</option><option value="30" selected>30×</option><option value="60">60×</option><option value="120">120×</option></select></label>
              <label class="row" style="gap:6px;font-size:.86rem"><input type="checkbox" id="pa" checked> Stop at decision points</label></div>
            <div class="counter"><div><b id="cGun">0</b><span>gunfire events</span></div><div><b id="cStim">0</b><span>trigger points</span></div><div><b id="cAll">0</b><span>events so far</span></div></div>
          </div>
          <div class="panel map">${mapSVG()}<p class="muted" style="font-size:.78rem;margin-top:6px">Schematic after the report's Figure 1-1 ${cite(8)}. Not to scale. The highlighted area is where the latest event took place.</p></div>
        </div>
        <div class="stack"><div id="dphost"></div><div class="feed" id="feed" aria-live="polite"></div></div>
      </div></section>`;
    const $w = host.querySelector("#wall"), $el = host.querySelector("#el"), $sc = host.querySelector("#scrub"), $feed = host.querySelector("#feed"), $play = host.querySelector("#play");
    const svg = host.querySelector("svg"), pulse = svg.querySelector("#pulse");
    function draw(full) {
      $w.textContent = fmtWall(cur) + " " + ampm(cur);
      const d = cur - ENTRY; $el.textContent = d >= 0 ? `+${Math.floor(d / 60)} min ${String(Math.floor(d % 60)).padStart(2, "0")} s after the subject entered (11:33)` : "before the subject entered the school";
      $sc.value = cur;
      const past = ev.filter(e => e.s <= cur);
      host.querySelector("#cGun").textContent = past.filter(e => e.type === "gunfire").length;
      host.querySelector("#cStim").textContent = past.filter(e => e.stimulus).length;
      host.querySelector("#cAll").textContent = past.length;
      host.querySelectorAll("#phases button").forEach(b => b.classList.toggle("on", +b.dataset.s <= cur && !([...host.querySelectorAll("#phases button")].some(o => +o.dataset.s > +b.dataset.s && +o.dataset.s <= cur))));
      if (full || past.length - 1 !== shownIdx) {
        const fresh = past.length - 1 > shownIdx && !full ? past.length - 1 - shownIdx : 0;
        shownIdx = past.length - 1;
        $feed.innerHTML = past.slice().reverse().slice(0, 60).map((e, i) => `<div class="ev ${e.type === "gunfire" ? "gunfire" : e.stimulus ? "stim" : e.type === "medical" ? "medical" : ""} ${i < fresh ? "new" : ""}"><span class="t">${esc(fmtWall(e.s))}</span><div>${esc(e.text)}<div class="meta"><span class="tag">${esc(e.type)}</span>${e.loc ? `<span class="tag">${esc(e.loc)}</span>` : ""}${e.stimulus ? `<span class="tag" style="color:var(--signal);border-color:var(--signal)">trigger point</span>` : ""}${cite(e.page)}</div></div></div>`).join("") || `<p class="muted">Press play. The first event is at ${fmtWall(start)} ${ampm(start)}.</p>`;
        svg.querySelectorAll(".z").forEach(g => g.classList.remove("hot"));
        const last = past[past.length - 1];
        if (last) { const z = zoneOf(last.loc); const g = svg.querySelector(`.z[data-z="${z}"]`); if (g) g.classList.add("hot"); const p = ZXY[z]; pulse.setAttribute("cx", p[0]); pulse.setAttribute("cy", p[1]); pulse.style.fill = last.type === "gunfire" ? "var(--fire)" : "var(--signal)"; }
      }
    }
    function stop() { playing = false; clearInterval(timer); $play.textContent = "Play"; }
    function tick() {
      const next = cur + speed / 10;
      if (pauseAt) { const dp = dps.find(d => d.s > cur && d.s <= next && !seenDP.has(d.id)); if (dp) { cur = dp.s; seenDP.add(dp.id); draw(); stop(); askDP(dp); return; } }
      cur = Math.min(end, next); draw(); if (cur >= end) stop();
    }
    function askDP(dp) {
      const h = host.querySelector("#dphost");
      h.innerHTML = `<div class="fb warn" style="margin-bottom:8px"><b>Replay paused at ${esc(dp.t)}.</b> Decide before you see what happens next.</div><div id="dpin"></div>`;
      renderDP(h.querySelector("#dpin"), dp, () => { h.innerHTML = ""; modState("m1").decide = Math.max(modState("m1").decide, 1); save(); play(); });
      h.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function play() { if (cur >= end) cur = start; playing = true; $play.textContent = "Pause"; clearInterval(timer); timer = setInterval(tick, 100); }
    $play.onclick = () => (playing ? stop() : play());
    $sc.oninput = () => { cur = +$sc.value; draw(true); };
    host.querySelector("#back").onclick = () => { cur = Math.max(start, cur - 60); draw(true); };
    host.querySelector("#fwd").onclick = () => { cur = Math.min(end, cur + 60); draw(true); };
    host.querySelector("#speed").onchange = e => { speed = +e.target.value; };
    host.querySelector("#pa").onchange = e => { pauseAt = e.target.checked; };
    host.querySelectorAll("#phases button").forEach(b => b.onclick = () => { cur = +b.dataset.s; draw(true); });
    window.addEventListener("hashchange", stop, { once: true });
    draw(true);
    if (REPLAY_AT) {           // opened from the home timeline at a chosen minute
      const r = REPLAY_AT; REPLAY_AT = null;
      cur = Math.max(start, Math.min(end, r.s));
      dps.filter(d => d.s < cur).forEach(d => seenDP.add(d.id));
      draw(true);
      setTimeout(() => host.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      if (r.play) play();
    }
  }

  /* ----- practice ----- */
  function vReview() {
    const due = dueItems();
    const seen = BANK.filter(q => S.items[q.id] && S.items[q.id].seen).length;
    const boxes = [1, 2, 3, 4, 5].map(b => BANK.filter(q => S.items[q.id] && S.items[q.id].seen && S.items[q.id].box === b).length);
    view.innerHTML = `<div class="stack" style="gap:20px"><p class="eyebrow">Practice</p><h1>Spaced, mixed review</h1>
      <p class="muted" style="max-width:72ch">Memory fades on a curve, and reviewing just as it starts to fade resets it higher. Missed items come back today. Correct ones step out to 1, 3, 7, 16, then 35 days. Practice is mixed across chapters, so you learn to recognize which lesson applies.</p>
      <div class="panel stack"><div class="counter">${boxes.map((n, i) => `<div><b>${n}</b><span>Box ${i + 1} · every ${INTERVALS[i + 1]} day${INTERVALS[i + 1] > 1 ? "s" : ""}</span></div>`).join("")}</div>
      <p class="muted" style="font-size:.9rem">${seen} of ${BANK.length} questions seen so far.</p>
      <div class="row"><button class="btn primary" id="due" ${due.length ? "" : "disabled"}>Review ${due.length} due item${due.length === 1 ? "" : "s"}</button><button class="btn" id="mix">Mixed drill: 10 questions across all chapters</button></div></div>
      <div id="qhost"></div></div>`;
    const go = items => { view.querySelector(".panel").hidden = true; runQuiz(view.querySelector("#qhost"), { items, title: "Review", onDone: res => { toast(`${res.filter(r => r.correct).length} of ${res.length} correct`); vReview(); renderNav("review"); } }); };
    view.querySelector("#due").onclick = () => go(shuffle(due).slice(0, 15));
    view.querySelector("#mix").onclick = () => go(interleave(10));
  }

  /* ----- final exam ----- */
  function calib(res) {
    const lv = [["guess", "Guessing"], ["unsure", "Unsure"], ["sure", "Sure"]];
    const pts = lv.map(([k, l]) => { const r = res.filter(x => x.conf === k); return { l, n: r.length, acc: r.length ? r.filter(x => x.correct).length / r.length : null }; });
    const W = 480, H = 220, L = 46, B = 34, bw = 90;
    const y = v => H - B - v * (H - B - 14);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Accuracy at each confidence level">`;
    [0, .5, 1].forEach(v => s += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${v * 100}%</text>`);
    pts.forEach((p, i) => { const x = L + 30 + i * (bw + 50); if (p.acc != null) s += `<rect x="${x}" y="${y(p.acc)}" width="${bw}" height="${H - B - y(p.acc)}" fill="${p.l === "Sure" ? "var(--accent)" : p.l === "Unsure" ? "var(--signal)" : "var(--muted)"}" rx="3"/><text x="${x + bw / 2}" y="${y(p.acc) - 5}" text-anchor="middle" style="fill:var(--ink)">${Math.round(p.acc * 100)}%</text>`; s += `<text x="${x + bw / 2}" y="${H - B + 16}" text-anchor="middle">${p.l} (${p.n})</text>`; });
    return s + `</svg>`;
  }
  function vExam() {
    const last = S.exams[S.exams.length - 1];
    view.innerHTML = `<div class="stack" style="gap:20px"><p class="eyebrow">Final check</p><h1>Put it together</h1>
      <p class="muted" style="max-width:72ch">Twenty-five questions mixed across all eight chapters, weighted toward your roles. You'll get your score, a chapter breakdown, a calibration chart showing whether your confidence matches your accuracy, and your growth since the pre-check.</p>
      ${last ? `<div class="panel flat">Last attempt: <b>${last.score}%</b> on ${new Date(last.at).toLocaleDateString()}.</div>` : ""}
      <div class="row"><button class="btn primary" id="go">Begin final check</button></div><div id="qhost"></div></div>`;
    view.querySelector("#go").onclick = () => {
      view.querySelector("#go").parentElement.hidden = true;
      runQuiz(view.querySelector("#qhost"), { items: interleave(25), title: "Final check", onDone: res => {
        const sc = Math.round(res.filter(r => r.correct).length / res.length * 100);
        S.exams.push({ at: Date.now(), score: sc, res }); save();
        const byMod = MODS.map(m => { const r = res.filter(x => x.mod === m.id); return { m, n: r.length, ok: r.filter(x => x.correct).length }; }).filter(x => x.n);
        view.querySelector("#qhost").innerHTML = `<div class="stack" style="gap:18px">
          <div class="panel stack"><p class="eyebrow">Result</p><h2>${sc}%</h2>${S.pre ? `<p>Pre-check baseline: <b>${S.pre.score}%</b>. Change: <b>${sc - S.pre.score >= 0 ? "+" : ""}${sc - S.pre.score} points</b>.</p>` : ""}</div>
          <div class="panel stack"><h3>By chapter</h3><div class="tablewrap"><table class="data"><thead><tr><th>Module</th><th>Correct</th><th></th></tr></thead><tbody>${byMod.map(x => `<tr><td>${x.m.n}. ${esc(x.m.title)}</td><td class="mono">${x.ok}/${x.n}</td><td>${x.ok / x.n < .7 ? `<a href="#${x.m.id}">Revisit</a>` : ""}</td></tr>`).join("")}</tbody></table></div></div>
          <div class="panel stack chart"><h3>Calibration</h3><p class="muted" style="font-size:.92rem">Well-calibrated responders are right most of the time when they feel sure. A short “Sure” bar means overconfidence, which is the dangerous kind of error in the field.</p>${calib(res)}</div>
          <div class="row"><a class="btn primary" href="#plan">Open your action plan</a><a class="btn" href="#review">Keep practising</a></div></div>`;
      } });
    };
  }

  /* ----- action plan ----- */
  function allRecs() { const out = []; MODS.forEach(m => (CIR[m.key].recommendations || []).forEach(r => out.push({ m, r, id: recId(m, r) }))); return out; }
  function planText() {
    const L = [];
    L.push("ACTION PLAN: Robb Elementary After-Action Trainer (source: DOJ Critical Incident Review, 2024)");
    L.push("Roles: " + (S.roles.map(roleName).join(", ") || "not set"));
    const gaps = allRecs().filter(x => S.recs[x.id] === "gap" || S.recs[x.id] === "partial");
    L.push("", "GAPS AND PARTIALS (" + gaps.length + ")");
    gaps.forEach(x => L.push(`- [${S.recs[x.id].toUpperCase()}] Ch.${x.m.n} Rec ${x.r.num}: ${x.r.text} (CIR p. ${x.r.page})`));
    L.push("", "WHEN–THEN COMMITMENTS (" + S.commits.length + ")");
    S.commits.forEach(c => L.push(`- When ${c.when}, I will ${c.then}.`));
    L.push("", "REFLECTIONS");
    MODS.forEach(m => { const a = S.notes[m.id + "-r1"], b = S.notes[m.id + "-r2"]; if ((a || "").trim() || (b || "").trim()) { L.push(`Module ${m.n}, ${m.title}:`); if (a) L.push("  Lesson: " + a.trim()); if (b) L.push("  Our conditions: " + b.trim()); } });
    return L.join("\n");
  }
  function vPlan() {
    const recs = allRecs(); const rated = recs.filter(x => S.recs[x.id]);
    const cnt = v => rated.filter(x => S.recs[x.id] === v).length;
    const gaps = recs.filter(x => S.recs[x.id] === "gap"), part = recs.filter(x => S.recs[x.id] === "partial");
    view.innerHTML = `<div class="stack" style="gap:22px"><p class="eyebrow">Transfer</p><h1>Your action plan</h1>
      <p class="muted" style="max-width:72ch">Everything you flagged and committed to across the modules, in one place. Copy it into an email, a briefing, or your agency's after-action process. It's stored only in this browser.</p>
      <div class="counter"><div><b>${rated.length}/${recs.length}</b><span>recommendations rated</span></div><div><b style="color:var(--med)">${cnt("in")}</b><span>in place</span></div><div><b style="color:var(--signal)">${cnt("partial")}</b><span>partial</span></div><div><b style="color:var(--fire)">${cnt("gap")}</b><span>gaps</span></div><div><b>${S.commits.length}</b><span>when–then commitments</span></div></div>
      <div class="row"><button class="btn primary" id="copy">Copy plan as text</button><button class="btn ghost" id="reset">Reset all my progress</button></div>
      <div id="resetc"></div>
      <section class="stack"><h2>Gaps</h2>${gaps.length ? gaps.map(x => `<div class="rec" style="grid-template-columns:1fr"><div><span class="tag">Module ${x.m.n}</span> <span class="mono" style="font-weight:600">Rec. ${esc(x.r.num)}</span> ${esc(x.r.text)} ${cite(x.r.page)}</div></div>`).join("") : `<p class="muted">No gaps flagged yet. Use the Apply tab in each module.</p>`}</section>
      ${part.length ? `<section class="stack"><h2>Partially in place</h2>${part.map(x => `<div class="rec" style="grid-template-columns:1fr"><div><span class="tag">Module ${x.m.n}</span> <span class="mono" style="font-weight:600">Rec. ${esc(x.r.num)}</span> ${esc(x.r.text)} ${cite(x.r.page)}</div></div>`).join("")}</section>` : ""}
      <section class="stack"><h2>Commitments</h2>${S.commits.length ? `<ul class="facts">${S.commits.map((c, i) => `<li><b>When</b> ${esc(c.when)}, <b>I will</b> ${esc(c.then)}. <button class="btn sm ghost" data-del="${i}" aria-label="Remove commitment">Remove</button></li>`).join("")}</ul>` : `<p class="muted">None yet. Add them in each module's Reflect tab.</p>`}</section>
      <details class="fold"><summary>Preview plan text</summary><div class="in"><pre id="ptxt" class="mono" style="white-space:pre-wrap;font-size:.82rem;margin:0">${esc(planText())}</pre></div></details></div>`;
    view.querySelector("#copy").onclick = () => {
      const txt = planText();
      const fallback = () => { const d = view.querySelector("details.fold"); d.open = true; const r = document.createRange(); r.selectNodeContents(view.querySelector("#ptxt")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Text selected. Press Ctrl+C or ⌘C to copy."); };
      try { navigator.clipboard.writeText(txt).then(() => toast("Plan copied"), fallback); } catch (e) { fallback(); }
    };
    view.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { S.commits.splice(+b.dataset.del, 1); save(); vPlan(); });
    view.querySelector("#reset").onclick = () => {
      const c = view.querySelector("#resetc");
      c.innerHTML = `<div class="fb bad row"><span>This erases roles, scores, ratings, notes and commitments in this browser. It can't be undone.</span><button class="btn sm" id="yes">Erase everything</button><button class="btn sm ghost" id="no">Cancel</button></div>`;
      c.querySelector("#no").onclick = () => c.innerHTML = "";
      c.querySelector("#yes").onclick = () => { try { localStorage.removeItem(SKEY); } catch (e) { } location.hash = "#home"; location.reload(); };
    };
  }

  /* ----- beyond the report (outside sources) ----- */
  function vBeyond() {
    const fw = (EXT.frameworks || []).slice().sort((a, b) => (roleMatch(b.who) ? 1 : 0) - (roleMatch(a.who) ? 1 : 0));
    const cited = new Set(); MODS.forEach(m => (CIR[m.key].external_refs_cited_in_report || []).forEach(r => cited.add((r.name || "").toLowerCase())));
    const isCited = name => [...cited].some(c => c && (name.toLowerCase().includes(c.split(/[ (:]/)[0]) && c.split(/[ (:]/)[0].length > 3));
    view.innerHTML = `<div class="stack" style="gap:24px">
      <p class="eyebrow" style="color:var(--outside)">Outside the report</p><h1>Beyond the report</h1>
      <div class="outside-zone stack"><p><b>Nothing on this page comes from the DOJ Critical Incident Review</b>, except where a report page is cited. The CIR's review period ran from June 2022 to June 2023 ${cite("xiii")}, and much has happened since. Each item links to its source. Facts were checked on ${esc(EXT.checked || "")}.</p></div>
      <section class="stack"><h2>What happened after</h2><div class="stack" style="gap:8px">${(EXT.afterReport || []).map(e => `<div class="ev" style="grid-template-columns:96px minmax(0,1fr);border-left:4px solid var(--outside)"><span class="t">${esc(e.date)}</span><div>${esc(e.text)}<div class="meta">${ext(e.src, e.url)}</div></div></div>`).join("")}</div></section>
      <section class="stack"><h2>Other official reviews</h2><p class="muted">Reading the reports side by side shows how scope and sponsor shape conclusions.</p><div class="grid">${(EXT.otherReviews || []).map(r => `<div class="panel flat stack" style="gap:6px;border-color:var(--outside)"><b>${esc(r.name)}</b><p class="muted" style="font-size:.92rem">${esc(r.focus)}</p><p>${ext("Source", r.url)}</p></div>`).join("")}</div></section>
      <section class="stack"><h2>Prevention: deterring the next attack</h2><p style="max-width:75ch">${esc((EXT.prevention || {}).intro || "")}</p><ul class="facts">${((EXT.prevention || {}).points || []).map(p => `<li>${esc(p.text)} ${p.inReport ? cite(p.page) : ext(p.src, p.url)}</li>`).join("")}</ul></section>
      <section class="stack"><h2>Train beyond this tool</h2><p class="muted">Programs and standards for each role. ${S.roles.length ? "Sorted with your roles first." : ""} Where the CIR itself cites a program, the card says so.</p>
        <div class="grid">${fw.map(f => `<div class="panel flat stack" style="gap:6px;${roleMatch(f.who) && S.roles.length ? "border-color:var(--outside)" : ""}"><b>${esc(f.name)}</b><p style="font-size:.92rem">${esc(f.what)}</p><div class="row" style="gap:4px">${f.who.slice(0, 5).map(x => `<span class="tag">${esc(roleName(x))}</span>`).join("")}</div><p>${ext("Website", f.url)}${isCited(f.name) ? ` <span class="cite">also cited in the CIR</span>` : ""}</p></div>`).join("")}</div></section>
    </div>`;
  }

  /* ----- memorial ----- */
  const NAMES = ["Nevaeh Alyssa Bravo", "Jacklyn “Jackie” Cazares", "Makenna Lee Elrod", "Jose Flores Jr.", "Eliahna “Ellie” Amyah Garcia", "Irma Linda Garcia", "Uziyah Sergio Garcia", "Amerie Jo Garza", "Xavier James Lopez", "Jayce Carmelo Luevanos", "Tess Marie Mata", "Maranda Mathis", "Eva Mireles", "Alithia Haven Ramirez", "Annabell Guadalupe Rodriguez", "Maite Yuleana Rodriguez", "Alexandria “Lexi” Aniyah Rubio", "Layla Marie Salazar", "Jailah Nicole Silguero", "Eliahna Cruz Torres", "Rojelio Fernandez Torres"];
  function vMemorial() {
    view.innerHTML = `<div class="stack gate" style="gap:22px;max-width:760px"><p class="eyebrow">In memory · May 24, 2022</p><h1>Nineteen children and two teachers</h1>
      <p class="muted">The report is dedicated to their memories and to the survivors, and includes a remembrance profile for each person, written with their families. Profiles appear in Appendix A ${cite(410)} and online at cops.usdoj.gov/uvalde.</p>
      <div class="memorial">${NAMES.map(n => `<div>${esc(n)}</div>`).join("")}</div>
      <p class="muted">At least 17 others were physically injured, and hundreds more were present and live with the effects. ${cite("xv")}</p>
      <div class="row"><a class="btn primary" href="${S.roles.length ? "#home" : "#start"}">Continue</a></div></div>`;
  }

  /* ----- method + sources ----- */
  function vMethod() {
    const P = [
      ["Pretesting", "Answering before studying, even wrongly, improves later learning of the material.", "Kornell, Hays & Bjork (2009), J. Exp. Psych: LMC 35(4)", "https://doi.org/10.1037/a0015729"],
      ["Retrieval practice", "Recalling information strengthens memory more than re-reading it.", "Roediger & Karpicke (2006), Psychological Science 17(3)", "https://doi.org/10.1111/j.1467-9280.2006.01693.x"],
      ["Spaced repetition", "Reviews spread over increasing intervals beat cramming for long-term retention.", "Cepeda et al. (2006), Psychological Bulletin 132(3)", "https://doi.org/10.1037/0033-2909.132.3.354"],
      ["Interleaving", "Mixed practice teaches you to recognize which principle applies, which is the skill the field demands.", "Dunlosky et al. (2013), Psych. Science in the Public Interest 14(1)", "https://doi.org/10.1177/1529100612453266"],
      ["Problem-centered instruction", "Activate, demonstrate, apply, integrate, all around a real problem.", "Merrill (2002), First Principles of Instruction, ETR&D 50(3)", "https://doi.org/10.1007/BF02505024"],
      ["Decision-forcing cases", "Committing to a decision with only what was known at the time builds recognition-primed judgment.", "Klein (1998), Sources of Power, MIT Press; USMC tactical decision games", ""],
      ["Confidence-based assessment", "Rating confidence exposes overconfidence. High-confidence errors, once corrected, are remembered best.", "Butterfield & Metcalfe (2001), J. Exp. Psych: LMC 27(6)", "https://doi.org/10.1037/0278-7393.27.6.1491"],
      ["Refutation of misconceptions", "Stating a belief and then directly correcting it outperforms presenting facts alone.", "Dunlosky et al. (2013), above; refutation-text research", ""],
      ["Self-explanation and the AAR", "Explaining in your own words, inside the after-action review's sustain/improve frame, deepens understanding.", "Dunlosky et al. (2013); U.S. Army TC 25-20, A Leader's Guide to After-Action Reviews", ""],
      ["Implementation intentions", "“When X, I will Y” plans substantially raise follow-through under pressure.", "Gollwitzer (1999), American Psychologist 54(7)", "https://doi.org/10.1037/0003-066X.54.7.493"],
      ["Dual coding", "Pairing words with a map and timeline gives two retrieval routes.", "Mayer (2009), Multimedia Learning, Cambridge UP", ""]
    ];
    view.innerHTML = `<div class="stack" style="gap:20px"><p class="eyebrow">Design</p><h1>Why it's built this way</h1>
      <p class="muted" style="max-width:72ch">Most compliance training is read-once slides and an easy quiz. This tool uses methods with strong evidence for durable learning and transfer to real performance. The research below is outside the DOJ report and is cited for the design only.</p>
      <div class="tablewrap"><table class="data"><thead><tr><th>Principle</th><th>Where you'll see it</th><th>Evidence</th></tr></thead><tbody>${P.map(p => `<tr><td><b>${esc(p[0])}</b></td><td>${esc(p[1])}</td><td><span class="ext">Outside source</span> ${p[3] ? `<a href="${p[3]}" target="_blank" rel="noopener">${esc(p[2])}</a>` : esc(p[2])}</td></tr>`).join("")}</tbody></table></div></div>`;
  }
  function vSources() {
    const A = CIR.about || {};
    view.innerHTML = `<div class="stack" style="gap:22px"><p class="eyebrow">Sources</p><h1>Where everything comes from</h1>
      <section class="panel stack"><p class="eyebrow">Primary source <span class="cite">CIR p. N</span></p>
        <p><b>U.S. Department of Justice. 2024. <i>Critical Incident Review: Active Shooter at Robb Elementary School</i>.</b> Washington, DC: Office of Community Oriented Policing Services. 575 pp. plus front matter. Freely distributable for noncommercial and educational purposes. Online at <a href="https://cops.usdoj.gov/uvalde" target="_blank" rel="noopener">cops.usdoj.gov/uvalde</a>.</p>
        <p class="muted">Every module, decision point, question, observation and recommendation in this trainer is drawn from this report and carries its page number (report pagination; front-matter pages in roman numerals). Every page badge opens that page in the built-in <a href="#book-1">Report reader</a>: all ${BOOKN()} pages, word for word, with their figures, tables and footnotes.</p>
        ${A.methodology ? `<details class="fold"><summary>How the CIR team did the review</summary><div class="in"><ul class="facts">${A.methodology.map(x => `<li>${esc(x.text)} ${cite(x.page)}</li>`).join("")}</ul></div></details>` : ""}
        ${A.agencies ? `<details class="fold"><summary>Responding agencies named in the report (${A.agencies.length})</summary><div class="in"><ul class="facts">${A.agencies.map(x => `<li>${esc(x.name)}${x.abbr ? ` <span class="mono muted">(${esc(x.abbr)})</span>` : ""}</li>`).join("")}</ul></div></details>` : ""}
      </section>
      <section class="outside-zone stack"><p class="eyebrow" style="color:var(--outside)">Outside sources <span class="ext">Outside source</span></p>
        <p>Used only on the <a href="#beyond">Beyond the report</a> page and the <a href="#method">design notes</a>, always marked.</p>
        <ul class="facts">${(EXT.afterReport || []).concat(EXT.otherReviews || []).concat(EXT.frameworks || []).map(x => `<li>${esc(x.src || x.name)}: <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.url)}</a></li>`).filter((v, i, a) => a.indexOf(v) === i).join("")}</ul></section>
      <p class="muted" style="font-size:.9rem">Naming follows the report: the subject is never named, and only elected officials and agency chiefs are named ${cite("xiii")}. The outside timeline names people charged in court, as the public record does.</p></div>`;
  }

  /* ---------- the report, page by page ---------- */
  // Data: window.BOOK (book/book.js) or, in the single-file build, lazy JSON islands
  // <script type="application/json" id="book-data"> and id="book-img" (figure images as data: URLs).
  let BK = null, BKIMG = null, BKIDX = null, BKSEARCH = null, bkQuery = "";
  function book() {
    if (BK) return BK;
    if (window.BOOK) BK = window.BOOK;
    else { const el = document.getElementById("book-data"); if (el) BK = JSON.parse(el.textContent); }
    if (BK) { BK.byLabel = {}; BK.pages.forEach((p, i) => { BK.byLabel[String(p.label).toLowerCase()] = i; }); }
    return BK;
  }
  function BOOKN() { const b = book(); return b ? b.pages.length : 610; }
  function bkImg(id) {
    if (BKIMG === null) { const el = document.getElementById("book-img"); BKIMG = el ? JSON.parse(el.textContent) : {}; }
    return BKIMG[id] || `book/img/${id}.jpg`;
  }
  function bkPlain(h) { const d = document.createElement("div"); d.innerHTML = String(h).replace(/<br>/g, " "); return d.textContent; }
  // where each report page is used in the trainer (backlinks)
  function bkIndex() {
    if (BKIDX) return BKIDX;
    BKIDX = {};
    const add = (p, m, tab, kind, text) => { const l = citeLabel(p); if (!l) return; (BKIDX[l] = BKIDX[l] || []).push({ m, tab, kind, text: String(text || "").slice(0, 150) }); };
    MODS.forEach(m => {
      const d = CIR[m.key];
      (d.quiz || []).forEach(q => add(q.page, m, "check", "Question", q.q));
      (d.decision_points || []).forEach(x => add(x.page, m, "decide", "Decision point", x.question || x.situation));
      (d.recommendations || []).forEach(x => add(x.page, m, "apply", "Recommendation " + (x.num || ""), x.text));
      (d.observations || []).forEach(x => add(x.page, m, "brief", "Observation " + (x.num || ""), x.title || x.text));
      (d.key_facts || []).forEach(x => add(x.page, m, "brief", "Key fact", x.text || x.fact));
      (d.misconceptions || []).forEach(x => add(x.page, m, "brief", "Myth or fact", x.myth || x.claim));
      (d.events || []).forEach(x => add(x.page, m, "", "Timeline " + (x.t || ""), x.text));
    });
    return BKIDX;
  }
  function bkBlocks(list) {
    return list.map(b => {
      const style = (b.indent ? `margin-left:${Math.min(b.indent, 4) * 1.4}em;` : "") + (b.align === "right" ? "text-align:right;" : "");
      switch (b.t) {
        case "h1": return `<h2 class="bk-h1"${style ? ` style="${style}"` : ""}>${b.html}</h2>`;
        case "h2": return `<h3 class="bk-h2"${style ? ` style="${style}"` : ""}>${b.html}</h3>`;
        case "h3": return `<h4 class="bk-h3"${style ? ` style="${style}"` : ""}>${b.html}</h4>`;
        case "li": return `<p class="bk-li">${b.html}</p>`;
        case "bar": return `<div class="bk-bar" style="--bar:${esc(b.bar || "#ddd")}">${b.html}</div>`;
        case "box": return `<aside class="bk-box">${bkBlocks(b.blocks)}${b.notes ? `<div class="bk-bnotes">${b.notes.map(n => `<p>${n}</p>`).join("")}</div>` : ""}</aside>`;
        case "table": {
          const [head, ...rest] = b.rows;
          const cell = (c, tag) => `<${tag}>${esc(c).replace(/\n/g, "<br>")}</${tag}>`;
          return `<div class="tablewrap bk-table"><table class="data"><thead><tr>${head.map(c => cell(c, "th")).join("")}</tr></thead><tbody>${rest.map(r => `<tr>${r.map(c => cell(c, "td")).join("")}</tr>`).join("")}</tbody></table></div>`;
        }
        case "fig": {
          const rows = b.rows || (b.text || []).map(t => [t]);
          const words = rows.map(r => r.join(" ")).join(" ").trim();
          const label = b.kind === "tab" ? "Text in this table, row by row" : b.kind === "page" ? "Text on this page" : "Text in this image";
          const list = rows.map(r => r.map(esc).join(`<span class="bk-sep"> · </span>`)).join("<br>");
          return `<figure class="bk-fig${b.kind === "page" ? " bk-pageart" : ""}${b.kind === "tab" ? " bk-tabimg" : ""}"><img loading="lazy" src="${bkImg(b.img)}" width="${b.w}" height="${b.h}" alt="${esc(words.slice(0, 300) || "Figure from the report")}">${words ? `<details class="bk-figtext"><summary>${label}</summary><p>${list}</p></details>` : ""}</figure>`;
        }
        default: return `<p class="bk-p"${style ? ` style="${style}"` : ""}>${b.html}</p>`;
      }
    }).join("");
  }
  function bkSection(i) {
    const t = book().toc.filter(x => x.i <= i);
    const top = t.filter(x => x.lvl <= 2).pop(), sub = t.pop();
    return { top, sub };
  }
  function bkHighlight(root, q) {
    if (!q) return;
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    let first = null;
    nodes.forEach(n => {
      if (!rx.test(n.nodeValue)) return; rx.lastIndex = 0;
      const span = document.createElement("span");
      span.innerHTML = esc(n.nodeValue).replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), m => `<mark>${m}</mark>`);
      n.parentNode.replaceChild(span, n);
      if (!first) first = span.querySelector("mark");
      const det = span.closest("details"); if (det) det.open = true;
    });
    if (first) setTimeout(() => first.scrollIntoView({ block: "center" }), 30);
  }
  function bkSearch(q) {
    const b = book();
    if (!BKSEARCH) BKSEARCH = b.pages.map(p => {
      const parts = [];
      const walk = L => L.forEach(x => { if (x.t === "box") { walk(x.blocks); (x.notes || []).forEach(n => parts.push(bkPlain(n))); } else if (x.t === "fig") parts.push((x.rows || []).map(r => r.join(" ")).join(" ") + " " + (x.text || []).join(" ")); else if (x.t === "table") parts.push(x.rows.map(r => r.join(" ")).join(" ")); else parts.push(bkPlain(x.html)); });
      walk(p.blocks); p.fn.forEach(f => parts.push(bkPlain(f)));
      return parts.join(" ").replace(/\s+/g, " ");
    });
    const ql = q.toLowerCase(), out = [];
    BKSEARCH.forEach((txt, i) => {
      const at = txt.toLowerCase().indexOf(ql);
      if (at < 0) return;
      let n = 0, k = -1; const low = txt.toLowerCase(); while ((k = low.indexOf(ql, k + 1)) >= 0) n++;
      out.push({ i, n, snip: (at > 70 ? "…" : "") + txt.slice(Math.max(0, at - 70), at + ql.length + 90) + "…" });
    });
    return out;
  }
  /* ----- contents tree: outline with folding, reading progress, trainer citations, bookmarks ----- */
  let bkOpen = null, bkTocQ = "";
  const BKS = () => { S.bk = S.bk || {}; S.bk.v = S.bk.v || {}; S.bk.m = S.bk.m || {}; return S.bk; };
  const bkLab = l => /^\d+$/.test(l) || /^[ivxlc]+$/.test(l) ? "page " + l : l === "C1" ? "front cover" : l === "C2" ? "inside front cover" : l === "C3" ? "inside back cover" : l === "C4" ? "back cover" : "page " + l;
  const bkHref = j => `#book-${encodeURIComponent(book().pages[j].label)}`;
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function bkTree() {
    const b = book(); if (b.tree) return b.tree;
    const n = b.pages.length, idx = bkIndex();
    const nodes = b.toc.map((t, k) => ({ k, t: t.t, lvl: t.lvl, i: t.i, parent: null, kids: [] }));
    const stack = [];
    nodes.forEach(nd => { while (stack.length && stack[stack.length - 1].lvl >= nd.lvl) stack.pop(); nd.parent = stack[stack.length - 1] || null; if (nd.parent) nd.parent.kids.push(nd); stack.push(nd); });
    nodes.forEach((nd, k) => { const nx = nodes.slice(k + 1).find(o => o.lvl <= nd.lvl); nd.end = nx ? Math.max(nd.i, nx.i - 1) : n - 1; });
    nodes.forEach(nd => { let c = 0; for (let j = nd.i; j <= nd.end; j++) c += (idx[String(b.pages[j].label).toLowerCase()] || []).length; nd.cited = c; });
    b.tree = { nodes, roots: nodes.filter(nd => nd.lvl > 1 && (!nd.parent || nd.parent.lvl === 1)) };
    return b.tree;
  }
  const bkNodeAt = j => bkTree().nodes.filter(nd => nd.lvl > 1 && nd.i <= j && j <= nd.end).pop() || null;
  const bkChapterAt = j => { let nd = bkNodeAt(j); while (nd && nd.parent && nd.parent.lvl > 1) nd = nd.parent; return nd; };
  function bkTreeHTML(ci) {
    const b = book(), T = bkTree(), st = BKS(), cur = bkNodeAt(ci);
    if (!bkOpen) bkOpen = new Set();
    for (let a = cur && cur.parent; a; a = a.parent) bkOpen.add(a.k);
    const q = bkTocQ.trim().toLowerCase();
    const match = nd => !q || nd.t.toLowerCase().includes(q) || nd.kids.some(match);
    const readFrac = nd => { let r = 0; for (let j = nd.i; j <= nd.end; j++) if (st.v[j]) r++; return r / (nd.end - nd.i + 1); };
    const row = (nd, depth) => {
      if (!match(nd)) return "";
      const has = nd.kids.length > 0, open = has && (q ? true : bkOpen.has(nd.k));
      const pct = Math.round(readFrac(nd) * 100), isCur = cur && nd.k === cur.k, inCur = nd.i <= ci && ci <= nd.end;
      const title = q ? esc(nd.t).replace(new RegExp(reEsc(esc(q)), "ig"), m => `<mark>${m}</mark>`) : esc(nd.t);
      const pages = nd.end - nd.i + 1;
      return `<li class="tr-it d${Math.min(depth, 3)}${isCur ? " cur" : ""}${inCur ? " in" : ""}">
        <div class="tr-row">${has ? `<button type="button" class="tr-car" data-tog="${nd.k}" aria-expanded="${open}" aria-label="${open ? "Collapse" : "Expand"}: ${esc(nd.t)}" tabindex="-1"></button>` : `<span class="tr-car none"></span>`}<a class="tr-a" href="${bkHref(nd.i)}" data-k="${nd.k}" tabindex="${isCur ? 0 : -1}"${isCur ? ` aria-current="page"` : ""} title="${esc(nd.t)} · ${esc(b.pages[nd.i].label)}–${esc(b.pages[nd.end].label)} · ${pages} page${pages > 1 ? "s" : ""}${pct ? ` · ${pct}% read` : ""}${nd.cited ? ` · ${nd.cited} trainer items cite these pages` : ""}"><span class="tr-t">${title}</span>${nd.cited ? `<span class="tr-c" aria-label="${nd.cited} trainer items cite this">◆${nd.cited}</span>` : ""}<span class="tr-p">${esc(b.pages[nd.i].label)}</span></a><button type="button" class="tr-more" data-more="${nd.k}" aria-label="Open or export: ${esc(nd.t)}" tabindex="-1">⋯</button>${pct ? `<span class="tr-prog${pct === 100 ? " full" : ""}" style="--p:${pct}%"></span>` : ""}</div>
        ${open ? `<ul>${nd.kids.map(c => row(c, depth + 1)).join("")}</ul>` : ""}</li>`;
    };
    const marks = Object.keys(st.m).map(Number).filter(j => b.pages[j]).sort((a, c) => a - c);
    const rows = T.roots.map(nd => row(nd, 0)).join("");
    return `${marks.length ? `<details class="tr-marks" open><summary>Bookmarks <span class="mono">${marks.length}</span></summary><ul>${marks.map(j => { const nd = bkNodeAt(j); return `<li><a href="${bkHref(j)}"><span class="mono">${esc(b.pages[j].label)}</span> ${esc(nd ? nd.t : "")}</a><button type="button" data-unmark="${j}" aria-label="Remove bookmark on ${esc(bkLab(b.pages[j].label))}">×</button></li>`; }).join("")}</ul></details>` : ""}
      ${rows ? `<ul class="tr">${rows}</ul>` : `<p class="muted" style="font-size:.85rem;padding:6px 8px">No section titles match "${esc(bkTocQ)}". The search box above searches the full text.</p>`}`;
  }
  function pageArticle(j) {
    const b = book(), p = b.pages[j], sec = bkSection(j);
    return `<article class="bk-page" aria-label="Report ${esc(bkLab(p.label))}">
      <header class="bk-ph"><span>${esc(sec.top ? sec.top.t : "")}</span><span class="mono">${esc(bkLab(p.label))}</span></header>
      ${bkBlocks(p.blocks)}
      ${p.fn.length ? `<div class="bk-fn">${p.fn.map(f => `<p>${f}</p>`).join("")}</div>` : ""}
      ${p.footer ? `<footer class="bk-pf">${esc(p.footer)}</footer>` : ""}
    </article>`;
  }

  /* ----- export: PNG, PDF (download) and print / save as PDF, for a page, section or chapter ----- */
  const EXPORT_W = 816;                         // CSS px = 8.5 in at 96 dpi
  let bkCss = null; const durlCache = new Map();
  function toDataURL(url) {
    if (/^data:/.test(url)) return Promise.resolve(url);
    if (!durlCache.has(url)) durlCache.set(url, fetch(url).then(r => r.blob()).then(bl => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(bl); })));
    return durlCache.get(url);
  }
  async function exportCSS() {
    if (bkCss) return bkCss;
    let css = "";
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      const base = sh.href || location.href;
      for (const r of rules) {
        let t = r.cssText;
        if (r.type === CSSRule.FONT_FACE_RULE) {
          for (const u of [...t.matchAll(/url\("?([^")]+)"?\)/g)].map(m => m[1]).filter(u => !/^data:/.test(u))) {
            try { t = t.split(u).join(await toDataURL(new URL(u, base).href)); } catch (e) { /* font stays a link: falls back to system font */ }
          }
        }
        css += t + "\n";
      }
    }
    return (bkCss = css);
  }
  const xmlEsc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  async function renderPageCanvas(j, scale) {
    const host = document.createElement("div");
    host.className = "bk-export";
    host.style.cssText = `position:fixed;left:-30000px;top:0;width:${EXPORT_W}px`;
    host.innerHTML = pageArticle(j);
    document.body.appendChild(host);
    try {
      for (const im of host.querySelectorAll("img")) { im.removeAttribute("loading"); im.setAttribute("src", await toDataURL(im.getAttribute("src"))); }
      await Promise.all([...host.querySelectorAll("img")].map(im => im.decode().catch(() => { })));
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const h = Math.ceil(host.getBoundingClientRect().height);
      const css = await exportCSS();
      host.style.cssText = `width:${EXPORT_W}px`;
      const body = new XMLSerializer().serializeToString(host);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${EXPORT_W}" height="${h}"><foreignObject x="0" y="0" width="${EXPORT_W}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${xmlEsc(css)}</style>${body}</div></foreignObject></svg>`;
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await img.decode();
      const c = document.createElement("canvas");
      c.width = Math.round(EXPORT_W * scale); c.height = Math.round(h * scale);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { host.remove(); }
  }
  const b64bytes = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u; };
  const pdfStr = s => String(s).replace(/[^\x20-\x7e]/g, "-").replace(/([\\()])/g, "\\$1");
  function makePDF(pages, title) {          // pages: [{jpeg: Uint8Array, w, h}] -> one PDF page each, 8.5 in wide
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = x => { const u = typeof x === "string" ? enc.encode(x) : x; parts.push(u); len += u.length; };
    const obj = (num, fn) => { offs[num] = len; push(`${num} 0 obj\n`); fn(); push("\nendobj\n"); };
    push("%PDF-1.4\n%âãÏÓ\n");
    const N = pages.length, total = 4 + 3 * N;
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => push(`<< /Type /Pages /Count ${N} /Kids [${pages.map((_, k) => `${4 + 3 * k} 0 R`).join(" ")}] >>`));
    obj(3, () => push(`<< /Title (${pdfStr(title)}) /Creator (Robb Elementary After-Action Trainer) /Producer (Robb Elementary After-Action Trainer) >>`));
    pages.forEach((p, k) => {
      const W = 612, H = +(612 * p.h / p.w).toFixed(2), cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(4 + 3 * k, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${6 + 3 * k} 0 R >> >> /Contents ${5 + 3 * k} 0 R >>`));
      obj(5 + 3 * k, () => { push(`<< /Length ${cs.length} >>\nstream\n`); push(cs); push("\nendstream"); });
      obj(6 + 3 * k, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); push(p.jpeg); push("\nendstream"); });
    });
    const xref = len;
    push(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let num = 1; num < total; num++) push(String(offs[num]).padStart(10, "0") + " 00000 n \n");
    push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }
  let CRC = null;
  const crc32 = u => { if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } let c = 0xffffffff; for (let k = 0; k < u.length; k++) c = CRC[(c ^ u[k]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function makeZip(files) {                 // stored (no compression): PNGs are already compressed
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, name.length, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), name, f.data); cen.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + f.data.length;
    }
    const cenLen = cen.reduce((a, u) => a + u.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cenLen, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: "application/zip" });
  }
  function saveBlob(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000); }
  const fileSlug = s => String(s).replace(/[–—]/g, "-").replace(/(\d):(\d)/g, "$1$2").replace(/\b([ap])\.m\./g, "$1m").replace(/[^\w\s-]/g, "").trim().replace(/\s*-\s*/g, "-").replace(/\s+/g, "_").slice(0, 60);
  function exportName(from, to, title) {
    const b = book(), a = b.pages[from].label, z = b.pages[to].label;
    return from === to ? `CIR_p${a}` : `CIR_${fileSlug(title || "pages")}_pp${a}-${z}`;
  }
  async function runExport(kind, from, to, title) {
    const b = book(), N = to - from + 1, name = exportName(from, to, title);
    if (kind === "print") return printPages(from, to, name);
    const ov = document.createElement("div");
    ov.className = "bk-busy"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-live", "polite");
    ov.innerHTML = `<div class="panel stack" style="gap:10px"><p><b>Exporting ${N} page${N > 1 ? "s" : ""} as ${kind === "pdf" ? "PDF" : N > 1 ? "PNG images (.zip)" : "PNG"}</b></p><div class="bk-meter"><i></i></div><p class="muted" id="bkbs">Preparing…</p><div><button class="btn sm" type="button">Cancel</button></div></div>`;
    document.body.appendChild(ov);
    let cancel = false; ov.querySelector("button").onclick = () => { cancel = true; };
    try {
      const out = [];
      for (let j = from; j <= to; j++) {
        if (cancel) throw new Error("cancelled");
        ov.querySelector("#bkbs").textContent = `Rendering ${bkLab(b.pages[j].label)} (${j - from + 1} of ${N})`;
        ov.querySelector(".bk-meter i").style.width = ((j - from) / N * 100).toFixed(1) + "%";
        const c = await renderPageCanvas(j, 2);
        if (kind === "pdf") out.push({ jpeg: b64bytes(c.toDataURL("image/jpeg", 0.9).split(",")[1]), w: c.width, h: c.height });
        else out.push({ name: `CIR_p${b.pages[j].label}.png`, data: new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/png"))).arrayBuffer()) });
        await new Promise(r => setTimeout(r, 0));
      }
      const label = from === to ? `Report ${bkLab(b.pages[from].label)}` : `${title} (pp. ${b.pages[from].label}-${b.pages[to].label})`;
      if (kind === "pdf") saveBlob(makePDF(out, `Critical Incident Review: Active Shooter at Robb Elementary School - ${label}`), name + ".pdf");
      else if (out.length === 1) saveBlob(new Blob([out[0].data], { type: "image/png" }), name + ".png");
      else saveBlob(makeZip(out), name + ".zip");
      toast(`Saved ${name}.${kind === "pdf" ? "pdf" : out.length === 1 ? "png" : "zip"}`);
    } catch (e) {
      toast(e.message === "cancelled" ? "Export cancelled." : "Export failed: " + e.message);
    } finally { ov.remove(); }
  }
  function printPages(from, to, name) {
    let host = document.getElementById("bk-print");
    if (!host) { host = document.createElement("div"); host.id = "bk-print"; document.body.appendChild(host); }
    host.className = "bk-export";
    host.innerHTML = Array.from({ length: to - from + 1 }, (_, k) => pageArticle(from + k)).join("");
    host.querySelectorAll("img").forEach(im => im.removeAttribute("loading"));
    const title = document.title;
    const done = () => { document.title = title; host.innerHTML = ""; window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    document.title = name;                        // browsers use the title as the suggested PDF file name
    Promise.all([...host.querySelectorAll("img")].map(im => im.decode().catch(() => { }))).then(() => window.print());
  }
  function rangeOf(kind, ci) {
    const nd = kind === "section" ? bkNodeAt(ci) : kind === "chapter" ? bkChapterAt(ci) : null;
    return nd ? { from: nd.i, to: nd.end, title: nd.t } : { from: ci, to: ci, title: "" };
  }

  function vBook(arg) {
    const b = book();
    if (!b) { view.innerHTML = `<div class="panel"><p>The report text is not included in this build.</p></div>`; return; }
    let i;
    if (/^i\d+$/.test(arg)) i = Math.min(b.pages.length - 1, parseInt(arg.slice(1), 10));
    else i = b.byLabel[decodeURIComponent(String(arg || "1")).toLowerCase()];
    if (i == null) i = b.byLabel["1"];
    const p = b.pages[i], n = b.pages.length, st = BKS();
    const prevSide = view.querySelector(".bk-side"), sideScroll = prevSide ? prevSide.scrollTop : null;
    st.v[i] = 1; save();
    const readN = Object.keys(st.v).length;
    const secN = bkNodeAt(i), chN = bkChapterAt(i);
    const used = bkIndex()[String(p.label).toLowerCase()] || [];
    const usedHtml = used.length ? `<section class="panel bk-used"><p class="eyebrow">Cited in this trainer · ${used.length}</p><ul class="facts">${used.slice(0, 12).map(u => `<li><a href="#${u.m.id}${u.tab ? "-" + u.tab : ""}">M${u.m.n} · ${esc(u.kind)}</a> <span class="muted">${esc(u.text)}${u.text.length >= 150 ? "…" : ""}</span></li>`).join("")}</ul>${used.length > 12 ? `<p class="muted" style="font-size:.85rem">and ${used.length - 12} more.</p>` : ""}</section>` : "";
    const v = b.verify || {};
    const pr = (nd) => nd ? `pp. ${esc(b.pages[nd.i].label)}–${esc(b.pages[nd.end].label)} · ${nd.end - nd.i + 1} page${nd.end > nd.i ? "s" : ""}` : "";
    const xrow = (r, head, sub) => `<div class="bk-xg"><p class="bk-xh">${head}${sub ? `<span>${sub}</span>` : ""}</p><div class="bk-xb"><button type="button" data-x="pdf" data-r="${r}">PDF</button><button type="button" data-x="png" data-r="${r}">${r === "page" ? "PNG" : "PNG (.zip)"}</button><button type="button" data-x="print" data-r="${r}" title="Opens the print dialog: choose Save as PDF for selectable text">Print / Save as PDF</button></div></div>`;
    const marked = !!st.m[i];
    view.innerHTML = `<div class="bkv">
      <aside class="bk-side"><details class="bk-tocwrap" ${window.matchMedia("(min-width: 980px)").matches ? "open" : ""}><summary>Contents</summary>
        <div class="tr-head">
          <div class="tr-sum"><span>${readN} of ${n} pages read</span><span class="mono">${Math.round(readN / n * 100)}%</span></div>
          <div class="bk-meter"><i style="width:${(readN / n * 100).toFixed(1)}%"></i></div>
          <input class="tr-filter" id="bktf" type="search" placeholder="Filter section titles" value="${esc(bkTocQ)}" aria-label="Filter the contents by section title" autocomplete="off">
          <div class="tr-tools"><button type="button" data-all="open">Expand all</button><button type="button" data-all="close">Collapse all</button><button type="button" data-all="here">Show current</button></div>
        </div>
        <nav class="tr-nav" id="bktree" aria-label="Report contents">${bkTreeHTML(i)}</nav>
      </details><div class="tr-menu" id="bkrm" hidden></div></aside>
      <div class="bk-main">
        <p class="eyebrow">The report · ${esc(b.title)}</p>
        <div class="bk-bar-top">
          <a class="btn ghost" ${i > 0 ? `href="${bkHref(i - 1)}"` : `aria-disabled="true"`} title="Previous page (←)">‹ Prev</a>
          <form class="bk-go" id="bkgo"><label for="bkpg" class="muted">Page</label><input id="bkpg" value="${esc(p.label)}" autocomplete="off" inputmode="text" aria-label="Go to report page (number or roman numeral)"><span class="muted mono">PDF ${i + 1}/${n}</span></form>
          <a class="btn ghost" ${i < n - 1 ? `href="${bkHref(i + 1)}"` : `aria-disabled="true"`} title="Next page (→)">Next ›</a>
          <button type="button" class="btn ghost bk-mark" id="bkmark" aria-pressed="${marked}" title="${marked ? "Remove the bookmark on this page" : "Bookmark this page"}">${marked ? "★" : "☆"}<span> ${marked ? "Bookmarked" : "Bookmark"}</span></button>
          <details class="bk-exp" id="bkexp"><summary class="btn ghost">Export ▾</summary><div class="bk-exp-menu">
            ${xrow("page", `This page`, esc(bkLab(p.label)))}
            ${secN && secN !== chN ? xrow("section", `This section: ${esc(secN.t)}`, pr(secN)) : ""}
            ${chN ? xrow("chapter", `${secN === chN ? "This section" : "This chapter"}: ${esc(chN.t)}`, pr(chN)) : ""}
            <p class="bk-xnote">PDF and PNG are images of the pages as set here (8.5 in wide). <b>Print / Save as PDF</b> opens the print dialog; choose "Save as PDF" for a PDF whose text you can select and search.</p>
          </div></details>
          <form class="bk-find" id="bkfind"><input id="bkq" type="search" placeholder="Search the full report" value="${esc(bkQuery)}" aria-label="Search the full report"></form>
        </div>
        <div id="bkres"></div>
        ${pageArticle(i)}
        ${usedHtml}
        <p class="muted" style="font-size:.82rem">Text from the PDF's own text layer, word for word, page by page${v.pages ? ` (checked: ${v.pages} pages, ${Number(v.words).toLocaleString()} words${v.failing && v.failing.length ? `; ${v.failing.length} pages flagged` : ", no differences"})` : ""}. Figures, photographs and tables are images of the page, with their words listed under them.</p>
      </div></div>`;
    view.querySelectorAll(".bk-page a.bk[data-i]").forEach(a => { a.href = bkHref(+a.dataset.i); });
    // ---- page tools ----
    view.querySelector("#bkgo").addEventListener("submit", e => { e.preventDefault(); const val = view.querySelector("#bkpg").value.trim().toLowerCase(); const j = b.byLabel[val]; if (j != null) location.hash = bkHref(j); else { const pdf = parseInt(val.replace(/^pdf\s*/, ""), 10); if (/^pdf/.test(val) && pdf >= 1 && pdf <= n) location.hash = bkHref(pdf - 1); else toast(`No page "${val}". Use a report page number (1-575), a roman numeral (i-xxxi) or "pdf 58".`); } });
    view.querySelector("#bkmark").onclick = () => { if (st.m[i]) delete st.m[i]; else st.m[i] = 1; save(); vBook(arg); toast(st.m[i] ? "Bookmarked. Find it at the top of the contents." : "Bookmark removed."); };
    const exp = view.querySelector("#bkexp");
    exp.addEventListener("click", e => { const x = e.target.closest("[data-x]"); if (!x) return; exp.open = false; const r = rangeOf(x.dataset.r, i); runExport(x.dataset.x, r.from, r.to, r.title); });
    const res = view.querySelector("#bkres");
    const runFind = () => {
      const q = view.querySelector("#bkq").value.trim(); bkQuery = q;
      if (q.length < 2) { res.innerHTML = ""; return; }
      const hits = bkSearch(q);
      res.innerHTML = `<section class="panel bk-hits"><p class="eyebrow">${hits.length ? `"${esc(q)}" appears on ${hits.length} page${hits.length > 1 ? "s" : ""}` : `No page contains "${esc(q)}"`} <button class="btn ghost" id="bkclear" type="button" style="margin-left:8px;padding:2px 10px">Clear</button></p>${hits.slice(0, 80).map(h => `<a class="bk-hit" href="${bkHref(h.i)}"><span class="mono">${esc(bkLab(b.pages[h.i].label))}${h.n > 1 ? ` · ${h.n}×` : ""}</span> ${esc(h.snip)}</a>`).join("")}${hits.length > 80 ? `<p class="muted">Showing the first 80 pages.</p>` : ""}</section>`;
      res.querySelector("#bkclear").onclick = () => { bkQuery = ""; view.querySelector("#bkq").value = ""; res.innerHTML = ""; vBook(arg); };
    };
    view.querySelector("#bkfind").addEventListener("submit", e => { e.preventDefault(); runFind(); });
    if (bkQuery) bkHighlight(view.querySelector(".bk-page"), bkQuery);
    // ---- contents tree ----
    const side = view.querySelector(".bk-side"), tree = view.querySelector("#bktree"), menu = view.querySelector("#bkrm");
    const rerender = focusSel => { tree.innerHTML = bkTreeHTML(i); if (focusSel) { const el = tree.querySelector(focusSel); if (el) el.focus(); } };
    const showCurrent = () => { const on = tree.querySelector(".tr-it.cur > .tr-row"); if (on) { const top = on.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop; if (top < side.scrollTop + 40 || top > side.scrollTop + side.clientHeight - 60) side.scrollTop = top - side.clientHeight / 3; } };
    if (sideScroll != null) side.scrollTop = sideScroll;
    showCurrent();
    view.querySelector("#bktf").addEventListener("input", e => { bkTocQ = e.target.value; rerender(); });
    const closeMenu = () => { menu.hidden = true; menu.innerHTML = ""; };
    side.addEventListener("click", e => {
      const tog = e.target.closest("[data-tog]");
      if (tog) { e.preventDefault(); const k = +tog.dataset.tog; if (bkOpen.has(k)) bkOpen.delete(k); else bkOpen.add(k); rerender(`[data-tog="${k}"]`); return; }
      const all = e.target.closest("[data-all]");
      if (all) {
        const T = bkTree();
        if (all.dataset.all === "open") T.nodes.forEach(nd => nd.kids.length && bkOpen.add(nd.k));
        else if (all.dataset.all === "close") bkOpen.clear();
        else { bkOpen.clear(); bkTocQ = ""; view.querySelector("#bktf").value = ""; }
        rerender(); showCurrent(); return;
      }
      const un = e.target.closest("[data-unmark]");
      if (un) { delete st.m[+un.dataset.unmark]; save(); if (+un.dataset.unmark === i) vBook(arg); else rerender(); return; }
      const more = e.target.closest("[data-more]");
      if (more) {
        const nd = bkTree().nodes[+more.dataset.more];
        menu.innerHTML = `<p class="tr-mh">${esc(nd.t)}<span>${pr(nd)}</span></p>
          <a href="${bkHref(nd.i)}" data-close>Open the first page</a>
          <button type="button" data-mx="pdf" data-k="${nd.k}">Export as PDF</button>
          <button type="button" data-mx="png" data-k="${nd.k}">Export as PNG${nd.end > nd.i ? " images (.zip)" : ""}</button>
          <button type="button" data-mx="print" data-k="${nd.k}">Print / Save as PDF</button>`;
        menu.hidden = false;
        const rr = more.getBoundingClientRect(), sr = side.getBoundingClientRect();
        menu.style.top = (rr.bottom - sr.top + side.scrollTop + 4) + "px";
        menu.querySelector("button, a").focus();
        return;
      }
      const mx = e.target.closest("[data-mx]");
      if (mx) { const nd = bkTree().nodes[+mx.dataset.k]; closeMenu(); runExport(mx.dataset.mx, nd.i, nd.end, nd.t); return; }
      if (e.target.closest("[data-close]")) closeMenu();
      if (!e.target.closest("#bkrm")) closeMenu();
    });
    side.addEventListener("keydown", e => {
      if (e.key === "Escape" && !menu.hidden) { closeMenu(); return; }
      const a = e.target.closest(".tr-a"); if (!a) return;
      const links = [...tree.querySelectorAll(".tr-a")], at = links.indexOf(a), k = +a.dataset.k, nd = bkTree().nodes[k];
      const focusAt = idx => { const t = links[Math.max(0, Math.min(links.length - 1, idx))]; links.forEach(l => l.tabIndex = -1); t.tabIndex = 0; t.focus(); };
      if (e.key === "ArrowDown") { e.preventDefault(); focusAt(at + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); focusAt(at - 1); }
      else if (e.key === "Home") { e.preventDefault(); focusAt(0); }
      else if (e.key === "End") { e.preventDefault(); focusAt(links.length - 1); }
      else if (e.key === "ArrowRight" && nd.kids.length) { e.preventDefault(); if (!bkOpen.has(k)) { bkOpen.add(k); rerender(`.tr-a[data-k="${k}"]`); } else focusAt(at + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); if (bkOpen.has(k) && nd.kids.length) { bkOpen.delete(k); rerender(`.tr-a[data-k="${k}"]`); } else if (nd.parent && nd.parent.lvl > 1) { const pa = tree.querySelector(`.tr-a[data-k="${nd.parent.k}"]`); if (pa) { links.forEach(l => l.tabIndex = -1); pa.tabIndex = 0; pa.focus(); } } }
    });
    document.addEventListener("click", function off(e) { if (!view.contains(menu)) { document.removeEventListener("click", off); return; } if (!e.target.closest(".bk-side")) closeMenu(); if (!e.target.closest("#bkexp")) exp.open = false; });
  }
  document.addEventListener("keydown", e => {
    if (!/^#book/.test(location.hash) || e.altKey || e.ctrlKey || e.metaKey || /input|textarea|select/i.test((e.target || {}).tagName || "") || (e.target.closest && e.target.closest(".bk-side, .bk-exp"))) return;
    const b = book(); if (!b) return;
    const arg = location.hash.slice(6); const i = /^i\d+$/.test(arg) ? +arg.slice(1) : b.byLabel[decodeURIComponent(arg || "1").toLowerCase()];
    if (i == null) return;
    if (e.key === "ArrowRight" && i < b.pages.length - 1) location.hash = `#book-${encodeURIComponent(b.pages[i + 1].label)}`;
    if (e.key === "ArrowLeft" && i > 0) location.hash = `#book-${encodeURIComponent(b.pages[i - 1].label)}`;
  });

  /* ---------- router ---------- */
  function route() {
    const h = (location.hash || "#home").slice(1);
    if (!S.ack && h !== "memorial") { renderNav("home"); vGate(); return; }
    renderNav(h);
    const [base, tab] = h.split("-");
    window.scrollTo(0, 0);
    if (/^m\d$/.test(base)) return vModule(base, tab);
    if (base === "book") return vBook(h.slice(5));
    ({ home: vHome, start: vStart, learn: vLearn, review: vReview, exam: vExam, plan: vPlan, beyond: vBeyond, memorial: vMemorial, method: vMethod, sources: vSources }[base] || vHome)();
  }
  // checklist persistence (delegated)
  view.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.ck; if (k) { S.notes[k] = e.target.checked; save(); } });
  window.addEventListener("hashchange", route);
  route();
})();
