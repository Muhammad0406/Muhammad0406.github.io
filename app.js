/* My Daily Timetable — app logic
   Sections: config · helpers · storage · rendering · actions · backup · init */
(() => {
  'use strict';

  /* ---------------------------------------------------------- config */
  const STORE_KEY = 'myDailyTimetable.v1';
  const VIEW_KEY = 'myDailyTimetable.view';
  const SCHEMA_VERSION = 1;

  // Logo options for the picker. Chibi hero icons (hero-*) are generated in heroes.js.
  // To add one: add a spec in heroes.js and an entry here.
  const LOGOS = [
    { type: 'ultraman',  label: 'Ultraman Hero',    short: 'Hero',     sym: 'hero-ultraman' },
    { type: 'gym',       label: 'Gym / Training',   short: 'Gym',      sym: 'hero-gym' },
    { type: 'class',     label: 'Class / School',   short: 'Class',    sym: 'hero-class' },
    { type: 'code',      label: 'Code / Sprint',    short: 'Code',     sym: 'hero-code' },
    { type: 'gaming',    label: 'Gaming',           short: 'Gaming',   sym: 'hero-gaming' },
    { type: 'meal',      label: 'Lunch / Meal',     short: 'Meal',     sym: 'hero-meal' },
    { type: 'football',  label: 'Football / Match', short: 'Football', sym: 'hero-football' },
    { type: 'run',       label: 'Run / Cardio',     short: 'Run',      sym: 'hero-run' },
    { type: 'meeting',   label: 'Meeting / Call',   short: 'Meeting',  sym: 'hero-meeting' },
    { type: 'read',      label: 'Reading / Review', short: 'Reading',  sym: 'hero-read' },
    { type: 'revision',  label: 'Revision / Study', short: 'Revision', sym: 'hero-revision' },
    { type: 'rest',      label: 'Sleep / Rest',     short: 'Rest',     sym: 'hero-rest' }
  ];
  const LOGO_BY_TYPE = Object.fromEntries(LOGOS.map((l) => [l.type, l]));
  // Old icon names from earlier versions / backups are mapped to their replacements.
  const LEGACY_LOGOS = { work: 'class', tactics: 'gaming', mu: 'ultraman', create: 'revision' };
  const resolveLogo = (t) => (LOGO_BY_TYPE[t] ? t : LEGACY_LOGOS[t] || 'ultraman');
  const DEFAULT_GOAL = 5;

  /* --------------------------------------------------------- helpers */
  const $ = (sel, root = document) => root.querySelector(sel);
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const weekStart = (d) => { const x = new Date(d); x.setDate(x.getDate() - x.getDay()); x.setHours(0, 0, 0, 0); return x; };   // weeks start on Sunday
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(fromISO(s).getTime());
  const isTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Squad numbers: on the date that matches a shirt number (1 to 31) the weekday name is replaced by that
  // player's name, arched like a jersey print. Dates with no player keep the weekday. Edit this list freely.
  const SQUAD = {
    1: 'LAMMENS', 2: 'DALOT', 3: 'MAZRAOUI', 4: 'DE LIGT', 5: 'MAGUIRE', 6: 'MARTINEZ', 7: 'RONALDO',
    8: 'FERNANDES', 9: 'RASHFORD', 10: 'CUNHA', 11: 'ZIRKZEE', 12: 'DARLOW', 13: 'DORGU', 14: 'ERIKSEN',
    15: 'YORO', 16: 'AMAD', 17: 'SANTOS', 18: 'TIELEMANS', 19: 'MBEUMO', 20: 'BALEBA', 21: 'CAVANI',
    22: 'HEATON', 23: 'SHAW', 24: 'ONANA', 25: 'UGARTE', 26: 'HEAVEN', 27: 'THOMPSON', 28: 'PELLISTRI',
    29: 'WAN-BISSAKA', 30: 'SESKO', 31: 'LACEY'
  };
  const squadName = (d) => SQUAD[d.getDate()] || null;
  const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  // Arched name; long names get a smaller font so they stay inside the day cell.
  const nameSvg = (name) => {
    const fs = Math.min(10, Math.max(6.2, 37 / (name.length * 0.56))).toFixed(1);
    return `<svg class="ron-name" viewBox="0 0 44 14" aria-hidden="true"><text style="font-size:${fs}px"><textPath href="#dayArc" startOffset="50%" text-anchor="middle">${name}</textPath></text></svg>`;
  };
  const fmt12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
  const nowMinutes = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const fmtDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
  const fmtWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
  const fmtWeekdayLong = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
  const fmtMonthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });

  /* ------------------------------------------------------ empty start */
  // The app starts clean: no dummy blocks. (seeded = untouched, so a cloud account wins over it on first sign-in.)
  function emptyData() {
    return { dailyGoal: DEFAULT_GOAL, blocks: [], deleted: [], goalUpdatedAt: 0, seeded: true };
  }
  /* --------------------------------------------------------- storage */
  // Validates untrusted data (localStorage or an imported file). Returns null when unusable.
  function normalize(raw) {
    const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.blocks) ? raw.blocks : null;
    if (!list) return null;
    const seen = new Set();
    const blocks = [];
    let skipped = 0;
    for (const b of list) {
      const title = b && typeof b.title === 'string' ? b.title.trim().slice(0, 60) : '';
      if (!title || !isDate(b.date) || !isTime(b.start) || !isTime(b.end) || toMin(b.end) <= toMin(b.start)) { skipped++; continue; }
      let id = typeof b.id === 'string' && b.id ? b.id : uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      // repeat = weekdays (0 = Sunday ... 6 = Saturday). Repeating blocks track completion per date.
      const dates = (v) => (Array.isArray(v) ? [...new Set(v.filter(isDate))] : []);
      const repeat = Array.isArray(b.repeat) ? [...new Set(b.repeat.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [];
      blocks.push({
        id, title, date: b.date, start: b.start, end: b.end,
        logoType: resolveLogo(b.logoType),
        done: repeat.length ? false : b.done === true,
        repeat,
        doneDates: repeat.length ? dates(b.doneDates) : [],
        skipDates: repeat.length ? dates(b.skipDates) : [],
        updatedAt: Number.isFinite(b.updatedAt) ? b.updatedAt : Date.now()
      });
    }
    const goal = Number.isInteger(raw && raw.dailyGoal) ? Math.min(20, Math.max(1, raw.dailyGoal)) : DEFAULT_GOAL;
    const deleted = raw && Array.isArray(raw.deleted)
      ? raw.deleted.filter((x) => x && typeof x.id === 'string' && Number.isFinite(x.updatedAt)).map((x) => ({ id: x.id, updatedAt: x.updatedAt }))
      : [];
    const goalUpdatedAt = Number.isFinite(raw && raw.goalUpdatedAt) ? raw.goalUpdatedAt : 0;
    return { data: { dailyGoal: goal, blocks, deleted, goalUpdatedAt, seeded: !!(raw && raw.seeded === true) }, skipped };
  }

  function load() {
    try {
      const txt = localStorage.getItem(STORE_KEY);
      if (txt !== null) {
        const res = normalize(JSON.parse(txt));
        if (res) {
          // older versions seeded demo blocks: if they were never touched (seeded flag still true), wipe them
          if (res.data.seeded && res.data.blocks.length) { const clean = emptyData(); persist(clean); return clean; }
          return res.data;
        }
      }
    } catch (e) { /* fall through to a clean start */ }
    const fresh = emptyData();
    persist(fresh);
    return fresh;
  }

  function persist(data) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ version: SCHEMA_VERSION, ...data }));
      return true;
    } catch (e) {
      toast('Could not save: browser storage is full or blocked.');
      return false;
    }
  }

  /* ----------------------------------------------------------- state */
  let state;                       // assigned in init (after the DOM refs exist, so toast() is safe)
  let selected = toISO(new Date());
  let editingId = null;
  let installPrompt = null;

  let sync = { schedule() {} };     // replaced by the real engine in init
  const save = () => { state.seeded = false; const ok = persist(state); sync.schedule(); return ok; };
  // Replace everything (import / reset): removed blocks become tombstones so other devices drop them too.
  function replaceState(next) {
    const now = Date.now();
    const keep = new Set(next.blocks.map((b) => b.id));
    const tombs = [...(state.deleted || []).filter((x) => !keep.has(x.id)), ...state.blocks.filter((b) => !keep.has(b.id)).map((b) => ({ id: b.id, updatedAt: now }))];
    next.blocks.forEach((b) => { b.updatedAt = now; });
    state = { ...next, deleted: tombs, goalUpdatedAt: now, seeded: false };
  }
  const todayISO = () => toISO(new Date());
  // A block either happens once (b.date) or repeats on chosen weekdays from b.date onwards.
  const isRepeating = (b) => Array.isArray(b.repeat) && b.repeat.length > 0;
  const occursOn = (b, iso) => (isRepeating(b)
    ? iso >= b.date && b.repeat.includes(fromISO(iso).getDay()) && !(b.skipDates || []).includes(iso)
    : b.date === iso);
  const isDoneOn = (b, iso) => (isRepeating(b) ? (b.doneDates || []).includes(iso) : b.done === true);
  // The day's blocks as plain "instances": date/done are specific to that day, `repeats` flags a series.
  const blocksFor = (iso) => state.blocks
    .filter((b) => occursOn(b, iso))
    .map((b) => ({ ...b, date: iso, done: isDoneOn(b, iso), repeats: isRepeating(b) }))
    .sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end));

  // Status + progress for one block: done > time-based (today only).
  function statusOf(b) {
    const today = todayISO();
    const now = nowMinutes();
    const s = toMin(b.start), e = toMin(b.end);
    if (b.done) return { key: 'done', label: 'Done', pct: 100 };
    if (b.date === today) {
      if (now >= s && now < e) return { key: 'now', label: 'Now', pct: Math.round(((now - s) / (e - s)) * 100) };
      if (now >= e) return { key: 'missed', label: 'Missed', pct: 0 };
      return { key: 'upcoming', label: 'Upcoming', pct: 0 };
    }
    if (b.date < today) return { key: 'missed', label: 'Missed', pct: 0 };
    return { key: 'upcoming', label: 'Upcoming', pct: 0 };
  }

  /* ------------------------------------------------------- rendering */
  const els = {
    days: $('#weekDays'), chipBtn: $('#chipBtn'), chipName: $('#chipName'), chipDay: $('#chipDay'), chipMonth: $('#chipMonth'), eyebrow: $('#eyebrow'),
    sectionTitle: $('#sectionTitle'), dayCount: $('#dayCount'), list: $('#list'), scroll: $('#scroll'), clock: $('#clock'),
    goalRing: $('#goalRing'), doneRing: $('#doneRing'), goalPct: $('#goalPct'), donePct: $('#donePct'),
    goalValue: $('#goalValue'), doneText: $('#doneText'),
    blockSheet: $('#blockSheet'), form: $('#blockForm'), sheetTitle: $('#blockSheetTitle'),
    logoGrid: $('#logoGrid'), logoCaption: $('#logoCaption'), formError: $('#formError'),
    menuSheet: $('#menuSheet'), accountSheet: $('#accountSheet'), deleteSheet: $('#deleteSheet'), deleteText: $('#deleteText'),
    formDelete: $('#formDelete'), repeatChips: $('#repeatChips'), repeatHint: $('#repeatHint'), dateLabel: $('#dateLabel'),
    importFile: $('#importFile'), installBtn: $('#installBtn'),
    viewLabel: $('#viewLabel'), toast: $('#toast'), toastText: $('#toastText'), toastAction: $('#toastAction')
  };

  const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

  // Logo/icon in a rounded tile. Tile colour comes from the card state (see CSS); badges are the supplied artwork.
  function logoTile(type, extra = '') {
    const l = LOGO_BY_TYPE[resolveLogo(type)];
    return `<span class="task-icon task-icon--badge ${extra}" role="img" aria-label="${esc(l.label)}">${icon(l.sym)}</span>`;
  }

  function renderWeek() {
    const sel = fromISO(selected);
    const ws = weekStart(sel);
    const today = todayISO();
    els.days.innerHTML = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(ws, i), iso = toISO(d);
      const cls = ['day', iso === selected && 'active', iso === today && 'is-today', state.blocks.some((b) => occursOn(b, iso)) && 'has-items'].filter(Boolean).join(' ');
      // on the 7th of any month the weekday name becomes RONALDO, arched like a jersey print
      const nm = squadName(d);
      return `<button type="button" class="${cls}${nm ? ' has-name' : ''}" role="tab" data-date="${iso}" aria-selected="${iso === selected}"
        ${iso === selected ? 'aria-current="date"' : ''} aria-label="${esc(fmtDay.format(d))}${nm ? `, ${titleCase(nm)}` : ''}${iso === today ? ', today' : ''}">
        ${nm ? nameSvg(nm) : `<span>${fmtWeekday.format(d).toUpperCase()}</span>`}<b>${d.getDate()}</b></button>`;
    }).join('');
    // arrow labels follow what they will do from the selected day
    $('#prevDay').setAttribute('aria-label', sel.getDay() === 0 ? 'Previous day' : 'Previous week');
    $('#nextDay').setAttribute('aria-label', sel.getDay() === 6 ? 'Next day' : 'Next week');
    const selName = squadName(sel);
    els.chipName.innerHTML = selName ? nameSvg(selName) : '';
    els.chipDay.textContent = sel.getDate();
    els.chipMonth.textContent = fmtMonthYear.format(sel).toUpperCase();
    // only on the 7th: the club-legend celebration after "MATCHDAY MINDSET"
    const suiii = sel.getDate() === 7 ? ' <span class="eyebrow__suiii">· SUUUIIIIII</span>' : '';
    els.eyebrow.classList.toggle('has-suiii', !!suiii);
    els.eyebrow.innerHTML = `${fmtWeekdayLong.format(sel).toUpperCase()}<span class="eyebrow__sub"> · MATCHDAY MINDSET</span>${suiii}`;
  }

  function cardHTML(b) {
    const st = statusOf(b);
    // a text label as well as colour, so status never depends on colour alone
    const chip = ['now', 'missed', 'done'].includes(st.key) ? `<span class="chip">${st.label}</span>` : '';
    const repeatBadge = b.repeats ? `<span class="repeat-badge" role="img" aria-label="Repeats" title="Repeats">${icon('ui-repeat')}</span>` : '';
    return `<div class="task-wrap" data-dir="">
      <div class="swipe-hint swipe-hint--done" aria-hidden="true">${b.done ? 'UNDO' : 'DONE'}</div>
      <div class="swipe-hint swipe-hint--del" aria-hidden="true">DELETE</div>
    <article class="task is-${st.key}" data-id="${b.id}">
      ${logoTile(b.logoType)}
      <div class="task-main">
        <div class="time-row">
          <span class="time">${fmt12(b.start)} – ${fmt12(b.end)}</span>${repeatBadge}${chip}
          <span class="task-actions">
            <button type="button" data-act="edit" aria-label="Edit ${esc(b.title)}">${icon('ui-edit')}</button>
          </span>
        </div>
        <h3>${esc(b.title)}</h3>
        <div class="progress-row">
          <div class="progress-line" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${st.pct}" aria-label="Progress"><i style="width:${st.pct}%"></i></div>
          <span class="percent">${st.pct}%</span>
        </div>
      </div>
      <button type="button" class="task-check" data-act="toggle" aria-pressed="${b.done}"
        aria-label="${b.done ? 'Mark not done' : 'Mark done'}: ${esc(b.title)}"><span aria-hidden="true"></span></button>
    </article>
    </div>`;
  }

  // Cards slide in only when the visible day changes (not on every toggle/edit re-render).
  function playEnter() {
    els.list.classList.remove('enter');
    void els.list.offsetWidth;
    els.list.classList.add('enter');
  }

  function renderList() {
    els.list.classList.remove('enter');
    const items = blocksFor(selected);
    const isToday = selected === todayISO();
    // always the real weekday here, so you can tell the day even when the strip shows a player's name
    const dayName = fmtWeekdayLong.format(fromISO(selected));
    els.sectionTitle.textContent = isToday ? "Today's Schedule" : `${dayName}'s Schedule`;
    els.dayCount.textContent = items.length ? `${pad(items.length)} ${items.length === 1 ? 'ACTIVITY' : 'ACTIVITIES'}` : '';
    if (!items.length) {
      const prev = blocksFor(toISO(addDays(fromISO(selected), -1))).filter((b) => !b.repeats);
      els.list.innerHTML = `<div class="empty"><strong>Nothing planned yet</strong>
        <span>Tap the red + to add your first block.</span>
        ${prev.length ? '<div><button type="button" class="btn" data-act="copy-prev">Copy previous day</button></div>' : ''}</div>`;
      return;
    }
    els.list.innerHTML = items.map(cardHTML).join('');
  }

  function renderOverview() {
    const items = blocksFor(selected);
    const done = items.filter((b) => b.done).length;
    const goal = state.dailyGoal;
    const goalPct = Math.min(100, Math.round((done / goal) * 100));
    const donePct = items.length ? Math.round((done / items.length) * 100) : 0;
    els.goalRing.style.setProperty('--p', goalPct);
    els.doneRing.style.setProperty('--p', donePct);
    els.goalPct.textContent = `${goalPct}%`;
    els.donePct.textContent = `${done}/${items.length}`;
    els.goalRing.setAttribute('aria-label', `Daily goal: ${done} of ${goal} tasks`);
    els.doneRing.setAttribute('aria-label', `Completed tasks: ${done} of ${items.length}`);
    els.goalValue.textContent = goal;
    els.doneText.textContent = !items.length ? 'Add your first block'
      : done === items.length ? 'All done. Great work!'
      : done === 0 ? `${items.length} to go. Let's start`
      : `${done} down, ${items.length - done} to go`;
  }

  function renderClock() {
    const n = new Date();
    els.clock.textContent = `${n.getHours() % 12 || 12}:${pad(n.getMinutes())}`;
  }

  const renderAll = () => { renderWeek(); renderList(); renderOverview(); };

  /* ---------------------------------------------------------- toast */
  let toastTimer;
  function toast(msg, action) {
    clearTimeout(toastTimer);
    els.toastText.textContent = msg;
    els.toastAction.hidden = !action;
    els.toastAction.textContent = action ? action.label : '';
    els.toastAction.onclick = action ? () => { hideToast(); action.run(); } : null;
    els.toast.hidden = false;
    toastTimer = setTimeout(hideToast, action ? 6000 : 3500);
  }
  function hideToast() { els.toast.hidden = true; }

  /* --------------------------------------------------------- sheets */
  let lastFocus = null;
  function openSheet(sheet, focusEl) {
    lastFocus = document.activeElement;
    sheet.hidden = false;
    (focusEl || sheet.querySelector('button, input'))?.focus({ preventScroll: true });
  }
  function closeSheet(sheet) {
    sheet.hidden = true;
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  const SHEETS = [els.blockSheet, els.menuSheet, els.accountSheet, els.deleteSheet];
  SHEETS.forEach((sheet) => {
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet || e.target.closest('[data-close]')) closeSheet(sheet);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    SHEETS.forEach((s) => { if (!s.hidden) closeSheet(s); });
  });

  /* ------------------------------------------------ add / edit block */
  function buildLogoGrid() {
    els.logoGrid.innerHTML = LOGOS.map((l) => `
      <label class="logo-opt" title="${esc(l.label)}">
        <input type="radio" name="logoType" value="${l.type}" aria-label="${esc(l.label)}">
        <span class="logo-opt__box">${logoTile(l.type).replace(' role="img"', '').replace(/ aria-label="[^"]*"/, '')}<span>${esc(l.short)}</span></span>
      </label>`).join('');
  }

  function setLogo(type) {
    const input = els.form.querySelector(`input[name="logoType"][value="${type}"]`) || els.form.querySelector('input[name="logoType"]');
    input.checked = true;
    els.logoCaption.textContent = (LOGO_BY_TYPE[input.value] || {}).label;
  }
  els.logoGrid.addEventListener('change', (e) => {
    if (e.target.name === 'logoType') els.logoCaption.textContent = LOGO_BY_TYPE[e.target.value].label;
  });

  function suggestStart() {
    const items = blocksFor(selected);
    if (items.length) return items[items.length - 1].end;
    return selected === todayISO() ? `${pad(Math.min(22, new Date().getHours() + 1))}:00` : '09:00';
  }
  const addMinutes = (t, m) => { const v = Math.min(23 * 60 + 59, toMin(t) + m); return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };

  /* ----- repeat chips (Sun..Sat) ----- */
  const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function buildRepeatChips() {
    els.repeatChips.innerHTML = DAY_INITIALS.map((c, i) =>
      `<button type="button" class="rep-chip" data-day="${i}" aria-pressed="false" aria-label="${DAY_NAMES[i]}">${c}</button>`).join('');
  }
  const getRepeat = () => [...els.repeatChips.querySelectorAll('[aria-pressed="true"]')].map((b) => Number(b.dataset.day));
  function setRepeat(days) {
    els.repeatChips.querySelectorAll('.rep-chip').forEach((b) => b.setAttribute('aria-pressed', String(days.includes(Number(b.dataset.day)))));
    const d = getRepeat();
    els.repeatHint.textContent = !d.length ? 'Does not repeat'
      : d.length === 7 ? 'Repeats every day'
      : d.join() === '1,2,3,4,5' ? 'Repeats every weekday (Mon to Fri)'
      : `Repeats every ${d.map((n) => DAY_NAMES[n].slice(0, 3)).join(', ')}`;
    els.dateLabel.textContent = d.length ? 'Starts on' : 'Date';
  }
  els.repeatChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.rep-chip');
    if (!chip) return;
    const d = new Set(getRepeat());
    const n = Number(chip.dataset.day);
    d.has(n) ? d.delete(n) : d.add(n);
    setRepeat([...d]);
  });
  $('#repeatPresets').addEventListener('click', (e) => {
    const p = e.target.closest('[data-preset]');
    if (!p) return;
    setRepeat(p.dataset.preset === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : p.dataset.preset === 'weekdays' ? [1, 2, 3, 4, 5] : []);
  });

  function openBlockSheet(block) {
    editingId = block ? block.id : null;
    els.sheetTitle.textContent = block ? 'Edit block' : 'New block';
    els.formError.hidden = true;
    els.formDelete.hidden = !block;      // delete lives in the edit sheet (and by swiping a card left)
    const f = els.form.elements;
    if (block) {
      f.title.value = block.title; f.start.value = block.start; f.end.value = block.end; f.date.value = block.date;
      setLogo(block.logoType);
      setRepeat(block.repeat || []);
    } else {
      const start = suggestStart();
      f.title.value = ''; f.start.value = start; f.end.value = addMinutes(start, 60); f.date.value = selected;
      setLogo('class');
      setRepeat([]);
    }
    openSheet(els.blockSheet, f.title);
  }

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = els.form.elements;
    const title = f.title.value.trim();
    const fail = (msg, field) => { els.formError.textContent = msg; els.formError.hidden = false; field.focus(); };
    if (!title) return fail('Please enter an activity name.', f.title);
    if (!isTime(f.start.value) || !isTime(f.end.value)) return fail('Please set a start and end time.', f.start);
    if (toMin(f.end.value) <= toMin(f.start.value)) return fail('End time must be after the start time.', f.end);
    if (!isDate(f.date.value)) return fail('Please pick a date.', f.date);
    const logoType = (els.form.querySelector('input[name="logoType"]:checked') || {}).value || 'class';
    const repeat = getRepeat();
    const values = { title, start: f.start.value, end: f.end.value, date: f.date.value, logoType, repeat };
    let saved;
    if (editingId) {
      saved = state.blocks.find((x) => x.id === editingId);
      if (saved) {
        Object.assign(saved, values, { updatedAt: Date.now() });
        if (repeat.length) { saved.done = false; saved.doneDates = saved.doneDates || []; saved.skipDates = saved.skipDates || []; }
        else { saved.doneDates = []; saved.skipDates = []; }
      }
    } else {
      saved = { id: uid(), done: false, doneDates: [], skipDates: [], updatedAt: Date.now(), ...values };
      state.blocks.push(saved);
    }
    save();
    // stay on the current day if the block still shows there, otherwise jump to where it starts
    if (!saved || !occursOn(saved, selected)) selected = values.date;
    closeSheet(els.blockSheet);
    renderAll();
    toast(editingId ? 'Block updated' : repeat.length ? 'Repeating block added' : 'Block added');
  });

  /* --------------------------------------------------------- actions */
  els.list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'copy-prev') return copyPreviousDay();
    const card = btn.closest('.task');
    const b = card && state.blocks.find((x) => x.id === card.dataset.id);
    if (!b) return;
    if (btn.dataset.act === 'toggle') toggleBlock(b, selected);
    else if (btn.dataset.act === 'edit') openBlockSheet(b);
    else if (btn.dataset.act === 'delete') requestDelete(b, selected);
  });

  // Done state: a single block has b.done, a repeating one remembers each finished date.
  function toggleBlock(b, date) {
    if (isRepeating(b)) {
      const s = new Set(b.doneDates || []);
      s.has(date) ? s.delete(date) : s.add(date);
      b.doneDates = [...s];
    } else {
      b.done = !b.done;
    }
    b.updatedAt = Date.now();
    save(); renderAll();
  }

  els.formDelete.addEventListener('click', () => {
    const b = state.blocks.find((x) => x.id === editingId);
    if (!b) return;
    closeSheet(els.blockSheet);
    requestDelete(b, selected);
  });

  let pendingDelete = null;
  function requestDelete(b, date) {
    if (!isRepeating(b)) return deleteBlock(b);
    pendingDelete = { b, date };
    els.deleteText.textContent = `"${b.title}" repeats. Delete only ${fmtDay.format(fromISO(date))}, or every repeat?`;
    openSheet(els.deleteSheet, els.deleteSheet.querySelector('[data-del="day"]'));
  }
  els.deleteSheet.addEventListener('click', (e) => {
    const choice = e.target.closest('[data-del]');
    if (!choice || !pendingDelete) return;
    const { b, date } = pendingDelete;
    pendingDelete = null;
    closeSheet(els.deleteSheet);
    if (choice.dataset.del === 'all') deleteBlock(b); else skipOccurrence(b, date);
  });

  function deleteBlock(b) {
    const index = state.blocks.indexOf(b);
    state.blocks.splice(index, 1);
    state.deleted.push({ id: b.id, updatedAt: Date.now() });      // tombstone so the delete reaches other devices
    save(); renderAll();
    toast(`Deleted "${b.title}"`, {
      label: 'UNDO',
      run: () => {
        b.updatedAt = Date.now();                                  // newer than the tombstone, so it comes back everywhere
        state.deleted = state.deleted.filter((x) => x.id !== b.id);
        state.blocks.splice(Math.min(index, state.blocks.length), 0, b);
        save(); renderAll();
      }
    });
  }

  function skipOccurrence(b, date) {
    const prevSkip = [...(b.skipDates || [])], prevDone = [...(b.doneDates || [])];
    b.skipDates = [...prevSkip, date];
    b.doneDates = prevDone.filter((d) => d !== date);
    b.updatedAt = Date.now();
    save(); renderAll();
    toast(`Deleted this day of "${b.title}"`, { label: 'UNDO', run: () => { b.skipDates = prevSkip; b.doneDates = prevDone; b.updatedAt = Date.now(); save(); renderAll(); } });
  }

  function copyPreviousDay() {
    const prev = blocksFor(toISO(addDays(fromISO(selected), -1))).filter((b) => !b.repeats);
    prev.forEach((b) => state.blocks.push({
      id: uid(), title: b.title, start: b.start, end: b.end, logoType: b.logoType,
      date: selected, done: false, repeat: [], doneDates: [], skipDates: [], updatedAt: Date.now()
    }));
    save(); renderAll();
    toast(`Copied ${prev.length} block${prev.length === 1 ? '' : 's'}`);
  }

  els.days.addEventListener('click', (e) => {
    const d = e.target.closest('[data-date]');
    if (!d) return;
    selected = d.dataset.date;
    renderAll(); playEnter();
  });
  // The arrows jump a whole week (same weekday). Only at the edge of a week they step a single day:
  // "next" on Saturday goes to Sunday, "previous" on Sunday goes to Saturday, so you roll into the next week day by day.
  const shiftDays = (n) => { selected = toISO(addDays(fromISO(selected), n)); renderAll(); playEnter(); };
  const arrowStep = (dir) => {
    const dow = fromISO(selected).getDay();
    return dir > 0 ? (dow === 6 ? 1 : 7) : (dow === 0 ? -1 : -7);
  };
  $('#prevDay').addEventListener('click', () => shiftDays(arrowStep(-1)));
  $('#nextDay').addEventListener('click', () => shiftDays(arrowStep(1)));
  (function initStripSwipe() {
    let start = null, swiped = false;
    els.days.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; swiped = false; });
    els.days.addEventListener('pointerup', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 40) { swiped = true; shiftDays(dx < 0 ? 7 : -7); }
    });
    els.days.addEventListener('click', (e) => { if (swiped) { e.stopImmediatePropagation(); swiped = false; } }, true);   // a swipe is not a tap on a day
  })();
  els.chipBtn.addEventListener('click', () => { selected = todayISO(); renderAll(); playEnter(); });
  $('#addBtn').addEventListener('click', () => openBlockSheet(null));

  const setGoal = (n) => { state.dailyGoal = Math.min(20, Math.max(1, n)); state.goalUpdatedAt = Date.now(); save(); renderOverview(); };
  $('#goalMinus').addEventListener('click', () => setGoal(state.dailyGoal - 1));
  $('#goalPlus').addEventListener('click', () => setGoal(state.dailyGoal + 1));

  /* ---------------------------------------------------- menu / backup */
  $('#menuBtn').addEventListener('click', () => openSheet(els.menuSheet, $('#exportBtn')));

  $('#exportBtn').addEventListener('click', () => {
    const payload = { app: 'my-daily-timetable', version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), dailyGoal: state.dailyGoal, blocks: state.blocks };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `my-daily-timetable-${todayISO()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    closeSheet(els.menuSheet);
    toast('Backup downloaded');
  });

  $('#importBtn').addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', async () => {
    const file = els.importFile.files[0];
    els.importFile.value = '';
    if (!file) return;
    try {
      const res = normalize(JSON.parse(await file.text()));
      if (!res || !res.data.blocks.length) throw new Error('empty');
      if (!confirm(`Import ${res.data.blocks.length} block(s)? This replaces your current timetable.`)) return;
      replaceState(res.data);
      save(); closeSheet(els.menuSheet); renderAll();
      toast(res.skipped ? `Imported (${res.skipped} invalid block${res.skipped === 1 ? '' : 's'} skipped)` : 'Backup imported');
    } catch (err) {
      toast('That file is not a valid timetable backup.');
    }
  });

  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Clear everything? All your blocks will be erased (and on your other signed-in devices after they sync).')) return;
    replaceState(emptyData());
    selected = todayISO();
    save(); closeSheet(els.menuSheet); renderAll();
    toast('All cleared. Fresh start.');
  });

  function applyView(framed) {
    document.body.classList.toggle('framed', framed);
    els.viewLabel.firstChild.textContent = framed ? 'Switch to full-screen view' : 'Switch to framed phone view';
  }
  $('#viewBtn').addEventListener('click', () => {
    const framed = !document.body.classList.contains('framed');
    try { localStorage.setItem(VIEW_KEY, framed ? 'framed' : 'full'); } catch (e) { /* ignore */ }
    applyView(framed);
  });

  /* ------------------------------------------------------------- PWA */
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    els.installBtn.hidden = false;
  });
  els.installBtn.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    els.installBtn.hidden = true;
    closeSheet(els.menuSheet);
  });
  window.addEventListener('appinstalled', () => { els.installBtn.hidden = true; toast('App installed'); });

  // Keep this in sync with CACHE_VERSION in sw.js. Shown in the menu so you can tell which build is running.
  const APP_VERSION = 'v45';
  $('#appVersion').textContent = `Version ${APP_VERSION}${('serviceWorker' in navigator) ? '' : ' · offline mode unavailable'}`;

  if ('serviceWorker' in navigator) {
    let hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    // When a new service worker takes over, reload once so the page and its files match.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloading) { reloading = true; location.reload(); }
      hadController = true;
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      }).catch(() => { /* needs https or localhost */ });
    });
  }

  /* ------------------------------------------------------ account & sync */
  // Optional cloud sync + reminders (see sync.js and config.js). Hidden entirely until config.js has Supabase details.
  const acct = {
    btn: $('#accountBtn'), sub: $('#accountSub'), form: $('#authForm'), panel: $('#accountPanel'),
    email: $('#authEmail'), pass: $('#authPass'), error: $('#authError'), info: $('#authInfo'),
    signIn: $('#signInBtn'), signUp: $('#signUpBtn'), forgot: $('#forgotBtn'),
    who: $('#acctEmail'), status: $('#acctStatus'), syncNow: $('#syncNowBtn'),
    remindSeg: $('#remindSeg'), remindMsg: $('#remindMsg'), test: $('#testPushBtn'), signOut: $('#signOutBtn')
  };
  const ago = (t) => {
    const s = Math.round((Date.now() - t) / 1000);
    return s < 20 ? 'just now' : s < 90 ? 'a minute ago' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
  };
  function renderAccount(i) {
    const signedIn = !!i.user;
    acct.form.hidden = signedIn;
    acct.panel.hidden = !signedIn;
    acct.who.textContent = signedIn ? i.user.email : '';
    const line = i.syncing ? 'Syncing…' : i.error ? i.error : i.lastSync ? `Synced ${ago(i.lastSync)}` : 'Waiting to sync';
    acct.status.textContent = line;
    acct.status.classList.toggle('is-error', !!i.error && !i.syncing);
    acct.sub.textContent = signedIn ? `${i.user.email} · ${i.syncing ? 'syncing…' : i.error ? 'offline, will retry' : i.lastSync ? `synced ${ago(i.lastSync)}` : 'connecting…'}` : 'Sign in to sync across devices';
    acct.remindSeg.querySelectorAll('[data-min]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.min) === (i.remind && i.remind.minutes || 0))));
  }
  const showMsg = (el, text) => { el.textContent = text; el.hidden = !text; };

  function initSync() {
    const cfg = window.APP_CONFIG || {};
    if (!window.TimetableSync || !cfg.supabaseUrl || !cfg.supabaseAnonKey) return;      // not configured: stay local-only
    acct.btn.hidden = false;
    sync = window.TimetableSync.create({
      config: cfg,
      getState: () => state,
      commit: (changed) => { persist(state); if (changed) renderAll(); },
      onStatus: renderAccount,
      onSignedOut: () => {
        state = emptyData(); persist(state); selected = todayISO(); renderAll();
        toast('Signed out. This device is now empty.');
      }
    });
    acct.btn.addEventListener('click', () => { closeSheet(els.menuSheet); openSheet(els.accountSheet, acct.form.hidden ? acct.syncNow : acct.email); });

    const credentials = () => {
      const email = acct.email.value.trim(), password = acct.pass.value;
      showMsg(acct.error, ''); showMsg(acct.info, '');
      if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg(acct.error, 'Enter a valid email address.'); acct.email.focus(); return null; }
      return { email, password };
    };
    const busy = (on) => [acct.signIn, acct.signUp, acct.forgot].forEach((b) => { b.disabled = on; });
    acct.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const c = credentials(); if (!c) return;
      if (c.password.length < 6) { showMsg(acct.error, 'Password must be at least 6 characters.'); acct.pass.focus(); return; }
      busy(true);
      try { await sync.signIn(c.email, c.password); acct.pass.value = ''; toast('Signed in'); }
      catch (err) { showMsg(acct.error, err.message); }
      busy(false);
    });
    acct.signUp.addEventListener('click', async () => {
      const c = credentials(); if (!c) return;
      if (c.password.length < 6) { showMsg(acct.error, 'Password must be at least 6 characters.'); acct.pass.focus(); return; }
      busy(true);
      try {
        const r = await sync.signUp(c.email, c.password);
        if (r.needsConfirm) showMsg(acct.info, 'Account created. Check your email and tap the confirmation link, then come back and sign in.');
        else { acct.pass.value = ''; toast('Account created'); }
      } catch (err) { showMsg(acct.error, err.message); }
      busy(false);
    });
    acct.forgot.addEventListener('click', async () => {
      const email = acct.email.value.trim();
      showMsg(acct.error, ''); showMsg(acct.info, '');
      if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg(acct.error, 'Type your email above first.'); acct.email.focus(); return; }
      busy(true);
      try { await sync.resetPassword(email); showMsg(acct.info, 'If that email has an account, a reset link is on its way.'); }
      catch (err) { showMsg(acct.error, err.message); }
      busy(false);
    });
    acct.syncNow.addEventListener('click', async () => { await sync.syncNow(); const i = sync.info(); toast(i.error ? i.error : 'Synced'); });
    acct.remindSeg.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-min]'); if (!b) return;
      const min = Number(b.dataset.min);
      showMsg(acct.remindMsg, '');
      try {
        if (min === 0) { await sync.disablePush(); toast('Reminders off'); }
        else { await sync.enablePush(min); toast(`Reminder ${min} min before each block`); }
      } catch (err) { showMsg(acct.remindMsg, err.message); }
    });
    acct.test.addEventListener('click', async () => {
      showMsg(acct.remindMsg, '');
      acct.test.disabled = true;
      try { await sync.testPush(); toast('Test sent. It should arrive in a few seconds.'); }
      catch (err) { showMsg(acct.remindMsg, err.message); }
      acct.test.disabled = false;
    });
    acct.signOut.addEventListener('click', async () => {
      if (!confirm('Sign out? Your timetable stays in your account. This device will be emptied.')) return;
      try { await sync.signOut(); closeSheet(els.accountSheet); }
      catch (err) { showMsg(acct.remindMsg, err.message); }
    });
    sync.init();
    setInterval(() => { if (!els.accountSheet.hidden || !els.menuSheet.hidden) renderAccount(sync.info()); }, 30000);
  }

  /* ------------------------------------------------------------ theme */
  // Home = light paper + red. Away = black + gold-trimmed dark. Auto follows the phone's setting.
  const THEME_KEY = 'myDailyTimetable.theme';
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  let themePref = 'home';
  try { themePref = localStorage.getItem(THEME_KEY) || 'home'; } catch (e) { /* ignore */ }
  function applyTheme() {
    const away = themePref === 'away' || (themePref === 'auto' && darkQuery.matches);
    document.documentElement.dataset.theme = away ? 'away' : 'home';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = away ? '#0F1012' : '#F6F4F1';
    document.querySelectorAll('#themeSeg [data-theme-pref]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themePref === themePref)));
  }
  $('#themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-pref]');
    if (!b) return;
    themePref = b.dataset.themePref;
    try { localStorage.setItem(THEME_KEY, themePref); } catch (err) { /* ignore */ }
    applyTheme();
  });
  darkQuery.addEventListener('change', () => { if (themePref === 'auto') applyTheme(); });

  /* ------------------------------------------------------- swipe cards */
  // Swipe a card right to mark done / undo, left to delete. Buttons still work too.
  (function initSwipe() {
    const TRIGGER = 80, MAX = 140;
    let st = null;
    const reset = (s) => { s.card.style.transform = ''; s.card.classList.remove('swiping'); s.wrap.dataset.dir = ''; s.wrap.style.removeProperty('--sw'); };
    els.list.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const card = e.target.closest('.task');
      if (!card || e.target.closest('button')) return;
      st = { card, wrap: card.parentElement, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, active: false };
    });
    els.list.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.active) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; }   // it's a vertical scroll
        if (Math.abs(dx) < 10) return;
        st.active = true;
        st.card.classList.add('swiping');
        try { st.card.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      st.dx = Math.max(-MAX, Math.min(MAX, dx));
      st.card.style.transform = `translateX(${st.dx}px)`;
      st.wrap.dataset.dir = st.dx > 0 ? 'right' : 'left';
      st.wrap.style.setProperty('--sw', Math.min(1, Math.abs(st.dx) / TRIGGER));
    });
    const finish = (e) => {
      if (!st || e.pointerId !== st.id) return;
      const s = st; st = null;
      if (!s.active) return;
      const id = s.card.dataset.id;
      reset(s);
      if (e.type === 'pointercancel') return;
      const b = state.blocks.find((x) => x.id === id);
      if (!b) return;
      if (s.dx >= TRIGGER) toggleBlock(b, selected);
      else if (s.dx <= -TRIGGER) requestDelete(b, selected);
    };
    els.list.addEventListener('pointerup', finish);
    els.list.addEventListener('pointercancel', finish);
  })();

  /* --------------------------------------------------- launch animation */
  // The red intro (CSS in styles.css) plays once per session right after the Android splash screen.
  // It ends by itself after ~1.8s, or immediately if you tap it.
  function playIntro() {
    const el = $('#intro');
    if (!el) return;
    if (document.documentElement.dataset.intro === 'off') { el.remove(); return; }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = '#DC0816';                          // status bar matches the red while it plays
    try { sessionStorage.setItem('myDailyTimetable.intro', '1'); } catch (e) { /* ignore */ }
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      el.classList.add('is-leaving');
      setTimeout(() => { el.remove(); applyTheme(); }, 600);     // restore the normal status bar colour
    };
    const timer = setTimeout(finish, 2300);
    el.addEventListener('click', () => { clearTimeout(timer); finish(); });
  }

  /* ------------------------------------------------------ swipe nudge */
  // First run only: the top card wiggles left then right so people discover swipe-to-delete / swipe-to-finish.
  function swipeNudge() {
    const KEY = 'myDailyTimetable.swipeHint';
    try { if (localStorage.getItem(KEY) === '1') return; } catch (e) { return; }
    const card = els.list.querySelector('.task');
    if (!card) return;
    const wrap = card.parentElement;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(1400);
      if (document.hidden || !card.isConnected) return;
      for (const [dx, dir] of [[-54, 'left'], [54, 'right']]) {
        if (!card.isConnected) return;
        wrap.dataset.dir = dir; wrap.style.setProperty('--sw', '.85');
        card.style.transform = `translateX(${dx}px)`;
        await wait(560);
      }
      if (card.isConnected) { wrap.dataset.dir = ''; wrap.style.removeProperty('--sw'); card.style.transform = ''; }
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
    })();
  }

  /* ----------------------------------------------------------- motto */
  // The line under Daily Overview always opens on the first motto; tap it to flip through the others.
  const MOTTOS = [
    'GLORY GLORY MAN UNITED',
    'BELIEVE · WORK HARD · NEVER GIVE UP',
    'FIGHT TO THE FINAL WHISTLE',
    'DISCIPLINE WINS MATCHES',
    'ONE MORE REP · ONE MORE GOAL',
    'RISE · GRIND · REPEAT',
    'THE THEATRE OF DREAMS STARTS HERE',
    'PLAY WITH HEART · PLAY AS ONE',
    'CHAMPIONS ARE BUILT DAILY',
    'FOCUS · DISCIPLINE · WIN'
  ];
  const quoteEl = $('#quote');
  let mottoIdx = 0;
  // Every motto alternates black / red word by word (GLORY black, GLORY red, MAN black, UNITED red ...).
  // The "·" separators stay neutral and don't count as a word.
  const renderMotto = () => {
    quoteEl.classList.toggle('quote--glory', mottoIdx === 0);
    let n = 0;
    quoteEl.innerHTML = MOTTOS[mottoIdx].split(' ')
      .map((w) => (w === '·' ? `<span class="m-dot">${w}</span>` : `<span class="${n++ % 2 ? 'm-red' : 'm-ink'}">${w}</span>`))
      .join(' ');
  };
  quoteEl.addEventListener('click', () => { mottoIdx = (mottoIdx + 1) % MOTTOS.length; renderMotto(); });

  /* ------------------------------------------------------------ init */
  state = load();
  applyTheme();
  buildRepeatChips();
  renderMotto();
  buildLogoGrid();
  let savedView = null;
  try { savedView = localStorage.getItem(VIEW_KEY); } catch (e) { /* ignore */ }
  applyView(savedView !== 'full');
  renderAll(); playEnter();
  renderClock();
  swipeNudge();
  initSync();
  playIntro();

  // Keep "Now" + progress bars current, and roll over at midnight.
  let lastDay = todayISO();
  const tick = () => {
    if (todayISO() !== lastDay) { if (selected === lastDay) selected = todayISO(); lastDay = todayISO(); renderWeek(); }
    renderList();
    renderClock();
  };
  setInterval(tick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  // Home-screen shortcut: ?action=add opens the add sheet
  if (new URLSearchParams(location.search).get('action') === 'add') {
    openBlockSheet(null);
    history.replaceState(null, '', location.pathname);
  }
})();





























