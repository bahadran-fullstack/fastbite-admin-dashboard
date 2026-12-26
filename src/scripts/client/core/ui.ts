/** کامپوننت‌های مشترک رابط کاربری: مودال، توست، جدول، اعتبارسنجی فرم و … */
import { el, esc, faNum, ORDER_STATUS, type OrderStatus, statusBadge } from './utils';

/* ================= توست ================= */
function toastContainer(): HTMLElement {
  let c = document.getElementById('toast-root');
  if (!c) {
    c = el(`<div id="toast-root" class="fixed bottom-5 start-5 z-[70] flex flex-col gap-2.5 items-start"></div>`);
    document.body.append(c);
  }
  return c;
}

const TOAST_ICON: Record<string, { icon: string; color: string }> = {
  success: { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/></svg>', color: 'text-emerald-600 bg-emerald-50' },
  error: { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>', color: 'text-red-600 bg-red-50' },
  info: { icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>', color: 'text-sky-600 bg-sky-50' },
};

export function toast(msg: string, type: 'success' | 'error' | 'info' = 'success'): void {
  const { icon, color } = TOAST_ICON[type];
  const t = el(`
    <div class="toast-item" role="status">
      <span class="kpi-icon w-8 h-8 rounded-lg ${color}">${icon}</span>
      <span class="flex-1 text-sm leading-6 text-ink">${esc(msg)}</span>
    </div>`);
  toastContainer().append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 350);
  }, 3400);
}

/* ================= مودال ================= */
export interface ModalOptions {
  title: string;
  body: string;
  footer?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClose?: () => void;
}
const SIZE_W: Record<string, string> = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

export interface ModalHandle { close: () => void; root: HTMLElement }

export function openModal(opts: ModalOptions): ModalHandle {
  const root = el(`
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
      <div class="modal-panel ${SIZE_W[opts.size ?? 'md']}">
        <div class="modal-head">
          <div class="modal-title">${esc(opts.title)}</div>
          <button type="button" class="icon-btn" data-close aria-label="بستن">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <div class="modal-body">${opts.body}</div>
        ${opts.footer !== undefined ? `<div class="modal-foot">${opts.footer}</div>` : ''}
      </div>
    </div>`);

  const close = () => {
    root.classList.remove('open');
    setTimeout(() => { root.remove(); opts.onClose?.(); }, 200);
  };
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('[data-close]');
    if (t) close();
  });
  document.addEventListener('keydown', function escKey(ev) {
    if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', escKey); }
  });
  document.body.append(root);
  requestAnimationFrame(() => root.classList.add('open'));
  return { close, root };
}

/** تأیید حذف/عملیات خطرناک */
export function confirmDialog(o: { title?: string; text: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    const m = openModal({
      title: o.title ?? 'تأیید عملیات',
      size: 'sm',
      body: `
        <div class="flex gap-3.5 items-start">
          <span class="kpi-icon ${o.danger ? 'bg-red-50 text-red-600' : 'bg-gold-100 text-yellow-700'}">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
          </span>
          <p class="text-sm leading-7 text-muted pt-1">${esc(o.text)}</p>
        </div>`,
      footer: `
        <button type="button" class="btn btn-outline" data-cancel>انصراف</button>
        <button type="button" class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(o.confirmText ?? 'تأیید')}</button>`,
      onClose: () => resolve(false),
    });
    m.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-ok]')) { resolve(true); m.close(); }
      if ((e.target as HTMLElement).closest('[data-cancel]')) { resolve(false); m.close(); }
    });
  });
}

/* ================= جدول generic با مرتب‌سازی و صفحه‌بندی ================= */
export interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  class?: string;
  render: (row: T) => string;
}
export interface TableConfig<T extends { id: string }> {
  columns: Column<T>[];
  rows: T[];
  pageSize?: number;
  emptyText?: string;
  emptyIcon?: string;
}

export function renderTable<T extends { id: string }>(container: HTMLElement, cfg: TableConfig<T>): void {
  if (!cfg.rows.length) {
    container.innerHTML = emptyStateHTML(cfg.emptyIcon ?? 'inbox', cfg.emptyText ?? 'موردی یافت نشد');
    return;
  }
  const pageSize = cfg.pageSize ?? 10;
  let sortKey = '';
  let sortDir: 1 | -1 = 1;
  let page = 1;

  const build = () => {
    let rows = [...cfg.rows];
    if (sortKey) {
      rows.sort((a, b) => {
        const va = (a as Record<string, unknown>)[sortKey] ?? '';
        const vb = (b as Record<string, unknown>)[sortKey] ?? '';
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sortDir;
        return String(va).localeCompare(String(vb), 'fa') * sortDir;
      });
    }
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > pages) page = pages;
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);

    const ths = cfg.columns.map((c) => `
      <th ${c.sortable ? `class="cursor-pointer select-none hover:text-brand-600" data-sort="${c.key}"` : ''}>
        <span class="inline-flex items-center gap-1">${c.label}
          ${c.sortable ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${sortKey === c.key ? 'text-brand-600' : 'opacity-40'}"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></svg>` : ''}
        </span>
      </th>`).join('');

    const trs = slice.map((r) => `
      <tr data-id="${esc(r.id)}">
        ${cfg.columns.map((c) => `<td class="${c.class ?? ''}">${c.render(r)}</td>`).join('')}
      </tr>`).join('');

    const pager = pages > 1 ? `
      <div class="flex items-center gap-1.5 justify-between flex-wrap pt-4">
        <span class="text-xs text-muted">نمایش ${faNum((page - 1) * pageSize + 1)} تا ${faNum(Math.min(page * pageSize, cfg.rows.length))} از ${faNum(cfg.rows.length)} مورد</span>
        <div class="flex items-center gap-1">
          <button class="pagination-btn ${page === 1 ? 'opacity-40 pointer-events-none' : ''}" data-pg="prev" aria-label="قبلی"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button>
          ${pageButtons(page, pages)}
          <button class="pagination-btn ${page === pages ? 'opacity-40 pointer-events-none' : ''}" data-pg="next" aria-label="بعدی"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></button>
        </div>
      </div>` : '';

    container.innerHTML = `
      <div class="tbl-wrap">
        <table class="tbl">
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </div>
      ${pager}`;
  };

  const pageButtons = (cur: number, total: number): string => {
    const nums = new Set<number>([1, total, cur, cur - 1, cur + 1]);
    const list = [...nums].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
    let out = '';
    let prev = 0;
    for (const n of list) {
      if (n - prev > 1) out += `<span class="pagination-btn pointer-events-none">…</span>`;
      out += `<button class="pagination-btn ${n === cur ? 'active' : ''}" data-pg="${n}">${faNum(n)}</button>`;
      prev = n;
    }
    return out;
  };

  container.onclick = (e) => {
    const t = e.target as HTMLElement;
    const sortBtn = t.closest<HTMLElement>('[data-sort]');
    if (sortBtn) {
      const k = sortBtn.dataset.sort!;
      sortDir = sortKey === k && sortDir === 1 ? -1 : 1;
      sortKey = k;
      build();
      return;
    }
    const pgBtn = t.closest<HTMLElement>('[data-pg]');
    if (pgBtn) {
      const v = pgBtn.dataset.pg!;
      const pages = Math.max(1, Math.ceil(cfg.rows.length / pageSize));
      if (v === 'prev') page = Math.max(1, page - 1);
      else if (v === 'next') page = Math.min(pages, page + 1);
      else page = Number(v);
      build();
    }
  };
  build();
}

/* ================= حالت‌های UI ================= */
export const emptyStateHTML = (icon: string, text: string): string => `
  <div class="empty-state">
    <span class="kpi-icon w-16 h-16 rounded-2xl bg-cream text-muted/60 mb-3">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
    </span>
    <p class="text-sm font-medium">${esc(text)}</p>
  </div>`;

export function skeletonTable(container: HTMLElement, rows = 5, cols = 5): void {
  container.innerHTML = `
    <div class="tbl-wrap">
      <table class="tbl"><thead><tr>${'<th><span class="skeleton h-3 w-24 block"></span></th>'.repeat(cols)}</tr></thead>
      <tbody>${Array.from({ length: rows }, () => `<tr>${'<td><span class="skeleton h-3 w-full block"></span></td>'.repeat(cols)}</tr>`).join('')}</tbody>
      </table>
    </div>`;
}

/* ================= فرم‌ها ================= */
/** اعتبارسنجی فرم با ویژگی‌های data-required، data-minnum، data-type="number|phone|email" */
export function validateForm(form: HTMLFormElement): boolean {
  let ok = true;
  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-validate]').forEach((inp) => {
    clearError(inp);
    const v = inp.value.trim();
    const rules = (inp.dataset.validate ?? '').split('|').filter(Boolean);
    let msg = '';
    for (const r of rules) {
      if (r === 'required' && !v) { msg = 'این فیلد الزامی است'; break; }
      if (r.startsWith('min:')) {
        const n = Number(r.slice(4));
        if (inp.type === 'number' ? Number(v) < n : v.length < n) { msg = r.includes('/') ? r.split('/')[1] : `حداقل ${faNum(n)} کاراکتر وارد کنید`; break; }
      }
      if (r.startsWith('maxnum:')) {
        const n = Number(r.slice(7));
        if (v && Number(v) > n) { msg = `حداکثر مقدار مجاز ${faNum(n)}`; break; }
      }
      if (r === 'number' && v && (Number.isNaN(Number(v)) || Number(v) < 0)) { msg = 'عدد معتبر وارد کنید'; break; }
      if (r === 'phone' && v && !/^0\d{10}$/.test(v.replace(/\u06F0-\u06F9/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))))) {
        msg = 'شماره تماس ۱۱ رقمی معتبر وارد کنید (مثال: ۰۹۱۲۱۲۳۴۵۶۷)'; break;
      }
    }
    if (msg) { ok = false; showError(inp, msg); }
  });
  return ok;
}

function showError(inp: Element, msg: string): void {
  inp.classList.add('input-error');
  const err = el(`<div class="form-error">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
    ${esc(msg)}</div>`);
  (inp.closest('.field') ?? inp.parentElement)?.append(err);
}
export function clearError(inp: Element): void {
  inp.classList.remove('input-error');
  (inp.closest('.field') ?? inp.parentElement)?.querySelectorAll('.form-error').forEach((e) => e.remove());
}

/** مقادیر فرم به‌صورت آبجکت */
export function formValues(form: HTMLFormElement): Record<string, string> {
  const out: Record<string, string> = {};
  new FormData(form).forEach((v, k) => { if (typeof v === 'string') out[k] = v.trim(); });
  return out;
}

/* ================= دراپ‌داون ================= */
export function initDropdowns(scope: ParentNode = document): void {
  scope.querySelectorAll<HTMLElement>('.dropdown').forEach((dd) => {
    if (dd.dataset.ddInit) return;
    dd.dataset.ddInit = '1';
    const btn = dd.querySelector<HTMLElement>('[data-dd-toggle]');
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.dropdown.open').forEach((o) => { if (o !== dd) o.classList.remove('open'); });
      dd.classList.toggle('open');
    });
  });
  if (!document.body.dataset.ddOutside) {
    document.body.dataset.ddOutside = '1';
    document.addEventListener('click', () => document.querySelectorAll('.dropdown.open').forEach((o) => o.classList.remove('open')));
  }
}

/* ================= سوییچ ================= */
export function toggleSwitch(sw: HTMLElement): boolean {
  const on = sw.classList.toggle('on');
  const input = sw.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (input) input.checked = on;
  return on;
}

/* ================= چاپ ================= */
export function printHTML(inner: string): void {
  let area = document.getElementById('print-area');
  if (!area) {
    area = el(`<div id="print-area" class="hidden print:block"></div>`);
    document.body.append(area);
  }
  area.innerHTML = inner;
  window.print();
  setTimeout(() => { area!.innerHTML = ''; }, 600);
}

/** نشان وضعیت سفارش (برای جاهایی که فقط متن لازمه) */
export const orderStatusCell = (s: OrderStatus): string => statusBadge(s);
