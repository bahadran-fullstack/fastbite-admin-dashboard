/** مدیریت دسته‌بندی‌ها — گرید کارت، CRUD، ترتیب نمایش و فعال/غیرفعال */
import { all, insert, update, remove, logActivity } from '../core/store';
import type { Category, Product } from '../../seed';
import { faNum, esc } from '../core/utils';
import { toast, confirmDialog, openModal, validateForm, formValues } from '../core/ui';
import { openMediaPicker } from '../core/picker';
import { hydrateImages } from '../core/images';

export function init(): void {
  const root = document.getElementById('categories-root');
  if (!root) return;

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">دسته‌بندی‌ها</h1>
        <p class="page-sub">ساختار منوی رستوران — ترتیب نمایش با دکمه‌های جابه‌جایی قابل تغییر است</p>
      </div>
      <button type="button" id="new-cat" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        دسته‌بندی جدید
      </button>
    </div>
    <div id="cats-grid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4"></div>`;

  const render = (): void => {
    const cats = [...all<Category>('categories')].sort((a, b) => a.order - b.order);
    const products = all<Product>('products');
    const grid = document.getElementById('cats-grid')!;
    grid.innerHTML = cats.length ? cats.map((c) => {
      const count = products.filter((p) => p.categoryId === c.id).length;
      return `
        <div class="card overflow-hidden ${c.active ? '' : 'opacity-70'}" data-cat="${c.id}">
          <div class="relative">
            <img src="${esc(c.image)}" alt="${esc(c.name)}" width="400" height="400" loading="lazy" class="w-full aspect-[4/3] object-cover bg-cream-100" />
            <span class="badge badge-gray absolute top-2.5 start-2.5">${faNum(c.order)}</span>
            ${!c.active ? `<span class="badge badge-red absolute top-2.5 end-2.5">غیرفعال</span>` : ''}
          </div>
          <div class="p-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-bold text-ink">${esc(c.name)}</h3>
              <button type="button" class="switch ${c.active ? 'on' : ''}" data-toggle="${c.id}" title="فعال/غیرفعال"></button>
            </div>
            <p class="text-xs text-muted leading-5 mt-1.5 line-clamp-2">${esc(c.description)}</p>
            <div class="flex items-center justify-between mt-3.5 pt-3 border-t border-line/70">
              <span class="text-xs text-muted">${faNum(count)} محصول</span>
              <div class="flex gap-1">
                <button class="icon-btn !w-8 !h-8" data-up="${c.id}" title="جابه‌جایی به بالا"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg></button>
                <button class="icon-btn !w-8 !h-8" data-down="${c.id}" title="جابه‌جایی به پایین"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
                <button class="icon-btn !w-8 !h-8" data-edit="${c.id}" title="ویرایش"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
                <button class="icon-btn !w-8 !h-8 !text-red-500 hover:!bg-red-50" data-del="${c.id}" title="حذف"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
              </div>
            </div>
          </div>
        </div>`;
    }).join('') : `<div class="col-span-full card"><div class="empty-state"><p class="text-sm font-medium">دسته‌بندی‌ای وجود ندارد</p></div></div>`;
    void hydrateImages(grid);
  };

  const grid = document.getElementById('cats-grid')!;
  grid.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const tg = t.closest<HTMLElement>('[data-toggle]');
    if (tg) {
      const c = all<Category>('categories').find((x) => x.id === tg.dataset.toggle)!;
      update<Category>('categories', c.id, { active: !c.active });
      toast(c.active ? `دسته «${c.name}» غیرفعال شد` : `دسته «${c.name}» فعال شد`);
      logActivity(`دسته‌بندی «${c.name}» را ${c.active ? 'غیرفعال' : 'فعال'} کرد`, 'دسته‌بندی‌ها');
      render();
      return;
    }
    const up = t.closest<HTMLElement>('[data-up]');
    if (up) { move(up.dataset.up!, -1); return; }
    const dn = t.closest<HTMLElement>('[data-down]');
    if (dn) { move(dn.dataset.down!, 1); return; }
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const c = all<Category>('categories').find((x) => x.id === dl.dataset.del)!;
      const count = all<Product>('products').filter((p) => p.categoryId === c.id).length;
      if (count) { toast(`دسته «${c.name}» ${faNum(count)} محصول دارد — ابتدا محصولات را جابه‌جا یا حذف کنید`, 'error'); return; }
      const ok = await confirmDialog({ title: 'حذف دسته‌بندی', text: `دسته «${c.name}» حذف شود؟ این عملیات برگشت‌پذیر نیست.`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('categories', c.id);
      logActivity(`دسته‌بندی «${c.name}» را حذف کرد`, 'دسته‌بندی‌ها');
      toast('دسته‌بندی حذف شد');
      render();
    }
  });

  function move(id: string, dir: -1 | 1): void {
    const cats = [...all<Category>('categories')].sort((a, b) => a.order - b.order);
    const i = cats.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cats.length) return;
    [cats[i].order, cats[j].order] = [cats[j].order, cats[i].order];
    update<Category>('categories', cats[i].id, { order: cats[i].order });
    update<Category>('categories', cats[j].id, { order: cats[j].order });
    render();
  }

  document.getElementById('new-cat')!.addEventListener('click', () => openForm());

  function openForm(id?: string): void {
    const c = id ? all<Category>('categories').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: c ? `ویرایش دسته «${c.name}»` : 'دسته‌بندی جدید',
      size: 'md',
      body: `
        <form id="c-form" novalidate>
          <div class="field mb-4">
            <label class="label" for="cf-name">نام دسته *</label>
            <input class="input" id="cf-name" name="name" value="${esc(c?.name ?? '')}" data-validate="required" placeholder="مثلاً پاستا" />
          </div>
          <div class="field mb-4">
            <label class="label" for="cf-desc">توضیحات</label>
            <textarea class="input" id="cf-desc" name="description" rows="2">${esc(c?.description ?? '')}</textarea>
          </div>
          <div class="field mb-4">
            <label class="label">تصویر دسته *</label>
            <div class="flex items-center gap-3.5 flex-wrap">
              <img id="cf-preview" src="${esc(c?.image ?? '')}" alt="" width="64" height="64" class="w-16 h-16 rounded-xl object-cover border border-line/70 bg-cream-100 ${c?.image ? '' : 'hidden'}" />
              <input type="hidden" name="image" id="cf-image" value="${esc(c?.image ?? '')}" data-validate="required" />
              <button type="button" class="btn btn-outline btn-sm" id="cf-pick">انتخاب از کتابخانه رسانه</button>
            </div>
          </div>
          <div class="field mb-4">
            <label class="label" for="cf-order">ترتیب نمایش *</label>
            <input class="input" id="cf-order" name="order" type="number" min="1" value="${c?.order ?? all<Category>('categories').length + 1}" data-validate="required|number" />
          </div>
          <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" name="active" class="checkbox" ${c ? (c.active ? 'checked' : '') : 'checked'} /> فعال</label>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="cf-save">${c ? 'ذخیره تغییرات' : 'ایجاد دسته'}</button>`,
    });
    const form = m.root.querySelector<HTMLFormElement>('#c-form')!;
    m.root.querySelector('#cf-pick')!.addEventListener('click', () => {
      openMediaPicker({
        multiple: false,
        onDone: (sel) => {
          if (!sel.length) return;
          const img = m.root.querySelector<HTMLInputElement>('#cf-image')!;
          img.value = sel[0];
          const pv = m.root.querySelector<HTMLImageElement>('#cf-preview')!;
          pv.src = sel[0];
          pv.classList.remove('hidden');
          void hydrateImages(m.root);
        },
      });
    });
    m.root.querySelector('#cf-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      const payload: Category = {
        id: c?.id ?? `c${Date.now()}`,
        name: v.name,
        slug: v.name.replace(/\s+/g, '-'),
        image: v.image,
        description: v.description || '',
        order: Number(v.order),
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
      };
      if (c) update<Category>('categories', c.id, payload); else insert('categories', payload);
      logActivity(c ? `دسته‌بندی «${payload.name}» را ویرایش کرد` : `دسته‌بندی «${payload.name}» را ایجاد کرد`, 'دسته‌بندی‌ها');
      toast(c ? 'تغییرات ذخیره شد' : 'دسته‌بندی ایجاد شد');
      m.close();
      render();
    });
  }

  render();
}
