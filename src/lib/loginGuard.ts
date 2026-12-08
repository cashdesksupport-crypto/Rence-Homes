const KEY = 'rence_login_guard';

interface Guard {
  fails: number;
  firstFailAt: number;
  lockedUntil: number;
}

const MAX_FAILS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 60 * 1000;

function read(): Guard {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { fails: 0, firstFailAt: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw);
    return {
      fails: Number(parsed.fails) || 0,
      firstFailAt: Number(parsed.firstFailAt) || 0,
      lockedUntil: Number(parsed.lockedUntil) || 0,
    };
  } catch {
    return { fails: 0, firstFailAt: 0, lockedUntil: 0 };
  }
}

function write(g: Guard) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    /* ignore storage errors */
  }
}

export function lockSecondsRemaining() {
  const g = read();
  if (!g.lockedUntil) return 0;
  const left = Math.ceil((g.lockedUntil - Date.now()) / 1000);
  if (left <= 0) {
    write({ fails: 0, firstFailAt: 0, lockedUntil: 0 });
    return 0;
  }
  return left;
}

export function recordFailure(): number {
  const now = Date.now();
  const g = read();
  if (g.lockedUntil > now) return Math.ceil((g.lockedUntil - now) / 1000);
  const fails = now - g.firstFailAt > WINDOW_MS ? 1 : g.fails + 1;
  const next: Guard = { fails, firstFailAt: fails === 1 ? now : g.firstFailAt, lockedUntil: 0 };
  if (fails >= MAX_FAILS) {
    next.lockedUntil = now + LOCK_MS;
  }
  write(next);
  return fails >= MAX_FAILS ? 60 : 0;
}

export function clearFailures() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore storage errors */
  }
}
