/** مدیریت نظرات مشتریان — تأیید، رد، پاسخ و حذف با فیلتر وضعیت */
import { all, update, remove, logActivity } from '../core/store';
import type { Comment, Product } from '../../seed';
import { faNum, esc, fmtDateTime, timeAgo } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, type Column } from '../core/ui';

const STATUS = {
  pending: { label: 'در انتظار', badge: 'badge-amber' },
  approved: { label: 'تأییدشده', badge: 'badge-green' },
  rejected: { label: 'ردشده', badge: 'badge-red' },
} as const;

let F = 'pending';

export function init(): void {
  const root = document.getElementById('comments-root');
  if (!root) return;

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">نظرات مشتریان</h1>
        <p class="page-sub">بررسی و مدیریت نظرات ثبت‌شده روی محصولات</p>
      </div>
      <div class="flex gap-1.5" id="comments-tabs">
        ${Object.entries(STATUS).map(([k, v]) => `<button type="button" class="tab-btn ${k === 'pending' ? 'active' : ''}" data-tab="${k}">${v.label} <span id="cnt-${k}"></span></button>`).join('')}
      </div>
    </div>
    <div class="card card-pad"><div id="comments-table"></div></div>`;

  const table = document.getElementById('comments-table')!;

  const productName = (id: string | null): string => (id ? all<Product>('products').find((p) => p.id === id)?.name ?? '—' : 'وب‌سایت');
  const stars = (n: number): string => '★'.repeat(n) + '<span class="opacity-30">' + '★'.repeat(5 - n) + '</span>';

  const columns: Column<Comment>[] = [
    { key: 'customerName', label: 'مشتری', sortable: true, render: (c) => `
      <div class="flex items-center gap-2.5">
        <span class="w-9 h-9 rounded-full bg-cream-100 flex items-center justify-center text-xs font-bold">${esc(c.customerName.charAt(0))}</span>
        <div class="leading-5">
          <div class="font-semibold text-ink text-sm">${esc(c.customerName)}</div>
          <div class="text-[10px] text-muted">${timeAgo(c.createdAt)}</div>
        </div>
      </div>` },
    { key: 'productId', label: 'محصول', render: (c) => `<span class="text-xs">${esc(productName(c.productId))}</span>` },
    { key: 'rating', label: 'امتیاز', sortable: true, render: (c) => `<span class="text-gold-500 text-sm tracking-tight" title="${faNum(c.rating)} از ۵">${stars(c.rating)}</span>` },
    { key: 'text', label: 'متن نظر', render: (c) => `<p class="text-xs leading-6 max-w-96">${esc(c.text)}</p>` },
    { key: 'status', label: 'وضعیت', sortable: true, render: (c) => `<span class="badge ${STATUS[c.status].badge}">${STATUS[c.status].label}</span>` },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (c) => `
      <div class="row-actions">
        ${c.status === 'pending' ? `
          <button class="btn btn-sm btn-primary" data-approve="${c.id}" title="تأیید">تأیید</button>
          <button class="btn btn-sm btn-outline !text-red-600" data-reject="${c.id}" title="رد">رد</button>` : ''}
        ${c.status !== 'rejected' ? `<button class="icon-btn !w-8 !h-8" data-reply="${c.id}" title="پاسخ"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/></svg></button>` : ''}
        <button class="icon-btn !w-8 !h-8 !text-red-500 hover:!bg-red-50" data-del="${c.id}" title="حذف"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>` },
  ];

  const refresh = () => {
    const cs = all<Comment>('comments');
    Object.entries(STATUS).forEach(([k]) => {
      const el = document.getElementById(`cnt-${k}`);
      if (el) el.textContent = `(${faNum(cs.filter((c) => c.status === k).length)})`;
    });
    renderTable(table, {
      columns,
      rows: cs.filter((c) => F === 'all' || c.status === F),
      pageSize: 10,
      emptyText: 'نظری در این وضعیت وجود ندارد',
    });
  };

  document.getElementById('comments-tabs')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    if (!b) return;
    F = b.dataset.tab!;
    document.querySelectorAll('#comments-tabs .tab-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    refresh();
  });

  table.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const ap = t.closest<HTMLElement>('[data-approve]');
    if (ap) { setStatus(ap.dataset.approve!, 'approved'); return; }
    const rj = t.closest<HTMLElement>('[data-reject]');
    if (rj) { setStatus(rj.dataset.reject!, 'rejected'); return; }
    const rp = t.closest<HTMLElement>('[data-reply]');
    if (rp) { openReply(rp.dataset.reply!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const c = all<Comment>('comments').find((x) => x.id === dl.dataset.del)!;
      const ok = await confirmDialog({ title: 'حذف نظر', text: `نظر «${c.customerName}» حذف شود؟`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('comments', c.id);
      logActivity(`نظر مشتری «${c.customerName}» را حذف کرد`, 'نظرات');
      toast('نظر حذف شد');
      refresh();
    }
  });

  function setStatus(id: string, status: Comment['status']): void {
    const c = all<Comment>('comments').find((x) => x.id === id)!;
    update<Comment>('comments', id, { status });
    logActivity(`نظر «${c.customerName}» را ${status === 'approved' ? 'تأیید' : 'رد'} کرد`, 'نظرات');
    toast(status === 'approved' ? 'نظر تأیید شد' : 'نظر رد شد');
    refresh();
  }

  function openReply(id: string): void {
    const c = all<Comment>('comments').find((x) => x.id === id)!;
    const m = openModal({
      title: `پاسخ به نظر «${c.customerName}»`,
      size: 'md',
      body: `
        <blockquote class="rounded-xl bg-cream p-4 text-xs leading-6 text-ink mb-4 border-s-4 border-brand-300">${esc(c.text)}</blockquote>
        ${c.reply ? `<div class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs leading-6"><b class="block mb-1 text-emerald-700">پاسخ فعلی:</b>${esc(c.reply)}</div>` : ''}
        <div class="field">
          <label class="label" for="rp-text">پاسخ شما *</label>
          <textarea class="input" id="rp-text" rows="3" data-validate="required" placeholder="پاسخ رسمی و دوستانه بنویسید…">${esc(c.reply ?? '')}</textarea>
        </div>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="rp-save">ثبت پاسخ</button>`,
    });
    m.root.addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('#rp-save')) return;
      const ta = m.root.querySelector<HTMLTextAreaElement>('#rp-text')!;
      const text = ta.value.trim();
      if (!text) { toast('متن پاسخ را وارد کنید', 'error'); return; }
      update<Comment>('comments', c.id, { reply: text, status: c.status === 'pending' ? 'approved' : c.status });
      logActivity(`به نظر «${c.customerName}» پاسخ داد`, 'نظرات');
      toast('پاسخ ثبت شد');
      m.close();
      refresh();
    });
  }

  refresh();
}
