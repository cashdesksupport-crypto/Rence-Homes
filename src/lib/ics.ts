export interface IcsRange {
  start: string;
  end: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const toIcsDate = (iso: string) => iso.replace(/-/g, '');

export const fromIcsDate = (value: string) => {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(value.trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};

/** Reads DTSTART/DTEND pairs from pasted Airbnb / Booking.com .ics text into blocked date ranges. */
export function parseIcs(text: string): IcsRange[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const ranges: IcsRange[] = [];
  let current: { start?: string; end?: string } | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^BEGIN:VEVENT/i.test(line)) current = {};
    const start = /^DTSTART(?:[^:]*):(.+)$/i.exec(line);
    const end = /^DTEND(?:[^:]*):(.+)$/i.exec(line);
    if (start && current) current.start = fromIcsDate(start[1]) ?? undefined;
    if (end && current) current.end = fromIcsDate(end[1]) ?? undefined;
    if (/^END:VEVENT/i.test(line) && current) {
      if (current.start && current.end && current.end > current.start) ranges.push({ start: current.start, end: current.end });
      current = null;
    }
  }
  return ranges;
}

/** Builds a calendar file from a stay's reservations and blocked ranges (checkout day is exclusive). */
export function buildIcs(title: string, blocked: IcsRange[], reservations: { ref: string; start_date: string | null; end_date: string | null }[]) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rence Homes//Short stays//EN', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  let index = 1;
  for (const r of ranges(blocked, 'Blocked')) {
    lines.push('BEGIN:VEVENT', `UID:rence-blocked-${index}@rencehomes`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${toIcsDate(r.start)}`, `DTEND;VALUE=DATE:${toIcsDate(r.end)}`, `SUMMARY:${title} — ${r.summary}`, 'END:VEVENT');
    index += 1;
  }
  for (const res of reservations) {
    if (!res.start_date || !res.end_date) continue;
    lines.push('BEGIN:VEVENT', `UID:rence-${res.ref}@rencehomes`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${toIcsDate(res.start_date)}`, `DTEND;VALUE=DATE:${toIcsDate(res.end_date)}`, `SUMMARY:${title} — Reserved ${res.ref}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

const ranges = (blocked: IcsRange[], summary: string) => blocked.map((r) => ({ ...r, summary }));

export function downloadIcs(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const escape = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  void pad;
}
