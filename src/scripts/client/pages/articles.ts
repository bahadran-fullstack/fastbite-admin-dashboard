/** مدیریت مقالات و اخبار — CRUD، وضعیت انتشار، پیش‌نویس، زمان‌بندی و پیش‌نمایش */
import { all, insert, update, remove, logActivity } from '../core/store';
import type { Article } from '../../seed';
import { money, faNum, esc, fmtDate, truncate } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, validateForm, formValues, type Column } from '../core/ui';
import { openMediaPicker } from '../core/picker';
import { hydrateImages } from '../core/images';

const STATUS = {
  published: { label: 'منتشرشده', badge: 'badge-green' },
  draft: { label: 'پیش‌نویس', badge: 'badge-gray' },
  scheduled: { label: 'زمان‌بندی‌شده', badge: 'badge-amber' },
} as const;

export function init(): void {
  const root = document.getElementById('articles-root');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const action = params.get('action');

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">مقالات و اخبار</h1>
        <p class="page-sub">محتوای وبلاگ سایت — انتشار، پیش‌نویس و زمان‌بندی</p>
      </div>
      <button type="button" id="new-article" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        مقاله جدید
      </button>
    </div>
    <div class="card card-pad"><div id="articles-table"></div></div>`;

  const table = document.getElementById('articles-table')!;

  const columns: Column<Article>[] = [
    { key: 'title', label: 'مقاله', sortable: true, render: (a) => `
      <div class="flex items-center gap-3 min-w-0">
        <img src="${esc(a.image)}" alt="" width="56" height="40" loading="lazy" class="w-14 h-10 rounded-lg object-cover border border-line/70 bg-cream-100" />
        <div class="min-w-0 leading-5">
          <div class="font-semibold text-ink truncate max-w-72">${esc(a.title)}</div>
          <div class="text-[11px] text-muted mt-0.5 truncate max-w-72">${esc(truncate(a.excerpt, 60))}</div>
        </div>
      </div>` },
    { key: 'category', label: 'دسته', sortable: true, render: (a) => `<span class="badge badge-blue">${esc(a.category)}</span>` },
    { key: 'status', label: 'وضعیت', sortable: true, render: (a) => `<span class="badge ${STATUS[a.status].badge}">${STATUS[a.status].label}</span>` },
    { key: 'publishAt', label: 'انتشار', sortable: true, render: (a) => `<span class="text-xs text-muted">${a.publishAt ? fmtDate(a.publishAt) : '—'}</span>` },
    { key: 'views', label: 'بازدید', sortable: true, render: (a) => `<span class="text-xs">${faNum(a.views)}</span>` },
    { key: 'createdAt', label: 'ایجاد', sortable: true, render: (a) => `<span class="text-xs text-muted">${fmtDate(a.createdAt)}</span>` },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (a) => `
      <div class="row-actions">
        <button class="icon-btn !w-8.5 !h-8.5" data-preview="${a.id}" title="پیش‌نمایش"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/></svg></button>
        <button class="icon-btn !w-8.5 !h-8.5" data-edit="${a.id}" title="ویرایش"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
        <button class="icon-btn !w-8.5 !h-8.5 !text-red-500 hover:!bg-red-50" data-del="${a.id}" title="حذف"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
      </div>` },
  ];

  const refresh = () => { renderTable(table, { columns, rows: all<Article>('articles'), pageSize: 10, emptyText: 'مقاله‌ای ثبت نشده است' }); void hydrateImages(table); };

  table.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const pv = t.closest<HTMLElement>('[data-preview]');
    if (pv) { openPreview(pv.dataset.preview!); return; }
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const a = all<Article>('articles').find((x) => x.id === dl.dataset.del)!;
      const ok = await confirmDialog({ title: 'حذف مقاله', text: `مقاله «${a.title}» حذف شود؟`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('articles', a.id);
      logActivity(`مقاله «${a.title}» را حذف کرد`, 'مقالات');
      toast('مقاله حذف شد');
      refresh();
    }
  });

  /** پیش‌نمایش مقاله */
  function openPreview(id: string): void {
    const a = all<Article>('articles').find((x) => x.id === id);
    if (!a) return;
    openModal({
      title: 'پیش‌نمایش مقاله',
      size: 'lg',
      body: `
        <article class="max-w-none">
          <div class="flex items-center gap-2 text-xs text-muted mb-3 flex-wrap">
            <span class="badge badge-blue">${esc(a.category)}</span>
            <span class="badge ${STATUS[a.status].badge}">${STATUS[a.status].label}</span>
            <span>${a.publishAt ? fmtDate(a.publishAt) : 'بدون تاریخ انتشار'} · ${faNum(a.views)} بازدید</span>
          </div>
          <h1 class="text-xl font-extrabold text-ink leading-9 mb-4">${esc(a.title)}</h1>
          <img src="${esc(a.image)}" alt="${esc(a.title)}" width="800" height="450" class="w-full rounded-xl object-cover max-h-72 mb-4" />
          <p class="text-sm text-muted leading-7 mb-4 font-medium">${esc(a.excerpt)}</p>
          <div class="text-sm leading-8 text-ink space-y-4 whitespace-pre-line">${esc(a.content)}</div>
          <div class="flex gap-1.5 mt-6 flex-wrap">${a.tags.map((t) => `<span class="badge badge-gray">#${esc(t)}</span>`).join('')}</div>
        </article>`,
      footer: `<button type="button" class="btn btn-primary" data-close>بستن پیش‌نمایش</button>`,
    });
    void hydrateImages(document.getElementById('modal-root') ?? document);
  }

  document.getElementById('new-article')!.addEventListener('click', () => openForm());

  function openForm(id?: string): void {
    const a = id ? all<Article>('articles').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: a ? 'ویرایش مقاله' : 'مقاله جدید',
      size: 'xl',
      body: `
        <form id="a-form" novalidate>
          <div class="grid md:grid-cols-2 gap-4">
            <div class="field md:col-span-2">
              <label class="label" for="af-title">عنوان *</label>
              <input class="input" id="af-title" name="title" value="${esc(a?.title ?? '')}" data-validate="required" placeholder="عنوان جذاب مقاله…" />
            </div>
            <div class="field md:col-span-2">
              <label class="label" for="af-excerpt">چکیده *</label>
              <textarea class="input" id="af-excerpt" name="excerpt" rows="2" data-validate="required">${esc(a?.excerpt ?? '')}</textarea>
            </div>
            <div class="field md:col-span-2">
              <label class="label" for="af-content">محتوای اصلی *</label>
              <textarea class="input" id="af-content" name="content" rows="8" data-validate="required" placeholder="متن کامل مقاله…">${esc(a?.content ?? '')}</textarea>
            </div>
            <div class="field">
              <label class="label" for="af-cat">دسته‌بندی *</label>
              <input class="input" id="af-cat" name="category" value="${esc(a?.category ?? 'اخبار')}" data-validate="required" placeholder="اخبار، منو، آشپزخانه…" />
            </div>
            <div class="field">
              <label class="label" for="af-tags">برچسب‌ها (با ویرگول)</label>
              <input class="input" id="af-tags" name="tags" value="${esc(a?.tags.join('، ') ?? '')}" placeholder="منو، فصلی" />
            </div>
            <div class="field">
              <label class="label" for="af-status">وضعیت انتشار *</label>
              <select class="input" id="af-status" name="status">
                ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${a?.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="label" for="af-publish">تاریخ انتشار (برای زمان‌بندی)</label>
              <input class="input" id="af-publish" name="publishAt" type="date" value="${a?.publishAt ? a.publishAt.slice(0, 10) : ''}" />
            </div>
            <div class="field md:col-span-2">
              <label class="label">تصویر شاخص *</label>
              <div class="flex items-center gap-3.5 flex-wrap">
                <img id="af-preview-img" src="${esc(a?.image ?? '')}" alt="" width="96" height="64" class="w-24 h-16 rounded-xl object-cover border border-line/70 bg-cream-100 ${a?.image ? '' : 'hidden'}" />
                <input type="hidden" name="image" id="af-image" value="${esc(a?.image ?? '')}" data-validate="required" />
                <button type="button" class="btn btn-outline btn-sm" id="af-pick">انتخاب از کتابخانه رسانه</button>
              </div>
            </div>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" id="af-preview-btn">پیش‌نمایش</button>
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="af-save">${a ? 'ذخیره تغییرات' : 'ثبت مقاله'}</button>`,
    });

    const form = m.root.querySelector<HTMLFormElement>('#a-form')!;
    m.root.querySelector('#af-pick')!.addEventListener('click', () => {
      openMediaPicker({
        multiple: false,
        onDone: (sel) => {
          if (!sel.length) return;
          m.root.querySelector<HTMLInputElement>('#af-image')!.value = sel[0];
          const pv = m.root.querySelector<HTMLImageElement>('#af-preview-img')!;
          pv.src = sel[0];
          pv.classList.remove('hidden');
          void hydrateImages(m.root);
        },
      });
    });

    /* پیش‌نمایش از داخل فرم */
    m.root.querySelector('#af-preview-btn')!.addEventListener('click', () => {
      const v = formValues(form);
      if (!v.title && !v.content) { toast('برای پیش‌نمایش، حداقل عنوان را وارد کنید', 'info'); return; }
      const imgSrc = (m.root.querySelector<HTMLInputElement>('#af-image')!.value) || '';
      openModal({
        title: 'پیش‌نمایش مقاله',
        size: 'lg',
        body: `
          <h1 class="text-xl font-extrabold text-ink leading-9 mb-4">${esc(v.title || 'بدون عنوان')}</h1>
          <img src="${esc(imgSrc)}" alt="" width="800" height="450" class="w-full rounded-xl object-cover max-h-64 mb-4 ${imgSrc ? '' : 'hidden'}" />
          <p class="text-sm text-muted leading-7 mb-4 font-medium">${esc(v.excerpt || '')}</p>
          <div class="text-sm leading-8 text-ink whitespace-pre-line">${esc(v.content || '')}</div>`,
        footer: `<button type="button" class="btn btn-primary" data-close>بستن</button>`,
      });
      void hydrateImages(document);
    });

    m.root.querySelector('#af-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      const status = v.status as Article['status'];
      const payload: Article = {
        id: a?.id ?? `a${Date.now()}`,
        title: v.title,
        excerpt: v.excerpt,
        content: v.content,
        image: v.image,
        category: v.category,
        tags: v.tags ? v.tags.split(/[،,]/).map((t) => t.trim()).filter(Boolean) : [],
        status,
        publishAt: v.publishAt ? new Date(v.publishAt).toISOString() : (status === 'published' && !a?.publishAt ? new Date().toISOString() : (a?.publishAt ?? null)),
        views: a?.views ?? 0,
        createdAt: a?.createdAt ?? new Date().toISOString(),
      };
      if (a) update<Article>('articles', a.id, payload); else insert('articles', payload);
      logActivity(a ? `مقاله «${payload.title}» را ویرایش کرد` : `مقاله جدید «${payload.title}» را منتشر کرد`, 'مقالات');
      toast(a ? 'مقاله ذخیره شد' : 'مقاله ثبت شد');
      m.close();
      refresh();
    });
  }

  refresh();
  if (action === 'new') openForm();
}
