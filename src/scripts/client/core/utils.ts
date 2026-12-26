/** ابزارهای مشترک سمت کلاینت */

/** مسیر پایه پروژه (از data-base روی <html>) */
export const BASE = (document.documentElement.dataset.base ?? '').replace(/\/$/, '');

/** آدرس نسبی با پایه درست برای GitHub Pages */
export const asset = (p: string): string => BASE + p;

/** اعداد فارسی */
export const faNum = (n: number | string): string =>
  Number(n).toLocaleString('fa-IR');

/** مبلغ تومانی */
export const money = (n: number): string => `${Number(n).toLocaleString('fa-IR')} تومان`;

const dateFmt = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' });
const dateShort = new Intl.DateTimeFormat('fa-IR', { month: 'long', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const dateTimeFmt = new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const fmtDate = (iso?: string): string => (iso ? dateFmt.format(new Date(iso)) : '—');
export const fmtDateShort = (iso?: string): string => (iso ? dateShort.format(new Date(iso)) : '—');
export const fmtTime = (iso?: string): string => (iso ? timeFmt.format(new Date(iso)) : '—');
export const fmtDateTime = (iso?: string): string => (iso ? dateTimeFmt.format(new Date(iso)) : '—');

/** «۳ ساعت پیش» */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'همین الان';
  if (m < 60) return `${faNum(m)} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${faNum(h)} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${faNum(d)} روز پیش`;
  return fmtDate(iso);
}

/** تاریخ شمسی به‌صورت YYYY/MM/DD برای ورودی‌های مقایسه‌ای */
export const isoDate = (d: Date = new Date()): string => d.toISOString().slice(0, 10);

export const qs = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(sel);
export const qsa = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] =>
  [...root.querySelectorAll<T>(sel)];

/** ساخت المان از رشته HTML */
export function el<T extends HTMLElement = HTMLElement>(html: string): T {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
}

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms = 300) {
  let t: ReturnType<typeof setTimeout>;
  return (...a: A) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** جلوگیری از XSS در رندر رشته‌ای */
export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** برش متن بلند */
export const truncate = (s: string, n = 60): string => (s.length > n ? s.slice(0, n) + '…' : s);

/** شناسه یکتا */
export function uid(prefix = ''): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** خروجی CSV با BOM برای نمایش درست فارسی در اکسل */
export function exportCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers.map(cell).join(','), ...rows.map((r) => r.map(cell).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** کپی با fallback برای محیط‌های بدون clipboard API */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** ابعاد تصویر از Blob */
export function imageDims(blob: Blob): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تصویر قابل خواندن نیست')); };
    img.src = url;
  });
}

/** نگاشت وضعیت سفارش */
export const ORDER_STATUS = {
  new: { label: 'جدید', badge: 'badge-blue' },
  confirmed: { label: 'تأییدشده', badge: 'badge-violet' },
  preparing: { label: 'در حال آماده‌سازی', badge: 'badge-amber' },
  ready: { label: 'آماده تحویل', badge: 'badge-amber' },
  dispatched: { label: 'ارسال‌شده', badge: 'badge-blue' },
  completed: { label: 'تکمیل‌شده', badge: 'badge-green' },
  cancelled: { label: 'لغوشده', badge: 'badge-red' },
} as const;
export type OrderStatus = keyof typeof ORDER_STATUS;

/** ترتیب مجاز گذار وضعیت سفارش */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['dispatched', 'cancelled'],
  dispatched: ['completed'],
  completed: [],
  cancelled: [],
};

export const statusBadge = (s: OrderStatus): string =>
  `<span class="badge ${ORDER_STATUS[s].badge}">${ORDER_STATUS[s].label}</span>`;
