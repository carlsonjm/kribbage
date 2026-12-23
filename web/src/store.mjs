// What is kept between visits, in this browser alone. A browser that keeps
// nothing (a private window, storage turned off) still plays.
const KEY = 'kribbage.';
export function read(name, fallback) {
  try {
    const text = localStorage.getItem(KEY + name);
    return text === null ? fallback : JSON.parse(text);
  } catch { return fallback; }
}
export function write(name, value) {
  try { localStorage.setItem(KEY + name, JSON.stringify(value)); } catch { /* played, not kept */ }
}
