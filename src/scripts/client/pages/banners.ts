/** مدیریت بنرها و اسلایدرها — تصاویر دسکتاپ/موبایل، بازه نمایش و ترتیب */
import { all, insert, update, remove, logActivity } from '../core/store';
import type { Banner } from '../../seed';
import { esc, fmtDate, faNum } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, validateForm, formValues, type Column } from '../core/ui';
import { openMediaPicker } from '../core/picker';
import { hydrateImages } from '../core/images';

export function init(): void {
  const root = document.getElementById('banners-root');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const action = params.get('action');

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">بنرها و اسلایدرها</h1>
        <p class="page-sub">اسلایدر صفحه اصلی سایت — با بازه نمایش و ترتیب دلخواه</p>
      </div>
      <button type="button" id="new-banner" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        بنر جدید
      </button>
    </div>
    <div class="card card-pad"><div id="banners-table"></div></div>`;

  const table = document.getElementById('banners-table')!;
  const bannerState = (b: Banner): string => {
    const now = Date.now();
    const st = b.startAt && new Date(b.startAt).getTime() > now ? 'زمان‌بندی‌شده'
      : b.endAt && new Date(b.endAt).getTime() < now ? 'منقضی' : b.active ? 'نمایش فعال' : 'غیرفعال';
    if (st === 'نمایش فعال') return '<span class="badge badge-green">نمایش فعال</span>';
    if (st === 'زمان‌بندی‌شده') return '<span class="badge badge-amber">زمان‌بندی‌شده</span>';
    if (st === 'منقضی') return '<span class="badge badge-red">منقضی</span>';
    return '<span class="badge badge-gray">غیرفعال</span>';
  };

  const columns: Column<Banner>[] = [
    { key: 'order', label: 'ترتیب', sortable: true, render: (b) => `<span class="badge badge-gray">${faNum(b.order)}</span>` },
    { key: 'title', label: 'بنر', sortable: true, render: (b) => `
      <div class="flex items-center gap-3 min-w-0">
        <img src="${esc(b.imageDesktop)}" alt="" width="64" height="36" loading="lazy" class="w-16 h-9 rounded-lg object-cover border border-line/70 bg-cream-100" />
        <div class="min-w-0 leading-5">
          <div class="font-semibold text-ink truncate max-w-60">${esc(b.title)}</div>
          <div class="text-[11px] text-muted truncate max-w-60">${esc(b.subtitle)}</div>
        </div>
      </div>` },
    { key: 'dates', label: 'بازه نمایش', render: (b) => `
      <div class="text-xs text-muted leading-5">
        <div>از: ${b.startAt ? fmtDate(b.startAt) : 'همیشه'}</div>
        <div>تا: ${b.endAt ? fmtDate(b.endAt) : 'بدون محدودیت'}</div>
      </div>` },
    { key: 'active', label: 'وضعیت', sortable: true, render: (b) => bannerState(b) },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (b) => `
      <div class="row-actions">
        <button class="icon-btn !w-8.5 !h-8.5" data-edit="${b.id}" title="ویرایش"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
        <button class="icon-btn !w-8.5 !h-8.5 !text-red-500 hover:!bg-red-50" data-del="${b.id}" title="حذف"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>` },
  ];

  const refresh = () => { renderTable(table, { columns, rows: all<Banner>('banners'), pageSize: 10, emptyText: 'بنری ثبت نشده است' }); void hydrateImages(table); };

  table.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const b = all<Banner>('banners').find((x) => x.id === dl.dataset.del)!;
      const ok = await confirmDialog({ title: 'حذف بنر', text: `بنر «${b.title}» حذف شود؟`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('banners', b.id);
      logActivity(`بنر «${b.title}» را حذف کرد`, 'بنرها');
      toast('بنر حذف شد');
      refresh();
    }
  });

  document.getElementById('new-banner')!.addEventListener('click', () => openForm());

  function openForm(id?: string): void {
    const b = id ? all<Banner>('banners').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: b ? 'ویرایش بنر' : 'بنر جدید',
      size: 'lg',
      body: `
        <form id="b-form" novalidate>
          <div class="grid md:grid-cols-2 gap-4">
            <div class="field">
              <label class="label" for="bf-title">عنوان *</label>
              <input class="input" id="bf-title" name="title" value="${esc(b?.title ?? '')}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="bf-sub">توضیح کوتاه</label>
              <input class="input" id="bf-sub" name="subtitle" value="${esc(b?.subtitle ?? '')}" />
            </div>
            <div class="field">
              <label class="label" for="bf-link">لینک مقصد</label>
              <input class="input" id="bf-link" name="link" value="${esc(b?.link ?? '/products')}" dir="ltr" placeholder="/products" />
            </div>
            <div class="field">
              <label class="label" for="bf-order">ترتیب نمایش *</label>
              <input class="input" id="bf-order" name="order" type="number" min="1" value="${b?.order ?? all<Banner>('banners').length + 1}" data-validate="required|number" />
            </div>
            <div class="field">
              <label class="label" for="bf-start">تاریخ شروع نمایش</label>
              <input class="input" id="bf-start" name="startAt" type="date" value="${b?.startAt ? b.startAt.slice(0, 10) : ''}" />
            </div>
            <div class="field">
              <label class="label" for="bf-end">تاریخ پایان نمایش</label>
              <input class="input" id="bf-end" name="endAt" type="date" value="${b?.endAt ? b.endAt.slice(0, 10) : ''}" />
            </div>

            <div class="field">
              <label class="label">تصویر دسکتاپ *</label>
              <div class="flex items-center gap-3 flex-wrap">
                <img id="bf-d-img" src="${esc(b?.imageDesktop ?? '')}" alt="" width="72" height="40" class="w-18 h-10 rounded-lg object-cover border border-line/70 bg-cream-100 ${b?.imageDesktop ? '' : 'hidden'}" />
                <input type="hidden" name="imageDesktop" id="bf-desktop" value="${esc(b?.imageDesktop ?? '')}" data-validate="required" />
                <button type="button" class="btn btn-outline btn-sm" data-pick="imageDesktop">انتخاب از کتابخانه</button>
              </div>
            </div>
            <div class="field">
              <label class="label">تصویر موبایل *</label>
              <div class="flex items-center gap-3 flex-wrap">
                <img id="bf-m-img" src="${esc(b?.imageMobile ?? '')}" alt="" width="48" height="40" class="w-12 h-10 rounded-lg object-cover border border-line/70 bg-cream-100 ${b?.imageMobile ? '' : 'hidden'}" />
                <input type="hidden" name="imageMobile" id="bf-mobile" value="${esc(b?.imageMobile ?? '')}" data-validate="required" />
                <button type="button" class="btn btn-outline btn-sm" data-pick="imageMobile">انتخاب از کتابخانه</button>
              </div>
            </div>

            <label class="flex items-center gap-2 text-sm cursor-pointer md:col-span-2"><input type="checkbox" name="active" class="checkbox" ${b ? (b.active ? 'checked' : '') : 'checked'} /> بنر فعال باشد</label>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="bf-save">${b ? 'ذخیره تغییرات' : 'ایجاد بنر'}</button>`,
    });

    const form = m.root.querySelector<HTMLFormElement>('#b-form')!;
    m.root.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.pick === 'imageDesktop' ? 'bf-desktop' : 'bf-mobile';
        const preview = btn.dataset.pick === 'imageDesktop' ? 'bf-d-img' : 'bf-m-img';
        openMediaPicker({
          multiple: false,
          onDone: (sel) => {
            if (!sel.length) return;
            m.root.querySelector<HTMLInputElement>(`#${field}`)!.value = sel[0];
            const img = m.root.querySelector<HTMLImageElement>(`#${preview}`)!;
            img.src = sel[0];
            img.classList.remove('hidden');
            void hydrateImages(m.root);
          },
        });
      });
    });

    m.root.querySelector('#bf-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      const payload: Banner = {
        id: b?.id ?? `b${Date.now()}`,
        title: v.title,
        subtitle: v.subtitle || '',
        imageDesktop: v.imageDesktop,
        imageMobile: v.imageMobile,
        link: v.link || '/products',
        order: Number(v.order),
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
        startAt: v.startAt ? new Date(v.startAt).toISOString() : null,
        endAt: v.endAt ? new Date(v.endAt).toISOString() : null,
      };
      if (b) update<Banner>('banners', b.id, payload); else insert('banners', payload);
      logActivity(b ? `بنر «${payload.title}» را ویرایش کرد` : `بنر جدید «${payload.title}» را افزود`, 'بنرها');
      toast(b ? 'تغییرات ذخیره شد' : 'بنر ایجاد شد');
      m.close();
      refresh();
    });
  }

  refresh();
  if (action === 'new') openForm();
}
