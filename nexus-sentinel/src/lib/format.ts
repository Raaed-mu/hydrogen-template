import { DAY, NOW } from '../data/catalog';
import { simNow } from './clock';

export const nf = new Intl.NumberFormat('en-US');
export const fmtNum = (n: number) => nf.format(Math.round(n));
export const fmtPct = (n: number, d = 1) => `${n.toFixed(d)}%`;
export const fmtCompact = (n: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

const dtf = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dtfShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const tf = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });

export const fmtDate = (d: number | string) => dtf.format(typeof d === 'string' ? new Date(d + (d.length === 10 ? 'T00:00:00Z' : '')) : new Date(d));
export const fmtDateShort = (d: number | string) => dtfShort.format(typeof d === 'string' ? new Date(d + (d.length === 10 ? 'T00:00:00Z' : '')) : new Date(d));
export const fmtTime = (d: number) => tf.format(new Date(d));
export const fmtDateTime = (d: number) => `${fmtDateShort(d)} ${fmtTime(d)} UTC`;

export function ago(ts: number, now = simNow()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function daysUntil(date: string, now = NOW) {
  return Math.round((new Date(date + 'T00:00:00Z').getTime() - now) / DAY);
}

export function duration(ms: number) {
  const neg = ms < 0;
  const a = Math.abs(ms);
  const h = Math.floor(a / 3600000);
  const m = Math.floor((a % 3600000) / 60000);
  const out = h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${String(m).padStart(2, '0')}m`;
  return neg ? `-${out}` : out;
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCsv(rows: Record<string, string | number | boolean>[]) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
