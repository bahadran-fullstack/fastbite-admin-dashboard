/** مدیریت منو و محصولات — CRUD کامل، فیلتر، تخفیف، موجودی و انتخاب تصویر از کتابخانه رسانه */
import { all, insert, update, remove, logActivity, getSettings } from '../core/store';
import type { Product } from '../../seed';
import { money, faNum, esc, fmtDate } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, validateForm, formValues, type Column } from '../core/ui';
import { openMediaPicker } from '../core/picker';
import { hydrateImages } from '../core/images';

interface Filt { q: string; cat: string; stock: string; active: string }
const F: Filt = { q: '', cat: '', stock: '', active: '' };

export function init(): void {
  const root = document.getElementById('products-root');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  F.q = params.get('q') ?? '';
  F.stock = params.get('stock') ?? '';
  const action = params.get('action');

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">منو و محصولات</h1>
        <p class="page-sub">افزودن، ویرایش و مدیریت محصولات منوی رستوران</p>
      </div>
      <button type="button" id="new-product" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14|M5 12h14"/></svg>
        افزودن محصول جدید
      </button>
    </div>

    <div class="card card-pad !p-4 flex flex-wrap items-center gap-x-8 gap-y-3" id="prod-stats"></div>

    <div class="card card-pad !p-4 flex flex-wrap items-end gap-3">
      <div class="field min-w-44 flex-1">
        <label class="label" for="p-q">جست‌وجو</label>
        <input class="input" id="p-q" type="search" placeholder="نام محصول یا تگ…" value="${esc(F.q)}" />
      </div>
      <div class="field">
        <label class="label" for="p-cat">دسته‌بندی</label>
        <select class="input" id="p-cat"><option value="">همه دسته‌ها</option></select>
      </div>
      <div class="field">
        <label class="label" for="p-stock">موجودی</label>
        <select class="input" id="p-stock">
          <option value="">همه</option>
          <option value="low">کم‌موجود</option>
          <option value="out">ناموجود</option>
        </select>
      </div>
      <div class="field">
        <label class="label" for="p-active">وضعیت</label>
        <select class="input" id="p-active">
          <option value="">همه</option>
          <option value="1">فعال</option>
          <option value="0">غیرفعال</option>
        </select>
      </div>
    </div>

    <div class="card card-pad"><div id="products-table"></div></div>`;

  const cats = all<{ id: string; name: string }>('categories');
  const catName = (id: string) => cats.find((c) => c.id === id)?.name ?? '—';
  const catSel = document.getElementById('p-cat') as HTMLSelectElement;
  cats.forEach((c) => catSel.insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.name)}</option>`));
  catSel.value = F.cat;

  const st = getSettings();
  const renderStats = () => {
    const ps = all<Product>('products');
    const box = document.getElementById('prod-stats')!;
    box.innerHTML = `
      ${stat('کل محصولات', faNum(ps.length), 'bg-cream-100 text-muted')}
      ${stat('فعال', faNum(ps.filter((p) => p.active).length), 'bg-emerald-50 text-emerald-600')}
      ${stat('کم‌موجود', faNum(ps.filter((p) => p.active && p.stock <= st.lowStockThreshold).length), 'bg-red-50 text-red-600')}
      ${stat('پیشنهاد ویژه (پرفروش)', faNum(ps.filter((p) => p.featured).length), 'bg-gold-100 text-yellow-700')}
      ${stat('با تخفیف', faNum(ps.filter((p) => p.discountPrice).length), 'bg-sky-50 text-sky-600')}`;
  };
  const stat = (label: string, value: string, tint: string) => `
    <div class="flex items-center gap-2.5"><span class="kpi-icon w-9 h-9 !w-9 !h-9 !rounded-lg ${tint}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg></span><span class="text-sm text-muted">${label}: <b class="text-ink">${value}</b></span></div>`;

  const filtered = (): Product[] => {
    let ps = all<Product>('products');
    if (F.q) {
      const q = F.q.trim().toLowerCase();
      ps = ps.filter((p) => p.name.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)));
    }
    if (F.cat) ps = ps.filter((p) => p.categoryId === F.cat);
    if (F.stock === 'low') ps = ps.filter((p) => p.active && p.stock <= st.lowStockThreshold && p.stock > 0);
    if (F.stock === 'out') ps = ps.filter((p) => p.stock === 0);
    if (F.active !== '') ps = ps.filter((p) => String(Number(p.active)) === F.active);
    return ps;
  };

  const columns: Column<Product>[] = [
    { key: 'name', label: 'محصول', sortable: true, render: (p) => `
      <div class="flex items-center gap-3">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" width="44" height="44" loading="lazy" class="w-11 h-11 rounded-xl object-cover border border-line/70 bg-cream-100" />
        <div class="min-w-0">
          <div class="font-semibold text-ink leading-5">${esc(p.name)} ${p.featured ? ' <span class="badge badge-amber">⭐ پرفروش</span>' : ''}</div>
          <div class="text-[11px] text-muted mt-0.5">${esc(catName(p.categoryId))} · ${p.prepTime} دقیقه آماده‌سازی</div>
        </div>
      </div>` },
    { key: 'price', label: 'قیمت', sortable: true, render: (p) => p.discountPrice
      ? `<div class="leading-5"><div class="text-[11px] text-muted line-through">${money(p.price)}</div><div class="font-semibold text-brand-600">${money(p.discountPrice)}</div></div>`
      : `<span class="font-semibold">${money(p.price)}</span>` },
    { key: 'stock', label: 'موجودی', sortable: true, render: (p) => p.stock === 0
      ? `<span class="badge badge-red">ناموجود</span>`
      : p.stock <= st.lowStockThreshold ? `<span class="badge badge-amber">${faNum(p.stock)} عدد</span>` : `<span class="badge badge-green">${faNum(p.stock)} عدد</span>` },
    { key: 'active', label: 'فعال', sortable: true, render: (p) => `
      <button type="button" class="switch ${p.active ? 'on' : ''}" data-toggle="${p.id}" aria-label="تغییر وضعیت فعال"></button>` },
    { key: 'createdAt', label: 'تاریخ افزودن', sortable: true, render: (p) => `<span class="text-xs text-muted">${fmtDate(p.createdAt)}</span>` },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (p) => `
      <div class="row-actions">
        <button class="icon-btn !w-8.5 !h-8.5" data-edit="${p.id}" title="ویرایش">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
        </button>
        <button class="icon-btn !w-8.5 !h-8.5 !text-red-500 hover:!bg-red-50" data-del="${p.id}" title="حذف">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>` },
  ];

  const table = document.getElementById('products-table')!;
  const refresh = () => { renderStats(); renderTable(table, { columns, rows: filtered(), pageSize: 10, emptyText: 'محصولی یافت نشد — با «افزودن محصول جدید» اولین آیتم را بسازید' }); void hydrateImages(table); };

  /* فیلترها */
  document.getElementById('p-q')!.addEventListener('input', (e) => { F.q = (e.target as HTMLInputElement).value; refresh(); });
  catSel.addEventListener('change', () => { F.cat = catSel.value; refresh(); });
  document.getElementById('p-stock')!.addEventListener('change', (e) => { F.stock = (e.target as HTMLSelectElement).value; refresh(); });
  document.getElementById('p-active')!.addEventListener('change', (e) => { F.active = (e.target as HTMLSelectElement).value; refresh(); });

  /* سوئیچ فعال/غیرفعال و عملیات ردیف */
  table.addEventListener('click', (e) => {
    const tg = (e.target as HTMLElement).closest<HTMLElement>('[data-toggle]');
    if (tg) {
      const p = all<Product>('products').find((x) => x.id === tg.dataset.toggle)!;
      update<Product>('products', p.id, { active: !p.active });
      logActivity(`محصول «${p.name}» را ${p.active ? 'غیرفعال' : 'فعال'} کرد`, 'محصولات');
      toast(p.active ? `«${p.name}» غیرفعال شد` : `«${p.name}» فعال شد`);
      refresh();
      return;
    }
    const ed = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = (e.target as HTMLElement).closest<HTMLElement>('[data-del]');
    if (dl) void del(dl.dataset.del!);
  });

  async function del(id: string): Promise<void> {
    const p = all<Product>('products').find((x) => x.id === id);
    if (!p) return;
    const ok = await confirmDialog({
      title: 'حذف محصول',
      text: `محصول «${p.name}» حذف شود؟ این عملیات برگشت‌پذیر نیست. سفارش‌های قبلی ثبت‌شده تغییری نمی‌کنند.`,
      confirmText: 'حذف محصول',
      danger: true,
    });
    if (!ok) return;
    remove('products', id);
    logActivity(`محصول «${p.name}» را حذف کرد`, 'محصولات');
    toast('محصول حذف شد');
    refresh();
  }

  /* فرم افزودن/ویرایش */
  function openForm(id?: string): void {
    const p = id ? all<Product>('products').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: p ? `ویرایش محصول «${p.name}»` : 'افزودن محصول جدید',
      size: 'xl',
      body: `
        <form id="p-form" novalidate>
          <div class="grid md:grid-cols-2 gap-4">
            <div class="field">
              <label class="label" for="pf-name">نام محصول *</label>
              <input class="input" id="pf-name" name="name" value="${esc(p?.name ?? '')}" data-validate="required" placeholder="مثلاً چیزبرگر دوبل" />
            </div>
            <div class="field">
              <label class="label" for="pf-cat">دسته‌بندی *</label>
              <select class="input" id="pf-cat" name="categoryId" data-validate="required">
                <option value="">انتخاب کنید…</option>
                ${cats.map((c) => `<option value="${c.id}" ${p?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="label" for="pf-price">قیمت (تومان) *</label>
              <input class="input" id="pf-price" name="price" type="number" min="0" value="${p?.price ?? ''}" data-validate="required|number" placeholder="450000" />
            </div>
            <div class="field">
              <label class="label" for="pf-discount">قیمت با تخفیف (تومان)</label>
              <input class="input" id="pf-discount" name="discountPrice" type="number" min="0" value="${p?.discountPrice ?? ''}" data-validate="number" placeholder="خالی = بدون تخفیف" />
            </div>
            <div class="field">
              <label class="label" for="pf-stock">موجودی (عدد) *</label>
              <input class="input" id="pf-stock" name="stock" type="number" min="0" value="${p?.stock ?? 20}" data-validate="required|number" />
            </div>
            <div class="field">
              <label class="label" for="pf-prep">زمان آماده‌سازی (دقیقه) *</label>
              <input class="input" id="pf-prep" name="prepTime" type="number" min="1" value="${p?.prepTime ?? 12}" data-validate="required|number" />
            </div>
            <div class="field md:col-span-2">
              <label class="label" for="pf-desc">توضیحات محصول *</label>
              <textarea class="input" id="pf-desc" name="description" rows="3" data-validate="required" placeholder="ترکیبات و ویژگی‌های محصول…">${esc(p?.description ?? '')}</textarea>
            </div>
            <div class="field">
              <label class="label" for="pf-tags">برچسب‌ها (با ویرگول جدا کنید)</label>
              <input class="input" id="pf-tags" name="tags" value="${esc(p?.tags.join('، ') ?? '')}" placeholder="تند، پرفروش" />
            </div>
            <div class="field">
              <label class="label">ویژگی‌ها</label>
              <div class="flex gap-4 pt-2">
                <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" name="featured" class="checkbox" ${p?.featured ? 'checked' : ''} /> پرفروش (پیشنهاد ویژه)</label>
                <label class="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" name="active" class="checkbox" ${p ? (p.active ? 'checked' : '') : 'checked'} /> فعال</label>
              </div>
            </div>

            <!-- تصویر اصلی -->
            <div class="field md:col-span-2">
              <label class="label">تصویر اصلی *</label>
              <div class="flex items-center gap-4 flex-wrap">
                <img id="pf-img-preview" src="${esc(p?.image ?? '')}" alt="" width="80" height="80" class="w-20 h-20 rounded-xl object-cover border border-line/70 bg-cream-100 ${p?.image ? '' : 'hidden'}" />
                <input type="hidden" name="image" id="pf-image" value="${esc(p?.image ?? '')}" data-validate="required" />
                <button type="button" class="btn btn-outline" id="pf-pick">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                  انتخاب از کتابخانه رسانه
                </button>
                <span class="text-[11px] text-muted">تصاویر پیش‌فرض پروژه هم در کتابخانه موجودند.</span>
              </div>
            </div>

            <!-- گالری -->
            <div class="field md:col-span-2">
              <label class="label">گالری تصاویر (اختیاری)</label>
              <div class="flex items-center gap-2 flex-wrap" id="pf-gallery">
                ${(p?.gallery ?? []).map((g) => galleryThumb(g)).join('')}
                <button type="button" class="btn btn-sm btn-outline !h-20 w-20 !rounded-xl" id="pf-gallery-add">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                </button>
              </div>
            </div>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="pf-save">${p ? 'ذخیره تغییرات' : 'افزودن محصول'}</button>`,
    });

    const form = m.root.querySelector<HTMLFormElement>('#p-form')!;
    const imgInput = m.root.querySelector<HTMLInputElement>('#pf-image')!;
    const preview = m.root.querySelector<HTMLImageElement>('#pf-img-preview')!;

    m.root.querySelector('#pf-pick')!.addEventListener('click', () => {
      openMediaPicker({
        multiple: false,
        onDone: (sel) => {
          if (!sel.length) return;
          imgInput.value = sel[0];
          preview.src = sel[0];
          preview.classList.remove('hidden');
          void hydrateImages(m.root);
        },
      });
    });

    m.root.querySelector('#pf-gallery-add')!.addEventListener('click', () => {
      openMediaPicker({
        multiple: true,
        onDone: (sel) => {
          sel.forEach((s) => m.root.querySelector('#pf-gallery')!.insertAdjacentHTML('beforeend', galleryThumb(s)));
          void hydrateImages(m.root);
        },
      });
    });

    m.root.querySelector('#pf-gallery')!.addEventListener('click', (e) => {
      const rm = (e.target as HTMLElement).closest('[data-gal-remove]');
      if (rm) rm.remove();
    });

    m.root.querySelector('#pf-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      const gallery = [...m.root.querySelectorAll('#pf-gallery [data-gal]')].map((n) => n.getAttribute('data-gal')!);
      const payload: Product = {
        id: p?.id ?? `p${Date.now()}`,
        name: v.name,
        categoryId: v.categoryId,
        price: Number(v.price),
        discountPrice: v.discountPrice ? Number(v.discountPrice) : null,
        image: v.image,
        gallery,
        description: v.description,
        stock: Number(v.stock),
        prepTime: Number(v.prepTime),
        tags: v.tags ? v.tags.split(/[،,]/).map((t) => t.trim()).filter(Boolean) : [],
        featured: !!(form.elements.namedItem('featured') as HTMLInputElement).checked,
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
        rating: p?.rating ?? 4.5,
        createdAt: p?.createdAt ?? new Date().toISOString(),
      };
      if (p) update<Product>('products', p.id, payload); else insert('products', payload);
      logActivity(p ? `محصول «${payload.name}» را ویرایش کرد` : `محصول جدید «${payload.name}» را افزود`, 'محصولات');
      toast(p ? 'تغییرات ذخیره شد' : 'محصول جدید اضافه شد');
      m.close();
      refresh();
    });
  }

  const galleryThumb = (src: string): string => `
    <span class="relative inline-block" data-gal="${esc(src)}">
      <img src="${esc(src)}" alt="" width="80" height="80" class="w-20 h-20 rounded-xl object-cover border border-line/70 bg-cream-100" />
      <button type="button" data-gal-remove class="absolute -top-2 -end-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center text-xs">×</button>
    </span>`;

  refresh();
  if (action === 'new') openForm();
}
