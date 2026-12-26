/** مدیریت صفحات سایت — ویرایش محتوا و سؤالات متداول */
import { all, update, logActivity } from '../core/store';
import type { SitePage } from '../../seed';
import { esc, fmtDateTime, faNum } from '../core/utils';
import { openModal, toast, validateForm, formValues } from '../core/ui';

const PAGE_ICON: Record<string, string> = {
  home: '🏠', about: 'ℹ️', contact: '📞', menu: '🍽️', rules: '📋', faq: '❓',
};

export function init(): void {
  const root = document.getElementById('pages-root');
  if (!root) return;

  root.innerHTML = `
    <div>
      <h1 class="page-title">صفحات سایت</h1>
      <p class="page-sub">ویرایش محتوای صفحات ثابت وب‌سایت رستوران</p>
    </div>
    <div id="pages-list" class="grid md:grid-cols-2 gap-4"></div>`;

  const render = (): void => {
    const pages = all<SitePage>('sitePages');
    const list = document.getElementById('pages-list')!;
    list.innerHTML = pages.length ? pages.map((p) => `
      <div class="card card-pad flex flex-col gap-3" data-page="${p.id}">
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="kpi-icon w-11 h-11 bg-cream-100 text-xl !rounded-xl">${PAGE_ICON[p.slug] ?? '📄'}</span>
            <div>
              <h3 class="font-bold text-ink">${esc(p.title)}</h3>
              <p class="text-[11px] text-muted mt-0.5">${p.faq.length ? `${faNum(p.faq.length)} سؤال متداول · ` : ''}آخرین بروزرسانی: ${fmtDateTime(p.updatedAt)}</p>
            </div>
          </div>
          <button type="button" class="switch ${p.active ? 'on' : ''}" data-toggle="${p.id}" title="فعال/غیرفعال"></button>
        </div>
        <p class="text-xs text-muted leading-6 line-clamp-3 flex-1">${esc(p.faq.length ? p.faq.map((f) => f.q).join(' · ') : truncateText(p.content, 140))}</p>
        <div class="flex items-center justify-between pt-3 border-t border-line/70">
          <a href="#" class="text-xs text-brand-600 hover:underline" data-preview="${p.id}">پیش‌نمایش محتوا</a>
          <button class="btn btn-sm btn-outline" data-edit="${p.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            ویرایش صفحه
          </button>
        </div>
      </div>`).join('') : `<div class="col-span-full card"><div class="empty-state"><p class="text-sm">صفحه‌ای تعریف نشده است.</p></div></div>`;
  };

  const truncateText = (s: string, n: number): string => (s.length > n ? s.slice(0, n) + '…' : s || 'بدون محتوا');


  const list = document.getElementById('pages-list')!;
  list.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const tg = t.closest<HTMLElement>('[data-toggle]');
    if (tg) {
      const p = all<SitePage>('sitePages').find((x) => x.id === tg.dataset.toggle)!;
      update<SitePage>('sitePages', p.id, { active: !p.active });
      toast(p.active ? `صفحه «${p.title}» غیرفعال شد` : `صفحه «${p.title}» فعال شد`);
      logActivity(`صفحه «${p.title}» را ${p.active ? 'غیرفعال' : 'فعال'} کرد`, 'صفحات سایت');
      render();
      return;
    }
    const pv = t.closest<HTMLElement>('[data-preview]');
    if (pv) { openPreview(pv.dataset.preview!); return; }
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) openEdit(ed.dataset.edit!);
  });

  function openPreview(id: string): void {
    const p = all<SitePage>('sitePages').find((x) => x.id === id);
    if (!p) return;
    openModal({
      title: `پیش‌نمایش: ${p.title}`,
      size: 'lg',
      body: p.faq.length
        ? `<div class="space-y-4">${p.faq.map((f) => `
            <div class="rounded-xl border border-line/70 p-4">
              <h3 class="text-sm font-bold text-ink flex items-center gap-2"><span>❓</span>${esc(f.q)}</h3>
              <p class="text-xs text-muted leading-6 mt-2">${esc(f.a)}</p>
            </div>`).join('')}</div>`
        : `<div class="text-sm leading-8 text-ink whitespace-pre-line">${esc(p.content) || '<span class="text-muted">بدون محتوا</span>'}</div>`,
      footer: `<button type="button" class="btn btn-primary" data-close>بستن</button>`,
    });
  }

  function openEdit(id: string): void {
    const p = all<SitePage>('sitePages').find((x) => x.id === id);
    if (!p) return;
    const isFaq = p.slug === 'faq';
    const m = openModal({
      title: `ویرایش «${p.title}»`,
      size: 'xl',
      body: `
        <form id="sp-form" novalidate>
          <div class="field mb-4">
            <label class="label" for="sp-title">عنوان صفحه *</label>
            <input class="input" id="sp-title" name="title" value="${esc(p.title)}" data-validate="required" />
          </div>
          ${isFaq ? `
            <div class="field mb-2">
              <label class="label">سؤالات متداول</label>
              <div class="space-y-3" id="faq-list">
                ${p.faq.map((f, i) => faqRow(f.q, f.a, i)).join('')}
              </div>
              <button type="button" class="btn btn-outline btn-sm mt-3" id="faq-add">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                افزودن سؤال
              </button>
            </div>` : `
            <div class="field mb-2">
              <label class="label" for="sp-content">محتوای صفحه *</label>
              <textarea class="input" id="sp-content" name="content" rows="12" data-validate="required" placeholder="محتوای صفحه…">${esc(p.content)}</textarea>
              <p class="text-[11px] text-muted mt-1.5">خط خالی بین پاراگراف‌ها، پاراگراف جدید ایجاد می‌کند.</p>
            </div>`}
          <label class="flex items-center gap-2 text-sm cursor-pointer mt-4"><input type="checkbox" name="active" class="checkbox" ${p.active ? 'checked' : ''} /> صفحه فعال باشد</label>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="sp-save">ذخیره صفحه</button>`,
    });

    const form = m.root.querySelector<HTMLFormElement>('#sp-form')!;

    if (isFaq) {
      m.root.querySelector('#faq-add')!.addEventListener('click', () => {
        const list = m.root.querySelector('#faq-list')!;
        list.insertAdjacentHTML('beforeend', faqRow('', '', list.children.length));
      });
      m.root.querySelector('#faq-list')!.addEventListener('click', (e) => {
        const rm = (e.target as HTMLElement).closest('[data-faq-remove]');
        if (rm) rm.closest('[data-faq-row]')!.remove();
      });
    }

    m.root.querySelector('#sp-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      let faq: { q: string; a: string }[] = p.faq;
      if (isFaq) {
        faq = [...m.root.querySelectorAll('[data-faq-row]')].map((row) => ({
          q: (row.querySelector<HTMLInputElement>('[data-faq-q]')?.value ?? '').trim(),
          a: (row.querySelector<HTMLTextAreaElement>('[data-faq-a]')?.value ?? '').trim(),
        })).filter((f) => f.q);
        if (!faq.length) { toast('حداقل یک سؤال با متن وارد کنید', 'error'); return; }
      }
      update<SitePage>('sitePages', p.id, {
        title: v.title,
        content: isFaq ? '' : v.content,
        faq,
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
        updatedAt: new Date().toISOString(),
      });
      logActivity(`صفحه «${v.title}» را ویرایش کرد`, 'صفحات سایت');
      toast('صفحه ذخیره شد');
      m.close();
      render();
    });
  }

  function faqRow(q: string, a: string, i: number): string {
    return `
      <div class="rounded-xl border border-line/70 p-3.5 space-y-2.5" data-faq-row>
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold text-muted">سؤال ${i + 1}</span>
          <button type="button" class="icon-btn !w-7 !h-7 !text-red-500" data-faq-remove title="حذف سؤال">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
        <input class="input" data-faq-q placeholder="سؤال…" value="${esc(q)}" />
        <textarea class="input" data-faq-a rows="2" placeholder="پاسخ…">${esc(a)}</textarea>
      </div>`;
  }

  render();
}
