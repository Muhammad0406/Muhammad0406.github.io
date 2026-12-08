/* Chibi hero icons for the logo picker.
   Original artwork, inspired by chibi tokusatsu heroes: big round head, big yellow eyes,
   bold black outline, small body, and a prop that matches the activity.
   Each icon becomes <symbol id="hero-{type}"> in the SVG sprite (see index.html).
   To add one: add an entry to SPECS and to LOGOS in app.js. */
(() => {
  'use strict';

  const K = '#111318';          // outline
  const EYE = '#FFC81E';
  const RED = '#E5322D';
  const BLUE = '#3B4BC8';
  const PURPLE = '#5B43B5';
  const TEAL = '#0F766E';
  const CYAN = '#38BDF8';

  const o = (w = 2.4, extra = '') => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}`;
  const mirror = (inner) => `<g>${inner}</g><g transform="matrix(-1 0 0 1 64 0)">${inner}</g>`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="3.1" fill="#fff" ${o(2)}/>`;

  /* ---- head pieces ---- */
  const fin = (fill = K, x = 0, s = 1) =>
    `<path transform="translate(${x} 0) ${s !== 1 ? `translate(32 10) scale(${s}) translate(-32 -10)` : ''}" d="M30 10.4C29.6 6 31.2 3 34.6 2.4C34.6 5.4 34.6 8 33.8 10.6Z" fill="${fill}" ${o(1.6)}/>`;

  const HEADS = {
    fin:      { back: '', front: fin() },
    twofin:   { back: '', front: fin(K, -5, .8) + fin(K, 5, .8) },
    redfin:   { back: '', front: fin(RED) },
    horns:    { back: mirror(`<path d="M17 17C9 15 6.5 8 8.5 2.5C10.5 8.5 15 10.5 21 11.5Z" fill="#fff" ${o()}/>`), front: fin() },
    horns2:   { back: mirror(`<path d="M17 17C9 15 6.5 8 8.5 2.5C10.5 8.5 15 10.5 21 11.5Z" fill="#fff" ${o()}/>`),
                front: `<circle cx="32" cy="10.5" r="2.4" fill="${CYAN}" ${o(1.6)}/>` },
    pigtails: { back: mirror(`<path d="M16 19C6 17 3.5 31 8.5 40C9.5 33 12 29 17 27Z" fill="#fff" ${o()}/>`),
                front: fin() + `<circle cx="32" cy="14.5" r="1.3" fill="${RED}"/><circle cx="27.5" cy="15" r="1.1" fill="${RED}"/><circle cx="36.5" cy="15" r="1.1" fill="${RED}"/>` },
    // graduation cap with tassel (Class)
    mortar:   { back: '',
                front: `<path d="M22 12V16.5Q32 21 42 16.5V12" fill="#29282C" ${o(1.8)}/>
                        <path d="M32 3.5L53 10.5L32 17.5L11 10.5Z" fill="#29282C" ${o(1.8)}/>
                        <path d="M50 11.6V19.5" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>
                        <circle cx="50" cy="20.6" r="1.9" fill="#FACC15" ${o(1.2)}/>` },
    // gaming headset (Gaming)
    headset:  { back: '',
                front: `<path d="M14.8 25C13.5 -1 50.5 -1 49.2 25" fill="none" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/>
                        ${mirror(`<rect x="8" y="21.5" width="6.6" height="12" rx="2.8" fill="#29282C" ${o(1.8)}/><rect x="9.6" y="25" width="2.2" height="5" rx="1" fill="${CYAN}"/>`)}` },
    cap:      { back: '', front: `<path d="M32 2.5L36.2 8L32 13.5L27.8 8Z" fill="${CYAN}" ${o(1.8)}/>` },
    diamond:  { back: '', front: fin() + `<path d="M32 10.5L35 14.5L32 18.5L29 14.5Z" fill="#818CF8" ${o(1.4)}/>` }
  };

  /* ---- eyes ---- */
  const EYES = {
    oval: mirror(`<ellipse cx="25" cy="26.5" rx="4.6" ry="5.8" transform="rotate(-10 25 26.5)" fill="${EYE}" ${o(1.8)}/><ellipse cx="23.6" cy="24.6" rx="1.3" ry="1.8" fill="#fff"/>`),
    hex: mirror(`<path d="M25 20.6L30.2 23.4V29.8L25 32.6L19.8 29.8V23.4Z" fill="${EYE}" ${o(1.8)}/><path d="M25 23.6L27.6 25V28.2L25 29.6L22.4 28.2V25Z" fill="none" stroke="#fff" stroke-width="1"/>`),
    sleep: mirror(`<path d="M20.4 27Q25 32.4 29.6 27" fill="none" ${o(2.2)}/>`)
  };

  /* ---- props (right hand side). hold = where the right hand grips ---- */
  const PROPS = {
    fist: { svg: `<path d="M55 34l1.5 3.5 3.5 1.5-3.5 1.5L55 44l-1.5-3.5L50 39l3.5-1.5Z" fill="${EYE}" ${o(1.2)}/>`, hold: [47.5, 49.5] },
    dumbbell: {
      svg: `<rect x="45" y="47" width="14" height="3.6" fill="#9CA3AF" ${o(1.6)}/>
            <rect x="41.5" y="42.5" width="5" height="12.5" rx="1.6" fill="#29282C" ${o(1.6)}/>
            <rect x="57.5" y="42.5" width="5" height="12.5" rx="1.6" fill="#29282C" ${o(1.6)}/>`,
      hold: [52, 48.8]
    },
    chalkboard: {
      svg: `<rect x="40" y="35.5" width="22" height="17" rx="1.8" fill="#166534" ${o()}/>
            <rect x="41.8" y="37.3" width="18.4" height="13.4" rx=".8" fill="none" stroke="#A16207" stroke-width="1.5"/>
            <path d="M44.4 48.6L47.4 40.8L50.4 48.6M45.6 46H49.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M54.6 42.8V48.2M51.9 45.5H57.3" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>
            <path d="M42 55.4H60" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`,
      hold: [41, 54]
    },
    gamepad: {
      svg: `<path d="M42.4 41H59.6Q63 41 63 44.6V50Q63 55.4 58.6 55.4Q55.4 55.4 53.8 51.8H48.2Q46.6 55.4 43.4 55.4Q39 55.4 39 50V44.6Q39 41 42.4 41Z" fill="#29282C" ${o()}/>
            <path d="M45.2 44.2V49.4M42.6 46.8H47.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>
            <circle cx="56.6" cy="45" r="1.6" fill="${RED}"/><circle cx="59.4" cy="47.6" r="1.6" fill="#FACC15"/><circle cx="53.8" cy="47.6" r="1.6" fill="${CYAN}"/>`,
      hold: [41, 53]
    },
    laptop: {
      svg: `<rect x="40.5" y="36.5" width="21" height="14.5" rx="1.8" fill="#1E222A" ${o(2)}/>
            <rect x="43" y="39" width="16" height="9.5" rx="1" fill="${CYAN}"/>
            <path d="M48.3 41.8l-2.3 2.2 2.3 2.2M53.7 41.8l2.3 2.2-2.3 2.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M38 51H63L61 55H40Z" fill="#C6C9CE" ${o(1.6)}/>`,
      hold: [40, 52.5]
    },
    bowl: {
      svg: `<path d="M47 45L58 35M50 46.5L61 37" stroke="${K}" stroke-width="1.9" stroke-linecap="round"/>
            <ellipse cx="51" cy="48.5" rx="9" ry="4.5" fill="#fff" ${o()}/>
            <path d="M41 49.5H61Q60 59 51 59Q42 59 41 49.5Z" fill="#DA291C" ${o()}/>
            <path d="M42.4 53.2H59.6" stroke="#FACC15" stroke-width="1.7" stroke-linecap="round"/>`,
      hold: [42.5, 53]
    },
    ball: {
      svg: `<circle cx="51" cy="49.5" r="8.6" fill="#fff" ${o()}/>
            <path d="M51 45l3.6 2.6-1.4 4.2h-4.4l-1.4-4.2Z" fill="${K}"/>
            <path d="M51 45v-3.4M54.6 47.6L58 46M53.2 51.8L55.4 54.6M48.8 51.8L46.6 54.6M47.4 47.6L44 46" stroke="${K}" stroke-width="1.5" stroke-linecap="round"/>`,
      hold: [44.5, 54]
    },
    stopwatch: {
      svg: `<path d="M2.5 43H10.5M1.5 49.5H8.5M3.5 56H9.5" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="49.4" y="39.6" width="3.2" height="3.4" rx=".8" fill="#9CA3AF" ${o(1.4)}/>
            <circle cx="51" cy="50" r="7.6" fill="#fff" ${o()}/>
            <path d="M51 50V45.4M51 50l3 2.2" stroke="${RED}" stroke-width="1.9" stroke-linecap="round" fill="none"/>`,
      hold: [44.5, 51]
    },
    bubble: {
      svg: `<path d="M43 37.5H60a3 3 0 0 1 3 3V47a3 3 0 0 1-3 3H52L47 55V50H43a3 3 0 0 1-3-3V40.5a3 3 0 0 1 3-3Z" fill="#fff" ${o()}/>
            <circle cx="46.5" cy="43.8" r="1.5" fill="${K}"/><circle cx="51.5" cy="43.8" r="1.5" fill="${K}"/><circle cx="56.5" cy="43.8" r="1.5" fill="${K}"/>`,
      hold: [41, 52]
    },
    book: {
      svg: `<path d="M41 41L60.5 44V58L41 55Z" fill="#0284C7" ${o()}/>
            <path d="M44 42.8L58 45V55.6L44 53.4Z" fill="#fff"/>
            <path d="M46 47.4L56 49M46 51L53 52.1" stroke="#0284C7" stroke-width="1.4" stroke-linecap="round"/>`,
      hold: [41.5, 50]
    },
    // notepad with a pencil (Revision)
    notes: {
      svg: `<rect x="40" y="35" width="19" height="23" rx="2" fill="#fff" ${o()}/>
            <path d="M44 33.6v4.2M49.5 33.6v4.2M55 33.6v4.2" stroke="${K}" stroke-width="2" stroke-linecap="round"/>
            <path d="M43.5 43H55.5M43.5 47.2H55.5M43.5 51.4H50" stroke="#0284C7" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M50 58.5L61 40.2" stroke="${K}" stroke-width="7.6" stroke-linecap="round"/>
            <path d="M51.6 56.4L59.8 42.8" stroke="#FACC15" stroke-width="4.2"/>
            <path d="M59.8 42.8L61.4 40.2" stroke="${RED}" stroke-width="4.2"/>
            <path d="M48.8 60L50.4 55.6L53.6 57.8Z" fill="#FDE7C4" ${o(1.3)}/>`,
      hold: [41.5, 52]
    },
    zzz: {
      svg: `<path d="M50 12h8l-8 9h8" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M57 2.5h5l-5 6h5" fill="none" stroke="${K}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
      hold: [47.5, 49.5]
    }
  };

  /* ---- one spec per picker icon ---- */
  const SPECS = {
    ultraman: { head: 'fin',      eyes: 'oval',  body: RED,    prop: 'fist' },
    gym:      { head: 'horns',    eyes: 'oval',  body: RED,    prop: 'dumbbell' },
    class:    { head: 'mortar',   eyes: 'oval',  body: BLUE,   prop: 'chalkboard' },
    code:     { head: 'cap',      eyes: 'oval',  body: RED,    prop: 'laptop' },
    gaming:   { head: 'headset',  eyes: 'oval',  body: TEAL,   prop: 'gamepad' },
    meal:     { head: 'pigtails', eyes: 'oval',  body: RED,    prop: 'bowl' },
    football: { head: 'redfin',   eyes: 'oval',  body: RED,    prop: 'ball' },
    run:      { head: 'fin',      eyes: 'oval',  body: RED,    prop: 'stopwatch', gold: true },
    meeting:  { head: 'horns2',   eyes: 'hex',   body: RED,    prop: 'bubble' },
    read:     { head: 'diamond',  eyes: 'oval',  body: BLUE,   prop: 'book' },
    revision: { head: 'twofin',   eyes: 'oval',  body: RED,    prop: 'notes' },
    rest:     { head: 'fin',      eyes: 'sleep', body: PURPLE, prop: 'zzz' }
  };

  function build(key, s) {
    const head = HEADS[s.head];
    const prop = PROPS[s.prop];
    const chest = s.gold ? '#FACC15' : '#fff';
    const arm = (d, hx, hy) =>
      `<path d="${d}" fill="none" stroke="${K}" stroke-width="7.4" stroke-linecap="round"/>
       <path d="${d}" fill="none" stroke="${s.body}" stroke-width="4.4" stroke-linecap="round"/>${hand(hx, hy)}`;
    return `<symbol id="hero-${key}" viewBox="0 0 64 64">
      ${head.back}
      ${mirror(`<circle cx="14" cy="27" r="3.4" fill="#fff" ${o()}/>`)}
      <ellipse cx="27" cy="57.6" rx="5.2" ry="3.3" fill="#fff" ${o()}/>
      <ellipse cx="37" cy="57.6" rx="5.2" ry="3.3" fill="#fff" ${o()}/>
      <path d="M22.5 36L41.5 36L43 55Q32 58 21 55Z" fill="${s.body}" ${o()}/>
      <path d="M24 43.4Q32 47.6 40 43.4" fill="none" stroke="${chest}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="32" cy="49.6" r="2.5" fill="${CYAN}" ${o(1.3)}/>
      ${arm('M22.5 41Q15.5 42.5 15.5 48.4', 15.5, 49.6)}
      ${arm('M41.5 41Q48.5 42.5 47.5 48.4', 47.5, 49.6)}
      <ellipse cx="32" cy="24" rx="18" ry="16" fill="#fff" ${o()}/>
      ${head.front}
      ${EYES[s.eyes]}
      ${prop.svg}
      ${hand(prop.hold[0], prop.hold[1])}
    </symbol>`;
  }

  const sprite = document.querySelector('.sprite');
  if (sprite) sprite.insertAdjacentHTML('beforeend', Object.entries(SPECS).map(([k, s]) => build(k, s)).join(''));
})();
