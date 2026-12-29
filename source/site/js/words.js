// The language of everything on screen. The game is written in English; hi.js holds the Hindi.
// Everyone goes on writing English: X.goal, X.hint, X.task, X.danger, X.say, talk, labels, cards and pages are looked up here.
// put(element, 'English text') writes words anywhere else and rewrites them when the language changes. tr('...') only gives them back.
// node tools/missing.cjs lists what has no Hindi yet.
import { LINES } from './lines.js';
import { HI, EN } from './hi.js';

const page = typeof document !== 'undefined',
  esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// keys with {} for what changes: the longest first, so the most exact one wins
const forms = Object.keys(HI)
  .filter((k) => k.includes('{}'))
  .sort((a, b) => b.length - a.length)
  .map((k) => [new RegExp('^' + k.split('{}').map(esc).join('(.*?)') + '$', 's'), HI[k]]);
const clock = (t) => {
  const m = /^(\d+):(\d\d) (am|pm)$/.exec(t);
  if (!m) return null;
  const h = (m[1] % 12) + (m[3] === 'pm' ? 12 : 0);
  return (h < 5 || h > 19 ? 'रात ' : h < 12 ? 'सुबह ' : h < 16 ? 'दोपहर ' : 'शाम ') + m[1] + ':' + m[2];
};
const memo = new Map();
// the Hindi of a text, or null
export function known(t) {
  if (memo.has(t)) return memo.get(t);
  let r = HI[t] ?? clock(t);
  const key = r == null && / \((E|F|Q|Space|Shift)\)$/.exec(t);
  if (key) {
    const a = known(t.slice(0, key.index));
    if (a) r = a + key[0];
  }
  if (r == null)
    for (const [re, h] of forms) {
      const m = re.exec(t);
      if (!m) continue;
      let i = 1;
      r = h.replace(/\{(\d?)\}/g, (_, n) => {
        const v = m[n ? +n : i++];
        return known(v.trim()) ?? v;
      });
      break;
    }
  // several sentences put together: each one by itself
  const parts = r == null && t.split(/(?<=[.!?…]) +/);
  if (parts && parts.length > 1) {
    const h = parts.map(known);
    if (h.every(Boolean)) r = h.join(' ');
  }
  if (memo.size > 3000) memo.clear();
  memo.set(t, r ?? null);
  return r ?? null;
}

const saved = () => {
  try {
    return /^(hi|en)$/.exec(localStorage.getItem('shiro.text'))?.[0];
  } catch {}
};
let lang =
  (page && (window.__lang || saved() || 'en')) ||
  'en';
export const getLang = () => lang;
export const missed = new Set();
export function tr(t) {
  // an English reader knows her from the subtitles as Grandma
  if (lang === 'en') return t && t.replace(/\bDadi\b/g, 'Grandma');
  if (!t || !/[A-Za-z\d]{2}/.test(t)) return t;
  const h = known(t.trim());
  if (h == null && /[A-Za-z]{2}/.test(t)) missed.add(t);
  return h ?? t;
}
// what somebody says: an id of voices/script.json, or plain English
export const spoken = (t) =>
  LINES[t] ? (lang === 'en' ? (EN[t] ?? LINES[t][1]) : (HI[t] ?? LINES[t][0])) : tr(t);

/* ---------- on the page ---------- */
const nodes = new Map(); // element or text node -> its English
export function put(e, t = '') {
  if (e.en === t && e.lg === lang) return;
  e.en = t;
  e.lg = lang;
  e.textContent = tr(t)?.replace(/(\d+) (of|\/) (?=\d)/g, '$1\u00a0$2\u00a0'); // "2 of 3" stays on one line
  if (t) nodes.set(e, t);
  else nodes.delete(e);
}
const again = [];
export const onLang = (f) => again.push(f);
const fixed = []; // what index.html says
function walk() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());)
    if (/[A-Za-z]{2}/.test(n.data) && !n.parentElement.closest('script,style,#lang,.lang'))
      fixed.push([n, n.data]);
  for (const e of document.querySelectorAll('[aria-label]')) fixed.push([e, e.getAttribute('aria-label')]);
}
function draw() {
  document.documentElement.lang = lang;
  for (const [n, t] of fixed)
    n.nodeType === 3 ? n.isConnected && (n.data = tr(t)) : n.setAttribute('aria-label', tr(t));
  for (const [e, t] of nodes) e.isConnected ? put(e, t) : nodes.delete(e);
  for (const b of document.querySelectorAll('.lang button')) b.setAttribute('aria-pressed', b.lang === lang);
  again.forEach((f) => f(lang));
}
export function setLang(l) {
  lang = l === 'hi' ? 'hi' : 'en';
  try {
    localStorage.setItem('shiro.text', lang);
  } catch {}
  draw();
}
if (page) {
  walk();
  window.__tr = tr;
  window.__setLang = setLang; // the first screen (index.html) asks before the game is there
  draw();
}
