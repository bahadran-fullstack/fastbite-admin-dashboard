/** مدیریت کدهای تخفیف — درصدی/مبلغی، بازه اعتبار، محدودیت استفاده و آمار */
import { all, insert, update, remove, logActivity } from '../core/store';
import type { Coupon } from '../../seed';
import { money, faNum, esc, fmtDate } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, validateForm, formValues, type Column } from '../core/ui';

export function init(): void {
  const root = document.getElementById('coupons-root');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const action = params.get('action');

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">کدهای تخفیف</h1>
        <p class="page-sub">ایجاد و مدیریت کوپن‌های تخفیف سفارش‌ها</p>
      </div>
      <button type="button" id="new-coupon" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        کد تخفیف جدید
      </button>
    </div>
    <div class="card card-pad"><div id="coupons-table"></div></div>`;

  const table = document.getElementById('coupons-table')!;

  const couponState = (c: Coupon): string => {
    if (!c.active) return '<span class="badge badge-gray">غیرفعال</span>';
    if (c.usageLimit && c.usedCount >= c.usageLimit) return '<span class="badge badge-red">تکمیل ظرفیت</span>';
    if (new Date(c.endAt).getTime() < Date.now()) return '<span class="badge badge-red">منقضی</span>';
    if (new Date(c.startAt).getTime() > Date.now()) return '<span class="badge badge-amber">زمان‌بندی‌شده</span>';
    return '<span class="badge badge-green">فعال</span>';
  };

  const columns: Column<Coupon>[] = [
    { key: 'code', label: 'کد', sortable: true, render: (c) => `<code class="font-bold text-brand-600 bg-brand-50 rounded-lg px-2.5 py-1 text-xs" dir="ltr">${esc(c.code)}</code>` },
    { key: 'value', label: 'مقدار تخفیف', sortable: true, render: (c) => `<span class="font-semibold">${c.type === 'percent' ? `${faNum(c.value)}٪` : money(c.value)}</span>` },
    { key: 'minOrder', label: 'حداقل سفارش', sortable: true, render: (c) => `<span class="text-xs text-muted">${money(c.minOrder)}</span>` },
    { key: 'range', label: 'بازه اعتبار', render: (c) => `<div class="text-xs text-muted leading-5"><div>${fmtDate(c.startAt)}</div><div>تا ${fmtDate(c.endAt)}</div></div>` },
    { key: 'usedCount', label: 'استفاده', sortable: true, render: (c) => `
      <div class="min-w-24">
        <div class="text-xs font-semibold mb-1.5">${faNum(c.usedCount)} / ${c.usageLimit ? faNum(c.usageLimit) : '∞'}</div>
        <div class="h-1.5 rounded-full bg-cream-100 overflow-hidden"><div class="h-full rounded-full ${c.usageLimit && c.usedCount >= c.usageLimit ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${c.usageLimit ? Math.min(100, (c.usedCount / c.usageLimit) * 100) : 30}%"></div></div>
      </div>` },
    { key: 'active', label: 'وضعیت', sortable: true, render: (c) => couponState(c) },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (c) => `
      <div class="row-actions">
        <button type="button" class="switch ${c.active ? 'on' : ''}" data-toggle="${c.id}" title="فعال/غیرفعال"></button>
        <button class="icon-btn !w-8.5 !h-8.5" data-edit="${c.id}" title="ویرایش"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
        <button class="icon-btn !w-8.5 !h-8.5 !text-red-500 hover:!bg-red-50" data-del="${c.id}" title="حذف"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>` },
  ];

  const refresh = () => renderTable(table, { columns, rows: all<Coupon>('coupons'), pageSize: 10, emptyText: 'کد تخفیفی ثبت نشده است' });

  table.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const tg = t.closest<HTMLElement>('[data-toggle]');
    if (tg) {
      const c = all<Coupon>('coupons').find((x) => x.id === tg.dataset.toggle)!;
      update<Coupon>('coupons', c.id, { active: !c.active });
      logActivity(`کد تخفیف «${c.code}» را ${c.active ? 'غیرفعال' : 'فعال'} کرد`, 'تخفیف‌ها');
      toast(c.active ? `کد «${c.code}» غیرفعال شد` : `کد «${c.code}» فعال شد`);
      refresh();
      return;
    }
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const c = all<Coupon>('coupons').find((x) => x.id === dl.dataset.del)!;
      const ok = await confirmDialog({ title: 'حذف کد تخفیف', text: `کد «${c.code}» حذف شود؟`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('coupons', c.id);
      logActivity(`کد تخفیف «${c.code}» را حذف کرد`, 'تخفیف‌ها');
      toast('کد تخفیف حذف شد');
      refresh();
    }
  });

  document.getElementById('new-coupon')!.addEventListener('click', () => openForm());

  function openForm(id?: string): void {
    const c = id ? all<Coupon>('coupons').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: c ? `ویرایش کد «${c.code}»` : 'کد تخفیف جدید',
      size: 'lg',
      body: `
        <form id="cp-form" novalidate>
          <div class="grid md:grid-cols-2 gap-4">
            <div class="field">
              <label class="label" for="cp-code">کد (لاتین) *</label>
              <input class="input" id="cp-code" name="code" value="${esc(c?.code ?? '')}" data-validate="required" dir="ltr" placeholder="SUMMER25" style="text-transform:uppercase" />
            </div>
            <div class="field">
              <label class="label" for="cp-type">نوع تخفیف *</label>
              <select class="input" id="cp-type" name="type">
                <option value="percent" ${c?.type === 'percent' ? 'selected' : ''}>درصدی</option>
                <option value="fixed" ${c?.type === 'fixed' ? 'selected' : ''}>مبلغ ثابت (تومان)</option>
              </select>
            </div>
            <div class="field">
              <label class="label" for="cp-value">مقدار *</label>
              <input class="input" id="cp-value" name="value" type="number" min="1" value="${c?.value ?? ''}" data-validate="required|number" placeholder="15 یا 50000" />
              <p class="text-[11px] text-muted mt-1.5">در حالت درصدی، مقدار بین ۱ تا ۱۰۰.</p>
            </div>
            <div class="field">
              <label class="label" for="cp-min">حداقل مبلغ سفارش (تومان) *</label>
              <input class="input" id="cp-min" name="minOrder" type="number" min="0" value="${c?.minOrder ?? 0}" data-validate="required|number" />
            </div>
            <div class="field">
              <label class="label" for="cp-start">تاریخ شروع *</label>
              <input class="input" id="cp-start" name="startAt" type="date" value="${c?.startAt ? c.startAt.slice(0, 10) : ''}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="cp-end">تاریخ پایان *</label>
              <input class="input" id="cp-end" name="endAt" type="date" value="${c?.endAt ? c.endAt.slice(0, 10) : ''}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="cp-limit">محدودیت استفاده (عدد)</label>
              <input class="input" id="cp-limit" name="usageLimit" type="number" min="0" value="${c?.usageLimit ?? 100}" data-validate="number" />
              <p class="text-[11px] text-muted mt-1.5">صفر = بدون محدودیت.</p>
            </div>
            <div class="field">
              <label class="label">وضعیت</label>
              <label class="flex items-center gap-2 text-sm pt-2.5 cursor-pointer">
                <input type="checkbox" name="active" class="checkbox" ${c ? (c.active ? 'checked' : '') : 'checked'} /> کد فعال باشد
              </label>
            </div>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="cp-save">${c ? 'ذخیره تغییرات' : 'ایجاد کد'}</button>`,
    });
    const form = m.root.querySelector<HTMLFormElement>('#cp-form')!;
    m.root.querySelector('#cp-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      if (v.type === 'percent' && (Number(v.value) < 1 || Number(v.value) > 100)) {
        toast('درصد تخفیف باید بین ۱ تا ۱۰۰ باشد', 'error');
        return;
      }
      if (new Date(v.startAt) > new Date(v.endAt)) { toast('تاریخ پایان باید بعد از تاریخ شروع باشد', 'error'); return; }
      const payload: Coupon = {
        id: c?.id ?? `cp${Date.now()}`,
        code: v.code.toUpperCase().replace(/\s+/g, ''),
        type: v.type as Coupon['type'],
        value: Number(v.value),
        minOrder: Number(v.minOrder),
        startAt: new Date(v.startAt).toISOString(),
        endAt: new Date(v.endAt).toISOString(),
        usageLimit: Number(v.usageLimit || 0),
        usedCount: c?.usedCount ?? 0,
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
      };
      if (c) update<Coupon>('coupons', c.id, payload); else insert('coupons', payload);
      logActivity(c ? `کد تخفیف «${payload.code}» را ویرایش کرد` : `کد تخفیف «${payload.code}» را ایجاد کرد`, 'تخفیف‌ها');
      toast(c ? 'کد تخفیف ذخیره شد' : 'کد تخفیف ایجاد شد');
      m.close();
      refresh();
    });
  }

  refresh();
  if (action === 'new') openForm();
}
