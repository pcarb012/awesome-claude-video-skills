// dade.rentals "60-Second Rent Check" v17 — code-built 1080x1920, 30 fps, 423 frames.
// All times are seconds in the final file. window.renderAt(t) draws one frame.
'use strict';

const C = {stone: '#F6F4F0', ink: '#1C1C1C', bronze: '#75644A', muted: '#5E5E5E', line: '#E4E1DC', bubble: '#ECE8E1', grey: '#8A847A'};
const SERIF = "font-family:'Cormorant Garamond';font-weight:500;font-variant-numeric:lining-nums;font-feature-settings:'lnum';";
const SANS = "font-family:'Montserrat';";
const UI = "font-family:'Inter';";
const S = 1.9, PHONE_TOP = 560;

// ---------- easing / interpolation / spring
function bezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, Cc = (a) => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + Cc(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + Cc(a);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const s = slope(t, x1, x2);
      if (Math.abs(s) < 1e-7) break;
      t -= (calc(t, x1, x2) - x) / s;
    }
    let lo = 0, hi = 1;
    if (Math.abs(calc(t, x1, x2) - x) > 1e-7 || t < 0 || t > 1) {
      t = x;
      for (let i = 0; i < 60; i++) {
        const v = calc(t, x1, x2);
        if (Math.abs(v - x) < 1e-9) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
    }
    return calc(t, y1, y2);
  };
}
const linear = (x) => x;
const out = bezier(0.16, 1, 0.3, 1);
const inOut = bezier(0.65, 0, 0.35, 1);
const ios = bezier(0.32, 0.72, 0, 1);

// Clamped piecewise interpolation; easing applies inside each segment.
function k(t, ts, vs, e = out) {
  if (t <= ts[0]) return vs[0];
  if (t >= ts[ts.length - 1]) return vs[vs.length - 1];
  let i = 0;
  while (t > ts[i + 1]) i++;
  const r = (t - ts[i]) / (ts[i + 1] - ts[i]);
  return vs[i] + (vs[i + 1] - vs[i]) * e(r);
}

// Damped spring 0 -> 1 (analytic), stiffness 190, mass 0.7, damping default 14.
function pop(t, start, damping = 14) {
  if (t < start) return 0;
  const x = t - start, kk = 190, m = 0.7;
  const w0 = Math.sqrt(kk / m), z = damping / (2 * Math.sqrt(kk * m));
  if (z < 1) {
    const w1 = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * x) * (Math.cos(w1 * x) + (z * w0 / w1) * Math.sin(w1 * x));
  }
  return 1 - Math.exp(-w0 * x) * (1 + w0 * x);
}

// ---------- timeline (file seconds)
const T = {
  hookOut: 1.22, phoneIn: 1.25, formOpen: 1.15, formClose: 4.55,
  b1: 4.95, card: 5.2, b2: 5.85, type: 6.55, o1: 7.45, dotsIn: 7.7, dotsOut: 8.25, b3: 8.3, b4: 8.95,
  exit: 10.0, end: 10.2,
  f2: 2.65, f4: 3.75,
};
const CHAR = 0.06;
const TYPE1 = {text: 'Yes! Saturday?', from: T.type, send: T.o1};
const LOCAL = 0.4; // caret blink + dot pulse phase, kept identical to the shipped build

// ---------- tiny style helper
const st = (o) => Object.entries(o).map(([a, b]) => `${a}:${b}`).join(';');
const img = (src, w, h, extra = '') => `<img src="${src}" style="width:${w}px;height:${h}px;object-fit:cover;display:block;${extra}">`;

// ---------- captions
function caption(t, a, b, eyebrow, line) {
  if (t < a || t > b) return '';
  const o = k(t, [a, a + 0.2, b - 0.15, b], [0, 1, 1, 0], linear);
  const y = k(t, [a, a + 0.35], [14, 0]);
  return `<div class="abs" style="left:40px;top:350px;width:1000px;text-align:center;opacity:${o};translate:0px ${y}px">
    <div style="${SANS}font-weight:600;font-size:30px;letter-spacing:0.18em;color:${C.bronze}">${eyebrow.toUpperCase()}</div>
    <div style="${SERIF}font-size:76px;line-height:1;color:${C.ink};margin-top:10px;white-space:nowrap">${line}</div>
  </div>`;
}

// ---------- chat
function bubble(t, {start, outgoing, wide, end, under}, inner) {
  const p = pop(t, start);
  const shown = t >= start && (end === undefined || t < end);
  const grow = end !== undefined && t >= end ? k(t, [end, end + 0.12], [1, 0]) : k(t, [start, start + 0.3], [0, 1]);
  const side = outgoing ? 'right' : 'left';
  const tail = outgoing ? 'polygon(0 0, 100% 100%, 0 100%)' : 'polygon(100% 0, 100% 100%, 0 100%)';
  const bg = outgoing ? C.ink : C.bubble;
  return `<div style="max-height:${grow * 300}px;overflow:${grow < 1 ? 'hidden' : 'visible'};flex-shrink:0;display:flex;flex-direction:column;align-items:${outgoing ? 'flex-end' : 'flex-start'};margin-top:${grow * 8}px">
    <div style="opacity:${shown ? k(t, [start, start + 0.12], [0, 1]) : 0};scale:${0.9 + 0.1 * p};translate:0px ${(1 - p) * 14}px;transform-origin:${outgoing ? 'bottom right' : 'bottom left'};background:${bg};color:${outgoing ? '#fff' : C.ink};border-radius:18px;padding:9px 14px;max-width:${wide ? 330 : 292}px;font-size:17.5px;line-height:1.3;position:relative">
      ${inner}
      <div style="position:absolute;bottom:0;${side}:-5px;width:14px;height:12px;background:${bg};clip-path:${tail}"></div>
    </div>
    ${under ? `<div style="font-size:10px;color:${C.grey};margin:4px 6px 0 6px;opacity:${shown ? k(t, [start + 0.2, start + 0.4], [0, 1]) : 0}">${under}</div>` : ''}
  </div>`;
}

function dots(t) {
  const lt = t - LOCAL;
  return `<div style="display:flex;gap:5px;padding:6px 2px">${[0, 1, 2].map((i) =>
    `<div style="width:8px;height:8px;border-radius:4px;background:#9A948A;opacity:${0.35 + 0.65 * (0.5 + 0.5 * Math.sin(lt * 10 - i * 1.1))}"></div>`).join('')}</div>`;
}

function matchCard(t) {
  return `<div style="width:302px;margin:-9px -14px;border-radius:18px;overflow:hidden;background:${C.bubble}">
    <div style="width:302px;height:200px;overflow:hidden">${img('public/brickell-example.jpg', 302, 200, `scale:${k(t, [T.card, T.card + 1.6], [1.2, 1])}`)}</div>
    <div style="padding:9px 13px 11px">
      <div style="font-weight:600;font-size:15px">Example match · Brickell</div>
      <div style="font-size:13px;color:${C.muted};margin-top:3px">3 bed · 12-month lease</div>
    </div>
  </div>`;
}

function typedOf(t, ty) {
  if (t < ty.from || t >= ty.send) return null;
  const n = Math.min(ty.text.length, Math.floor((t - ty.from) / CHAR + 1e-9) + 1);
  return {text: ty.text.slice(0, n), last: ty.text[n - 1], age: t - ty.from - (n - 1) * CHAR};
}

// ---------- keyboard
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const KW = 34, KG = 5, KH = 44;
const rowX0 = (n) => (402 - (n * KW + (n - 1) * KG)) / 2;
function keyPos(ch) {
  const c = ch.toLowerCase();
  if (c === ' ') return {x: 105, y: 10 + 3 * 54, w: 192};
  for (let r = 0; r < 3; r++) {
    const i = ROWS[r].indexOf(c);
    if (i >= 0) return {x: rowX0(ROWS[r].length) + i * (KW + KG), y: 10 + r * 54, w: KW};
  }
  return null;
}
const key = (x, y, w, label, dark, size = 21) =>
  `<div class="abs" style="left:${x}px;top:${y}px;width:${w}px;height:${KH}px;border-radius:6px;background:${dark ? '#B9BDC4' : '#fff'};box-shadow:0 1px 0 rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:${size}px;color:${C.ink}">${label}</div>`;

function keyboard(press, drop) {
  const pos = press && press.age < 0.09 ? keyPos(press.last) : null;
  let h = `<div class="abs" style="left:0;top:${486 + 388 * drop}px;width:402px;height:388px;background:#D4D6DC">`;
  ROWS.forEach((row, r) => row.split('').forEach((ch, i) => { h += key(rowX0(row.length) + i * (KW + KG), 10 + r * 54, KW, ch); }));
  h += key(4, 118, 44, '⇧', true, 18) + key(354, 118, 44, '⌫', true, 18);
  h += key(4, 172, 46, '123', true, 14) + key(54, 172, 46, '☺', true, 18);
  h += key(105, 172, 192, 'space', false, 14) + key(302, 172, 96, 'return', true, 14);
  if (pos && press.last !== ' ') {
    h += `<div class="abs" style="left:${pos.x - 8}px;top:${pos.y - 52}px;width:${pos.w + 16}px;height:54px;border-radius:8px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-size:30px;color:${C.ink}">${press.last}</div>`;
  } else if (pos) {
    h += `<div class="abs" style="left:${pos.x}px;top:${pos.y}px;width:${pos.w}px;height:${KH}px;border-radius:6px;background:#C9CCD2"></div>`;
  }
  return h + '</div>';
}

function messages(t) {
  const ty = typedOf(t, TYPE1);
  const caret = Math.floor((t - LOCAL) * 2.5) % 2 === 0;
  const kb = k(t, [T.formClose, T.formClose + 0.35], [1, 0], ios);
  const mask = 'linear-gradient(to bottom, transparent 0, #000 22px)';
  const field = ty
    ? `<span>${ty.text}<span style="opacity:${caret ? 1 : 0};color:${C.bronze}">|</span></span>`
    : 'Text Message';
  return `<div class="fill" style="background:#fff">
    <div class="abs" style="left:179px;top:62px;width:44px;height:44px;border-radius:22px;overflow:hidden;background:${C.stone}">${img('public/logo.png', 44, 44)}</div>
    <div class="abs" style="left:14px;top:62px;font-size:34px;line-height:1;color:${C.ink};font-weight:300">‹</div>
    <div class="abs" style="top:110px;width:402px;text-align:center;font-size:12px;font-weight:500">dade.rentals team ›</div>
    <div class="abs" style="top:132px;width:402px;height:1px;background:${C.line}"></div>
    <div class="abs" style="top:133px;left:0;width:402px;height:${300 + 219 * kb}px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;padding:0 12px 10px;-webkit-mask-image:${mask};mask-image:${mask}">
      ${bubble(t, {start: T.b1}, "Here's a Brickell 3-bed in your range:")}
      ${bubble(t, {start: T.card, wide: true}, matchCard(t))}
      ${bubble(t, {start: T.b2}, 'Want to see it this week?')}
      ${bubble(t, {start: T.o1, outgoing: true, under: 'Delivered'}, 'Yes! Saturday?')}
      ${bubble(t, {start: T.dotsIn, end: T.dotsOut}, dots(t))}
      ${bubble(t, {start: T.b3}, "I'll request Sat 11 AM with the listing agent.")}
      ${bubble(t, {start: T.b4, under: 'dade.rentals team · Compass Florida, LLC'}, 'Showing requested: Sat 11 AM')}
    </div>
    <div class="abs" style="left:14px;top:${441 + 219 * kb}px;width:374px;height:36px;border-radius:18px;border:1px solid #D6D2CA;font-size:14px;display:flex;align-items:center;padding:0 14px;color:${ty ? C.ink : '#A8A39A'}">${field}</div>
    ${keyboard(ty ? {last: ty.last, age: ty.age} : null, kb)}
  </div>`;
}

// ---------- form sheet
function sheetHeader(step) {
  return `<div class="abs" style="left:183px;top:8px;width:36px;height:5px;border-radius:3px;background:#D6D2CA"></div>
    <div class="abs" style="left:24px;top:22px;width:26px;height:26px;border-radius:13px;overflow:hidden;background:${C.stone}">${img('public/logo.png', 26, 26)}</div>
    <div class="abs" style="left:58px;top:21px;font-weight:700;font-size:13px">dade.rentals team</div>
    <div class="abs" style="left:58px;top:37px;font-size:10px;color:${C.muted}">Compass Florida, LLC</div>
    <div class="abs" style="right:22px;top:22px;font-size:18px;color:${C.muted}">✕</div>
    <div class="abs" style="left:24px;top:62px;width:354px;height:3px;border-radius:2px;background:${C.line}"></div>
    <div class="abs" style="left:24px;top:62px;width:${354 * step / 3}px;height:3px;border-radius:2px;background:${C.bronze}"></div>`;
}

function radioGroup(t, q, opts, y, sel, selAt) {
  let h = `<div class="abs" style="left:24px;top:${y}px;font-weight:600;font-size:15px">${q}</div>`;
  opts.forEach((o, i) => {
    const on = i === sel ? pop(t, selAt, 18) : 0;
    const active = on > 0.5;
    h += `<div class="abs" style="left:24px;top:${y + 24 + i * 32}px;width:354px;height:28px;border-radius:8px;border:1px solid ${active ? C.ink : C.line};background:${active ? '#FAF8F5' : '#fff'}">
      <div class="abs" style="left:10px;top:6px;width:14px;height:14px;border-radius:7px;border:1.5px solid #8A847A"></div>
      <div class="abs" style="left:13px;top:9px;width:8px;height:8px;border-radius:4px;background:${C.ink};scale:${on}"></div>
      <div class="abs" style="left:34px;top:5px;font-size:13px">${o}</div>
    </div>`;
  });
  return h;
}

function button(t, label, y, dark = true, pressAt) {
  const press = pressAt !== undefined ? k(t, [pressAt - 0.05, pressAt, pressAt + 0.15], [1, 0.96, 1], inOut) : 1;
  const w = 354, hh = 38;
  return `<div class="abs" style="left:24px;top:${y}px;width:${w}px;height:${hh}px;border-radius:8px;background:${dark ? C.ink : '#fff'};border:${dark ? 'none' : `1px solid ${C.ink}`};color:${dark ? '#fff' : C.ink};font-weight:600;font-size:14px;display:flex;align-items:center;justify-content:center;scale:${press}">${label}</div>`;
}

function tap(t, t0, x, y) {
  const o = k(t, [t0 - 0.06, t0, t0 + 0.3], [0, 0.55, 0], linear);
  const s = k(t, [t0 - 0.06, t0 + 0.3], [0.6, 1.6]);
  return `<div class="abs" style="left:${x - 13}px;top:${y - 13}px;width:26px;height:26px;border-radius:13px;border:2px solid rgba(28,28,28,0.5);opacity:${o};scale:${s}"></div>`;
}

// iOS push: incoming slides 402 -> 0, outgoing slides 0 -> -120 under a 12% dim.
function page(t, {from, next, stay, fade}, inner) {
  if (t < from) return '';
  const slides = from > T.formOpen && !fade;
  const xin = slides ? k(t, [from, from + 0.38], [402, 0], ios) : 0;
  const leaving = next !== undefined && !stay;
  const xout = leaving ? k(t, [next, next + 0.38], [0, -120], ios) : 0;
  const dim = leaving ? k(t, [next, next + 0.38], [0, 0.12], ios) : 0;
  const op = fade ? k(t, [from, from + 0.12], [0, 1], linear) : 1;
  if (next !== undefined && t > next + 0.4) return '';
  return `<div class="fill" style="background:#fff;opacity:${op};translate:${xin + xout}px 0px;box-shadow:${slides ? '-8px 0 20px rgba(0,0,0,0.08)' : 'none'}">
    ${inner}<div class="fill" style="background:#000;opacity:${dim}"></div></div>`;
}

function form(t) {
  if (t < T.formOpen || t > T.formClose + 0.35) return '';
  const open = pop(t, T.formOpen, 22);
  const y = t < T.formClose ? (1 - open) * 820 : k(t, [T.formClose, T.formClose + 0.3], [0, 820], ios);
  const scrim = t < T.formClose ? 0.25 * open : k(t, [T.formClose, T.formClose + 0.3], [0.25, 0], ios);
  const taps = [[1.95, 41, 157], [2.25, 41, 253], [2.55, 201, 359], [3.05, 41, 125], [3.35, 41, 317], [3.6, 201, 359]];
  return `<div class="fill">
    <div class="fill" style="background:#000;opacity:${scrim}"></div>
    <div class="abs" style="left:0;top:54px;width:402px;height:820px;border-radius:14px 14px 0 0;overflow:hidden;background:#fff;translate:0px ${y}px">
      ${page(t, {from: T.formOpen, next: T.f2},
        sheetHeader(1) +
        radioGroup(t, "What's your monthly budget?", ['$3K–$5K', '$5K–$7.5K', '$7.5K–$10K'], 84, 1, 1.95) +
        radioGroup(t, 'Which area?', ['Brickell', 'Downtown', 'Edgewater'], 212, 0, 2.25) +
        button(t, 'Next', 340, true, 2.55))}
      ${page(t, {from: T.f2, next: T.f4, stay: true},
        sheetHeader(2) +
        radioGroup(t, 'When are you moving?', ['Within 30 days', '1–2 months', '2–3 months'], 84, 0, 3.05) +
        radioGroup(t, 'Bedrooms', ['1', '2', '3+'], 212, 2, 3.35) +
        button(t, 'Submit', 340, true, 3.6))}
      ${page(t, {from: T.f4, fade: true},
        sheetHeader(3) +
        `<div class="abs" style="left:176px;top:96px;width:50px;height:50px;border-radius:25px;background:${C.bronze};color:#fff;font-size:24px;font-weight:700;display:flex;align-items:center;justify-content:center;scale:${pop(t, T.f4 + 0.15)}">✓</div>
         <div class="abs" style="top:162px;width:402px;text-align:center;font-weight:600;font-size:18px">Got it.</div>
         <div class="abs" style="top:190px;width:402px;text-align:center;font-size:13.5px;color:${C.muted}">I'll text you your rental matches.</div>` +
        button(t, 'View website', 232, false))}
      ${taps.map(([t0, x, yy]) => tap(t, t0, x, yy)).join('')}
    </div>
  </div>`;
}

// ---------- phone
function statusBar() {
  const wifi = `<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 L5.6 8.9 A3.4 3.4 0 0 1 10.4 8.9 Z" fill="${C.ink}"/><path d="M2.9 6.3 A7.4 7.4 0 0 1 13.1 6.3 L11.7 7.7 A5.4 5.4 0 0 0 4.3 7.7 Z" fill="${C.ink}"/><path d="M0.4 3.6 A11 11 0 0 1 15.6 3.6 L14.2 5 A9 9 0 0 0 1.8 5 Z" fill="${C.ink}"/></svg>`;
  return `<div class="abs" style="left:52px;top:22px;font-weight:600;font-size:16px">9:41</div>
    <div class="abs" style="right:40px;top:25px;display:flex;align-items:flex-end;gap:6px">
      <div style="display:flex;align-items:flex-end;gap:1.5px">${[5, 7, 9, 11].map((h) => `<div style="width:3px;height:${h}px;border-radius:1px;background:${C.ink}"></div>`).join('')}</div>
      ${wifi}
      <div style="width:24px;height:12px;border-radius:3.5px;border:1.2px solid ${C.ink};padding:1.5px;opacity:0.9">
        <div style="width:80%;height:100%;border-radius:2px;background:${C.ink}"></div>
      </div>
    </div>`;
}

function phone(t) {
  if (t < T.phoneIn) return '';
  const y = t < T.exit ? k(t, [T.phoneIn, T.phoneIn + 0.6], [1400, 0]) : k(t, [T.exit, T.exit + 0.5], [0, 1500], inOut);
  const s = t < T.exit ? 1 : k(t, [T.exit, T.exit + 0.5], [1, 0.96], inOut);
  if (y >= 1500) return '';
  const btn = (side, top, h) => `<div class="abs" style="${side}:-3px;top:${top}px;width:4px;height:${h}px;border-radius:2px;background:#3a3835"></div>`;
  return `<div class="abs" style="left:322px;top:${PHONE_TOP}px;width:436px;height:902px;transform-origin:top center;scale:${S * s};translate:0px ${y}px">
    ${btn('left', 170, 34)}${btn('left', 220, 60)}${btn('left', 292, 60)}${btn('right', 250, 90)}
    <div class="fill" style="border-radius:78px;background:linear-gradient(145deg, #4a4743, #1d1c1b 40%, #34322f);box-shadow:inset 0 0 0 1px rgba(255,255,255,0.10), 0 40px 80px rgba(28,28,28,0.18)"></div>
    <div class="abs" style="left:17px;top:14px;width:402px;height:874px;border-radius:64px;overflow:hidden;background:#fff;${UI}color:${C.ink}">
      ${messages(t)}
      ${form(t)}
      ${statusBar()}
      <div class="fill" style="background:linear-gradient(125deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 35%);pointer-events:none"></div>
    </div>
    <div class="abs" style="left:154px;top:26px;width:128px;height:36px;border-radius:18px;background:#000"></div>
  </div>`;
}

// ---------- hook + end card
function hook(t) {
  if (t > T.hookOut) return '';
  const o = k(t, [0, 0.12, 1.08, T.hookOut], [0, 1, 1, 0], linear);
  const sc = k(t, [0, T.hookOut], [1.06, 1], linear);
  return `<div class="abs" style="top:600px;width:1080px;text-align:center;opacity:${o};scale:${sc}">
    <div style="${SANS}font-weight:600;font-size:40px;letter-spacing:0.18em;color:${C.bronze}">$3K–$10K A MONTH</div>
    <div style="${SERIF}font-size:132px;line-height:0.98;color:${C.ink};margin-top:22px">Your next<br>Miami apartment.</div>
    <div style="${SERIF}font-style:italic;font-size:92px;line-height:1;color:${C.bronze};margin-top:26px">Delivered by text.</div>
  </div>`;
}

function endCard(t) {
  if (t < T.end) return '';
  const item = (d) => `opacity:${k(t, [T.end + d, T.end + 0.4 + d], [0, 1])};translate:0px ${k(t, [T.end + d, T.end + 0.5 + d], [36, 0])}px;`;
  const rule = k(t, [10.45, 10.85], [0, 1]);
  const drift = k(t, [T.end, 14.1], [1, 1.025], linear);
  const bob = t > 11.0 ? Math.max(0, Math.sin((t - 11.0) * 4.2)) * 12 : 0;
  return `<div class="fill" style="scale:${drift}">
    <div class="abs" style="left:470px;top:380px;width:140px;height:140px;border-radius:70px;overflow:hidden;background:#EDE9E2;${item(0)}">${img('public/logo.png', 140, 140)}</div>
    <div class="abs" style="${SERIF}top:570px;width:1080px;text-align:center;font-size:150px;line-height:0.95;color:${C.ink};${item(0.08)}">Miami renting,<br>made easy.</div>
    <div class="abs" style="left:${540 - 45 * rule}px;top:885px;height:3px;width:${90 * rule}px;background:${C.bronze}"></div>
    <div class="abs" style="top:925px;width:1080px;text-align:center;${SANS}font-size:40px;line-height:1.4;color:${C.muted};${item(0.16)}">Your budget. Your rental matches by text,<br>plus off-market rentals when available.</div>
    <div class="abs" style="top:1085px;width:1080px;text-align:center;${SANS}font-weight:700;font-size:44px;letter-spacing:0.08em;color:${C.ink};${item(0.24)}">TAP BELOW FOR YOUR MATCHES&nbsp;<span style="display:inline-block;color:${C.bronze};translate:0px ${bob}px">↓</span></div>
    <div class="abs" style="top:1200px;width:1080px;text-align:center;${SANS}font-size:28px;line-height:1.5;color:${C.muted};${item(0.32)}">dade.rentals team<br>Peter Carbonell | Compass Florida, LLC<br>(786) 209-7515<br>Equal Housing Opportunity
      <div style="font-size:22px;margin-top:10px;letter-spacing:0.03em">Dramatization. Sample texts and form.</div>
    </div>
  </div>`;
}

// ---------- frame
const stage = document.getElementById('stage');
window.renderAt = async (t) => {
  stage.innerHTML =
    caption(t, 1.4, 4.55, 'Step 1 · Send your budget', 'A 60-second form.') +
    caption(t, 4.55, 6.55, 'Step 2 · Your matches', 'Get matches by text.') +
    caption(t, 6.55, 9.95, 'Step 3 · Your showing', "Pick a time. I'll set it up.") +
    phone(t) + hook(t) + endCard(t);
  await Promise.all([...stage.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  return true;
};
window.ready = (async () => {
  await Promise.all(['500 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"',
    ...[300, 400, 500, 600, 700].map((w) => `${w} 20px Inter`),
    ...[400, 500, 600, 700].map((w) => `${w} 20px Montserrat`)].map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  return [...document.fonts].filter((f) => f.status === 'loaded').length;
})();
