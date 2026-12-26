/** مدیریت مشتریان — فهرست با آمار خرید، جزئیات و تاریخچه سفارش‌ها */
import { all, update, logActivity } from '../core/store';
import type { Customer, Order } from '../../seed';
import { money, faNum, esc, fmtDate, fmtDateTime, statusBadge, type OrderStatus } from '../core/utils';
import { renderTable, openModal, toast, type Column } from '../core/ui';

interface Filt { q: string; status: string }
const F: Filt = { q: '', status: '' };

export function init(): void {
  const root = document.getElementById('customers-root');
  if (!root) return;

  root.innerHTML = `
    <div>
      <h1 class="page-title">مشتریان</h1>
      <p class="page-sub">فهرست مشتریان، آمار خرید و تاریخچه سفارش‌ها</p>
    </div>
    <div class="card card-pad !p-4 flex flex-wrap items-end gap-3">
      <div class="field min-w-52 flex-1">
        <label class="label" for="cu-q">جست‌وجو</label>
        <input class="input" id="cu-q" type="search" placeholder="نام یا شماره تماس…" />
      </div>
      <div class="field">
        <label class="label" for="cu-status">وضعیت</label>
        <select class="input" id="cu-status">
          <option value="">همه</option>
          <option value="vip">مشتری ویژه</option>
          <option value="active">عادی</option>
          <option value="blocked">مسدود</option>
        </select>
      </div>
    </div>
    <div class="card card-pad"><div id="customers-table"></div></div>`;

  const table = document.getElementById('customers-table')!;

  const filtered = (): { c: Customer; orders: number; total: number; last: string }[] => {
    let cs = all<Customer>('customers');
    if (F.q) {
      const q = F.q.trim().toLowerCase();
      cs = cs.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
    }
    if (F.status) cs = cs.filter((c) => c.status === F.status);
    const orders = all<Order>('orders');
    return cs.map((c) => {
      const mine = orders.filter((o) => o.phone === c.phone && o.status !== 'cancelled');
      return {
        c,
        orders: mine.length,
        total: mine.reduce((s, o) => s + o.total, 0),
        last: mine[0]?.createdAt ?? '',
      };
    }).sort((a, b) => b.total - a.total);
  };

  const STATUS_LBL: Record<string, string> = { vip: 'مشتری ویژه', active: 'عادی', blocked: 'مسدود' };
  const statusBadgeCu = (s: string): string =>
    s === 'vip' ? '<span class="badge badge-amber">⭐ مشتری ویژه</span>' : s === 'blocked' ? '<span class="badge badge-red">مسدود</span>' : '<span class="badge badge-green">عادی</span>';

  const columns: Column<{ c: Customer; orders: number; total: number; last: string } & { id: string }>[] = [
    { key: 'name', label: 'مشتری', sortable: true, render: (r) => `
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-full bg-cream-100 text-ink flex items-center justify-center font-bold text-sm">${esc(r.c.name.charAt(0))}</span>
        <div class="leading-5">
          <div class="font-semibold text-ink">${esc(r.c.name)}</div>
          <div class="text-[11px] text-muted" dir="ltr">${esc(r.c.phone)}</div>
        </div>
      </div>` },
    { key: 'status', label: 'وضعیت', sortable: true, render: (r) => statusBadgeCu(r.c.status) },
    { key: 'orders', label: 'سفارش‌ها', sortable: true, render: (r) => `<span class="badge badge-gray">${faNum(r.orders)} سفارش</span>` },
    { key: 'total', label: 'مجموع خرید', sortable: true, render: (r) => `<span class="font-semibold">${money(r.total)}</span>` },
    { key: 'last', label: 'آخرین سفارش', sortable: true, render: (r) => `<span class="text-xs text-muted">${r.last ? fmtDate(r.last) : '—'}</span>` },
    { key: 'joined', label: 'عضویت', sortable: false, render: (r) => `<span class="text-xs text-muted">${fmtDate(r.c.joinedAt)}</span>` },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (r) => `
      <div class="row-actions">
        <button class="btn btn-sm btn-outline" data-view="${r.c.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>
          جزئیات
        </button>
        <button type="button" class="switch ${r.c.status !== 'blocked' ? 'on' : ''}" data-toggle="${r.c.id}" title="${r.c.status === 'blocked' ? 'رفع مسدودی' : 'مسدود کردن'}"></button>
      </div>` },
  ];

  const refresh = () => renderTable(table, { columns, rows: filtered().map((r) => ({ ...r, id: r.c.id })), pageSize: 10, emptyText: 'مشتری‌ای یافت نشد' });

  table.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const tg = t.closest<HTMLElement>('[data-toggle]');
    if (tg) {
      const c = all<Customer>('customers').find((x) => x.id === tg.dataset.toggle)!;
      const next = c.status === 'blocked' ? 'active' : 'blocked';
      update<Customer>('customers', c.id, { status: next });
      toast(next === 'blocked' ? `«${c.name}» مسدود شد` : `مسدودی «${c.name}» برداشته شد`);
      logActivity(`وضعیت مشتری «${c.name}» را تغییر داد`, 'مشتریان');
      refresh();
      return;
    }
    const btn = t.closest<HTMLElement>('[data-view]');
    if (btn) openDetail(btn.dataset.view!);
  });

  function openDetail(id: string): void {
    const c = all<Customer>('customers').find((x) => x.id === id);
    if (!c) return;
    const orders = all<Order>('orders').filter((o) => o.phone === c.phone);
    const done = orders.filter((o) => o.status !== 'cancelled');
    openModal({
      title: `مشتری: ${c.name}`,
      size: 'lg',
      body: `
        <div class="grid sm:grid-cols-3 gap-3 mb-5">
          <div class="rounded-xl bg-cream p-4 text-center"><div class="text-2xl font-extrabold text-ink">${faNum(done.length)}</div><div class="text-xs text-muted mt-1">سفارش موفق</div></div>
          <div class="rounded-xl bg-cream p-4 text-center"><div class="text-2xl font-extrabold text-brand-600">${money(done.reduce((s, o) => s + o.total, 0))}</div><div class="text-xs text-muted mt-1">مجموع خرید</div></div>
          <div class="rounded-xl bg-cream p-4 text-center"><div class="text-2xl font-extrabold text-ink">${money(done.length ? Math.round(done.reduce((s, o) => s + o.total, 0) / done.length) : 0)}</div><div class="text-xs text-muted mt-1">میانگین هر سفارش</div></div>
        </div>
        <div class="rounded-xl border border-line/70 p-4 mb-5 text-sm space-y-2">
          <div class="flex justify-between gap-3"><span class="text-muted text-xs">وضعیت</span>${statusBadgeCu(c.status)}</div>
          <div class="flex justify-between gap-3"><span class="text-muted text-xs">تلفن</span><a href="tel:${esc(c.phone)}" class="font-semibold text-brand-600" dir="ltr">${esc(c.phone)}</a></div>
          <div class="flex justify-between gap-3"><span class="text-muted text-xs">تاریخ عضویت</span><span class="font-semibold text-xs">${fmtDate(c.joinedAt)}</span></div>
          <div class="pt-1"><span class="text-muted text-xs block mb-1">آدرس پیش‌فرض</span><p class="text-xs leading-6 bg-cream rounded-lg p-2.5">${esc(c.address)}</p></div>
        </div>
        <h3 class="text-sm font-bold text-ink mb-3">تاریخچه سفارش‌ها (${faNum(orders.length)})</h3>
        <div class="tbl-wrap rounded-xl border border-line/70">
          <table class="tbl">
            <thead><tr><th>شماره</th><th>مبلغ</th><th>وضعیت</th><th>تاریخ</th></tr></thead>
            <tbody>
              ${orders.length ? orders.slice(0, 10).map((o) => `
                <tr>
                  <td class="font-bold text-brand-600" dir="ltr">#${faNum(o.no)}</td>
                  <td class="font-semibold">${money(o.total)}</td>
                  <td>${statusBadge(o.status as OrderStatus)}</td>
                  <td class="text-xs text-muted">${fmtDateTime(o.createdAt)}</td>
                </tr>`).join('') : '<tr><td colspan="4" class="text-center text-xs text-muted py-6">سفارشی ثبت نشده</td></tr>'}
            </tbody>
          </table>
        </div>`,
      footer: `<button type="button" class="btn btn-primary" data-close>بستن</button>`,
    });
  }

  document.getElementById('cu-q')!.addEventListener('input', (e) => { F.q = (e.target as HTMLInputElement).value; refresh(); });
  document.getElementById('cu-status')!.addEventListener('change', (e) => { F.status = (e.target as HTMLSelectElement).value; refresh(); });

  refresh();
}
