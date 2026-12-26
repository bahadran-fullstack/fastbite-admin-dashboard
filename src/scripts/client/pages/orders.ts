/** مدیریت سفارش‌ها — فهرست، فیلتر، جزئیات، تغییر وضعیت، یادداشت، چاپ رسید و CSV */
import { all, update, logActivity, getSession } from '../core/store';
import type { Order } from '../../seed';
import {
  money, faNum, fmtDateTime, fmtTime, esc, statusBadge, ORDER_STATUS,
  STATUS_FLOW, type OrderStatus, exportCSV, asset,
} from '../core/utils';
import { renderTable, openModal, toast, type Column, type ModalHandle } from '../core/ui';

const STATUS_ICONS: Record<string, string> = {
  new: '🔔', confirmed: '✔', preparing: '👨‍🍳', ready: '📦', dispatched: '🛵', completed: '✅', cancelled: '❌',
};

interface Filters { q: string; status: string; from: string; to: string }
const F: Filters = { q: '', status: '', from: '', to: '' };

export function init(): void {
  const root = document.getElementById('orders-root');
  if (!root) return;

  /* پارامترهای ورودی از سایر صفحات */
  const params = new URLSearchParams(location.search);
  F.q = params.get('q') ?? '';
  F.status = params.get('status') ?? '';
  const openNo = params.get('open');

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">سفارش‌ها</h1>
        <p class="page-sub">مدیریت، پیگیری و تغییر وضعیت سفارش‌های رستوران</p>
      </div>
      <button type="button" id="csv-btn" class="btn btn-outline">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
        خروجی CSV
      </button>
    </div>

    <div class="card card-pad !p-4 flex flex-wrap items-end gap-3">
      <div class="field min-w-48 flex-1">
        <label class="label" for="f-q">جست‌وجو</label>
        <input class="input" id="f-q" type="search" placeholder="شماره سفارش یا نام مشتری…" value="${esc(F.q)}" />
      </div>
      <div class="field">
        <label class="label" for="f-status">وضعیت</label>
        <select class="input" id="f-status">
          <option value="">همه وضعیت‌ها</option>
          ${Object.entries(ORDER_STATUS).map(([k, v]) => `<option value="${k}" ${F.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="label" for="f-from">از تاریخ</label>
        <input class="input" id="f-from" type="date" value="${F.from}" />
      </div>
      <div class="field">
        <label class="label" for="f-to">تا تاریخ</label>
        <input class="input" id="f-to" type="date" value="${F.to}" />
      </div>
      <button type="button" id="f-clear" class="btn btn-ghost h-10">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9 9 0 0 0-6.8 3.1L3 8"/><path d="M3 3v5h5"/></svg>
        حذف فیلترها
      </button>
    </div>

    <div class="card card-pad">
      <div id="orders-summary" class="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-muted mb-4"></div>
      <div id="orders-table"></div>
    </div>`;

  const table = document.getElementById('orders-table')!;
  const summary = document.getElementById('orders-summary')!;

  const filtered = (): Order[] => {
    let rows = all<Order>('orders');
    if (F.q) {
      const q = F.q.trim().toLowerCase();
      rows = rows.filter((o) => String(o.no).includes(q) || o.customerName.toLowerCase().includes(q));
    }
    if (F.status) rows = rows.filter((o) => o.status === F.status);
    if (F.from) rows = rows.filter((o) => o.createdAt >= new Date(F.from).toISOString());
    if (F.to) {
      const to = new Date(F.to); to.setDate(to.getDate() + 1);
      rows = rows.filter((o) => o.createdAt <= to.toISOString());
    }
    return rows;
  };

  const columns: Column<Order>[] = [
    { key: 'no', label: 'شماره', sortable: true, render: (o) => `<span class="font-bold text-brand-600" dir="ltr">#${faNum(o.no)}</span>` },
    { key: 'customerName', label: 'مشتری', sortable: true, render: (o) => `
      <div class="leading-5">
        <div class="font-semibold text-ink">${esc(o.customerName)}</div>
        <div class="text-[11px] text-muted" dir="ltr">${esc(o.phone)}</div>
      </div>` },
    { key: 'itemsCount', label: 'اقلام', render: (o) => `<span class="badge badge-gray">${faNum(o.items.reduce((s, i) => s + i.qty, 0))} عدد</span>` },
    { key: 'total', label: 'مبلغ نهایی', sortable: true, render: (o) => `<span class="font-semibold">${money(o.total)}</span>` },
    { key: 'status', label: 'وضعیت', sortable: true, render: (o) => statusBadge(o.status as OrderStatus) },
    { key: 'createdAt', label: 'تاریخ ثبت', sortable: true, render: (o) => `
      <div class="text-xs leading-5 text-muted">
        <div>${fmtDateTime(o.createdAt).split('،')[1] ?? fmtDateTime(o.createdAt)}</div>
        <div dir="ltr">${fmtTime(o.createdAt)}</div>
      </div>` },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (o) => `
      <div class="row-actions">
        <button type="button" class="btn btn-sm btn-outline" data-view="${o.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg>
          جزئیات
        </button>
      </div>` },
  ];

  const refresh = () => {
    const rows = filtered();
    const revenue = rows.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
    summary.innerHTML = `
      <span>نتایج: <b class="text-ink">${faNum(rows.length)}</b> سفارش</span>
      <span>مجموع فروش: <b class="text-ink">${money(revenue)}</b></span>
      <span>لغوشده: <b class="text-ink">${faNum(rows.filter((o) => o.status === 'cancelled').length)}</b></span>`;
    renderTable(table, {
      columns,
      rows,
      pageSize: 10,
      emptyIcon: 'inbox',
      emptyText: 'سفارشی با این فیلترها پیدا نشد — فیلترها را تغییر دهید',
    });
  };

  /* فیلترها */
  document.getElementById('f-q')!.addEventListener('input', (e) => { F.q = (e.target as HTMLInputElement).value; refresh(); });
  document.getElementById('f-status')!.addEventListener('change', (e) => { F.status = (e.target as HTMLSelectElement).value; refresh(); });
  document.getElementById('f-from')!.addEventListener('change', (e) => { F.from = (e.target as HTMLInputElement).value; refresh(); });
  document.getElementById('f-to')!.addEventListener('change', (e) => { F.to = (e.target as HTMLInputElement).value; refresh(); });
  document.getElementById('f-clear')!.addEventListener('click', () => {
    F.q = F.status = F.from = F.to = '';
    (document.getElementById('f-q') as HTMLInputElement).value = '';
    (document.getElementById('f-status') as HTMLSelectElement).value = '';
    (document.getElementById('f-from') as HTMLInputElement).value = '';
    (document.getElementById('f-to') as HTMLInputElement).value = '';
    refresh();
  });

  document.getElementById('csv-btn')!.addEventListener('click', () => {
    const rows = filtered();
    exportCSV('fastbite-orders.csv', ['شماره سفارش', 'مشتری', 'تلفن', 'وضعیت', 'مبلغ کل (تومان)', 'تخفیف', 'کد تخفیف', 'هزینه ارسال', 'روش پرداخت', 'تاریخ ثبت'],
      rows.map((o) => [o.no, o.customerName, o.phone, ORDER_STATUS[o.status as OrderStatus].label, o.total, o.discount, o.couponCode ?? '', o.deliveryFee, o.paymentMethod, o.createdAt]));
    logActivity('خروجی CSV سفارش‌ها را دانلود کرد', 'سفارش‌ها');
    toast('فایل CSV سفارش‌ها دانلود شد');
  });

  /* باز کردن مودال جزئیات */
  table.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
    if (btn) openDetail(btn.dataset.view!);
  });

  refresh();
  if (openNo) {
    const o = all<Order>('orders').find((x) => String(x.no) === openNo);
    if (o) openDetail(o.id);
  }

  function openDetail(id: string): void {
    const o = all<Order>('orders').find((x) => x.id === id);
    if (!o) return;
    const session = getSession();
    const flow = STATUS_FLOW[o.status as OrderStatus] ?? [];

    const m: ModalHandle = openModal({
      title: `سفارش #${faNum(o.no)}`,
      size: 'xl',
      body: `
        <div class="grid lg:grid-cols-[1.5fr,1fr] gap-6">
          <!-- اقلام و مبلغ -->
          <div class="space-y-5">
            <div>
              <h3 class="text-sm font-bold text-ink mb-3 flex items-center gap-2">اقلام سفارش</h3>
              <div class="rounded-xl border border-line/70 overflow-hidden">
                <table class="tbl">
                  <thead><tr><th>محصول</th><th>قیمت واحد</th><th>تعداد</th><th>جمع</th></tr></thead>
                  <tbody>
                    ${o.items.map((it) => `
                      <tr>
                        <td class="font-medium">${esc(it.name)}</td>
                        <td class="text-muted text-xs">${money(it.price)}</td>
                        <td><span class="badge badge-gray">×${faNum(it.qty)}</span></td>
                        <td class="font-semibold">${money(it.price * it.qty)}</td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="rounded-xl bg-cream p-4 text-sm space-y-2">
              <div class="flex justify-between"><span class="text-muted">جمع اقلام</span><span class="font-semibold">${money(o.subtotal)}</span></div>
              ${o.discount > 0 ? `<div class="flex justify-between text-emerald-700"><span>تخفیف ${o.couponCode ? `(${esc(o.couponCode)})` : ''}</span><span class="font-semibold">− ${money(o.discount)}</span></div>` : ''}
              <div class="flex justify-between"><span class="text-muted">هزینه ارسال</span><span class="font-semibold">${money(o.deliveryFee)}</span></div>
              <div class="flex justify-between pt-2 border-t border-line text-base"><span class="font-bold">مبلغ نهایی</span><span class="font-extrabold text-brand-600">${money(o.total)}</span></div>
            </div>

            <!-- یادداشت‌ها -->
            <div>
              <h3 class="text-sm font-bold text-ink mb-3 flex items-center gap-2">یادداشت‌ها</h3>
              <div id="notes-list" class="space-y-2.5 mb-3">
                ${o.notes.length ? o.notes.map((n) => `
                  <div class="flex gap-2.5 items-start rounded-xl border border-line/70 bg-white p-3">
                    <span class="text-base">📝</span>
                    <div class="text-xs leading-5 flex-1">
                      <div class="text-ink">${esc(n.text)}</div>
                      <div class="text-muted mt-1">${esc(n.author)} · ${fmtDateTime(n.at)}</div>
                    </div>
                  </div>`).join('') : `<p class="text-xs text-muted">یادداشتی ثبت نشده است.</p>`}
              </div>
              <div class="flex gap-2">
                <input class="input flex-1" id="note-input" placeholder="یادداشت جدید…" />
                <button type="button" class="btn btn-outline" id="note-add">ثبت یادداشت</button>
              </div>
            </div>
          </div>

          <!-- اطلاعات مشتری و وضعیت -->
          <div class="space-y-5">
            <div class="rounded-xl border border-line/70 p-4">
              <h3 class="text-sm font-bold text-ink mb-3">اطلاعات مشتری</h3>
              <div class="space-y-2.5 text-sm">
                <div class="flex justify-between gap-3"><span class="text-muted text-xs">نام</span><span class="font-semibold">${esc(o.customerName)}</span></div>
                <div class="flex justify-between gap-3"><span class="text-muted text-xs">تلفن</span><a href="tel:${esc(o.phone)}" class="font-semibold text-brand-600" dir="ltr">${esc(o.phone)}</a></div>
                <div class="pt-1">
                  <span class="text-muted text-xs block mb-1">آدرس ارسال</span>
                  <p class="text-xs leading-6 text-ink bg-cream rounded-lg p-2.5">${esc(o.address)}</p>
                </div>
                <div class="flex justify-between gap-3"><span class="text-muted text-xs">روش پرداخت</span><span class="font-semibold">${esc(o.paymentMethod)}</span></div>
                <div class="flex justify-between gap-3"><span class="text-muted text-xs">زمان ثبت</span><span class="font-semibold text-xs">${fmtDateTime(o.createdAt)}</span></div>
              </div>
            </div>

            <div class="rounded-xl border border-line/70 p-4">
              <h3 class="text-sm font-bold text-ink mb-3">تاریخچه وضعیت</h3>
              <ol class="relative space-y-3.5 ps-5 before:absolute before:inset-y-1 before:start-[7px] before:w-0.5 before:bg-line" id="timeline">
                ${[...o.timeline].reverse().map((t, i, arr) => `
                  <li class="relative">
                    <span class="absolute -start-5 top-1 w-3.5 h-3.5 rounded-full ${i === 0 ? 'bg-brand-600 ring-4 ring-brand-100' : 'bg-cream-100 border-2 border-line'}"></span>
                    <div class="text-xs">
                      <span class="font-bold ${i === 0 ? 'text-brand-600' : 'text-ink'}">${ORDER_STATUS[t.status as OrderStatus]?.label ?? t.status}</span>
                      <span class="text-muted block mt-0.5">${fmtDateTime(t.at)}</span>
                    </div>
                  </li>`).join('')}
              </ol>
            </div>

            ${flow.length ? `
              <div class="rounded-xl border border-line/70 p-4">
                <h3 class="text-sm font-bold text-ink mb-3">تغییر وضعیت</h3>
                <div class="flex flex-wrap gap-2" id="status-actions">
                  ${flow.map((s) => `
                    <button type="button" class="btn btn-sm ${s === 'cancelled' ? 'btn-danger' : 'btn-primary'}" data-set-status="${s}">
                      ${STATUS_ICONS[s] ?? ''} ${ORDER_STATUS[s].label}
                    </button>`).join('')}
                </div>
                <p class="text-[11px] text-muted mt-3">وضعیت فعلی: ${ORDER_STATUS[o.status as OrderStatus].label}</p>
              </div>` : `
              <div class="rounded-xl bg-cream p-4 text-xs text-muted">این سفارش در وضعیت نهایی است و امکان تغییر وضعیت ندارد.</div>`}
          </div>
        </div>`,
      footer: `
        <button type="button" class="btn btn-outline" data-print>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>
          چاپ رسید
        </button>
        <button type="button" class="btn btn-primary" data-close>بستن</button>`,
    });

    /* یادداشت جدید */
    m.root.addEventListener('click', (e) => {
      const addBtn = (e.target as HTMLElement).closest('#note-add');
      if (addBtn) {
        const inp = m.root.querySelector<HTMLInputElement>('#note-input');
        const text = (inp?.value ?? '').trim();
        if (!text) { toast('متن یادداشت را وارد کنید', 'error'); return; }
        const cur = all<Order>('orders').find((x) => x.id === o.id)!;
        cur.notes.push({ text, at: new Date().toISOString(), author: session?.userName ?? 'مدیر' });
        update<Order>('orders', o.id, { notes: cur.notes });
        logActivity(`یادداشتی برای سفارش #${faNum(cur.no)} ثبت کرد`, 'سفارش‌ها');
        toast('یادداشت ثبت شد');
        inp!.value = '';
        const list = m.root.querySelector('#notes-list')!;
        const empty = list.querySelector('p');
        if (empty) empty.remove();
        list.insertAdjacentHTML('beforeend', `
          <div class="flex gap-2.5 items-start rounded-xl border border-line/70 bg-white p-3">
            <span class="text-base">📝</span>
            <div class="text-xs leading-5 flex-1">
              <div class="text-ink">${esc(text)}</div>
              <div class="text-muted mt-1">${esc(session?.userName ?? 'مدیر')} · همین الان</div>
            </div>
          </div>`);
        refresh();
        return;
      }

      /* تغییر وضعیت */
      const stBtn = (e.target as HTMLElement).closest<HTMLElement>('[data-set-status]');
      if (stBtn) {
        const next = stBtn.dataset.setStatus as OrderStatus;
        const cur = all<Order>('orders').find((x) => x.id === o.id)!;
        const timeline = [...cur.timeline, { status: next, at: new Date().toISOString() }];
        update<Order>('orders', o.id, { status: next, timeline });
        logActivity(`وضعیت سفارش #${faNum(cur.no)} را به «${ORDER_STATUS[next].label}» تغییر داد`, 'سفارش‌ها');
        toast(`وضعیت سفارش به «${ORDER_STATUS[next].label}» تغییر کرد`);
        m.close();
        refresh();
        return;
      }

      /* چاپ رسید */
      const printBtn = (e.target as HTMLElement).closest('[data-print]');
      if (printBtn) printReceipt(o);
    });
  }

  /** چاپ رسید سفارش (فقط بخش print-area چاپ می‌شود) */
  function printReceipt(o: Order): void {
    const st = getSettingsLabel();
    const html = `
      <div style="font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;max-width:420px;margin:0 auto">
        <div style="text-align:center;border-bottom:2px dashed #999;padding-bottom:12px;margin-bottom:12px">
          <div style="font-size:20px;font-weight:800">${esc(st)}</div>
          <div style="font-size:12px;color:#555;margin-top:4px">رسید سفارش</div>
        </div>
        <div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:4px"><span>شماره سفارش:</span><b dir="ltr">#${faNum(o.no)}</b></div>
        <div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:4px"><span>تاریخ:</span><b>${fmtDateTime(o.createdAt)}</b></div>
        <div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:4px"><span>مشتری:</span><b>${esc(o.customerName)} — ${esc(o.phone)}</b></div>
        <div style="font-size:12px;display:flex;justify-content:space-between;margin-bottom:8px"><span>وضعیت:</span><b>${ORDER_STATUS[o.status as OrderStatus].label}</b></div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;margin:8px 0">
          <thead><tr style="border-bottom:1px solid #999"><th style="text-align:right;padding:4px">محصول</th><th style="padding:4px">تعداد</th><th style="text-align:left;padding:4px">جمع</th></tr></thead>
          <tbody>
            ${o.items.map((it) => `<tr style="border-bottom:1px dashed #ddd"><td style="text-align:right;padding:4px">${esc(it.name)}</td><td style="text-align:center;padding:4px">${faNum(it.qty)}</td><td style="text-align:left;padding:4px">${faNum(it.price * it.qty)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div style="font-size:12px;display:flex;justify-content:space-between;margin:4px 0"><span>جمع اقلام</span><b>${faNum(o.subtotal)} تومان</b></div>
        ${o.discount ? `<div style="font-size:12px;display:flex;justify-content:space-between;margin:4px 0;color:#0a7a3d"><span>تخفیف</span><b>−${faNum(o.discount)} تومان</b></div>` : ''}
        <div style="font-size:12px;display:flex;justify-content:space-between;margin:4px 0"><span>هزینه ارسال</span><b>${faNum(o.deliveryFee)} تومان</b></div>
        <div style="font-size:14px;display:flex;justify-content:space-between;border-top:2px solid #999;padding-top:8px;margin-top:8px"><b>مبلغ نهایی</b><b>${faNum(o.total)} تومان</b></div>
        <div style="text-align:center;font-size:11px;color:#777;margin-top:14px">با تشکر از انتخاب شما — فست‌بایت</div>
      </div>`;
    printArea(html);
    logActivity(`رسید سفارش #${faNum(o.no)} را چاپ کرد`, 'سفارش‌ها');
  }
}

function getSettingsLabel(): string {
  try {
    // جلوگیری از import چرخشی — مستقیم از localStorage
    const s = JSON.parse(localStorage.getItem('fb_settings') ?? '{}');
    return s.brandName ?? 'فست‌بایت';
  } catch {
    return 'فست‌بایت';
  }
}

function printArea(html: string): void {
  let area = document.getElementById('print-area');
  if (!area) {
    area = document.createElement('div');
    area.id = 'print-area';
    area.className = 'hidden print:block';
    document.body.append(area);
  }
  area.innerHTML = html;
  window.print();
  setTimeout(() => { area!.innerHTML = ''; }, 600);
}
