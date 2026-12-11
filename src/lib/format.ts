export const fmtKES = (value: number | null | undefined, short = false) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  if (short && Math.abs(value) >= 1_000_000) {
    const m = value / 1_000_000;
    return `KES ${m >= 10 ? m.toFixed(1) : m.toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  return `KES ${Number(value).toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
};

export const fmtShort = (value: number | null | undefined) => {
  if (value === null || value === undefined) return '—';
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(value);
};

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const fmtDateTime = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const nightsBetween = (start: string, end: string) =>
  Math.round((new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime()) / 86_400_000);

export const daysUntil = (iso: string | null | undefined) => {
  if (!iso) return null;
  const target = new Date(`${iso.slice(0, 10)}T00:00:00`).getTime();
  const now = new Date(`${todayISO()}T00:00:00`).getTime();
  return Math.round((target - now) / 86_400_000);
};

export const isValidDate = (s: string | null | undefined) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime());

export const isValidPhone = (p: string | null | undefined) => {
  const s = String(p ?? '').trim();
  if (!/^[+\d(][\d\s()-]{7,20}$/.test(s)) return false;
  const digits = s.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
};

export const isValidEmail = (e: string | null | undefined) =>
  !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim());

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

export const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
