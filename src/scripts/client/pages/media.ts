/** کتابخانه رسانه — آپلود واقعی، ذخیره در IndexedDB، فیلتر، مرتب‌سازی، انتخاب گروهی و مدیریت فایل‌ها */
import {
  mediaAll, mediaPut, mediaDelete, mediaDeleteMany, storageEstimate,
  ALLOWED_MIME, MAX_FILE_SIZE, type MediaItem,
} from '../core/idb';
import { uploadFiles } from '../core/picker';
import { hydrateImages } from '../core/images';
import { el, esc, faNum, fmtDate, fmtDateTime, copyText, asset, truncate } from '../core/utils';
import { toast, confirmDialog, openModal, validateForm, formValues } from '../core/ui';
import { logActivity } from '../core/store';

const CATS: Record<string, string> = { products: 'محصولات', banners: 'بنرها', articles: 'مقالات', categories: 'دسته‌بندی‌ها', pages: 'صفحات سایت', misc: 'متفرقه' };
const SEED_PATHS: { path: string; cat: string }[] = [
  ...['burger-1', 'burger-2', 'burger-3', 'pizza-1', 'pizza-2', 'pizza-3', 'sandwich-1', 'sandwich-2', 'sandwich-3', 'fried-1', 'fried-2', 'fried-3', 'nuggets-1', 'hotdog-1', 'fries-1', 'fries-2', 'salad-1', 'appetizer-1', 'appetizer-2', 'milkshake-1', 'milkshake-2', 'soda-1', 'soda-2', 'dessert-1', 'dessert-2', 'combo-1', 'combo-2'].map((n) => ({ path: `/images/products/${n}.webp`, cat: 'products' })),
  ...['hero-1', 'hero-2', 'hero-3'].map((n) => ({ path: `/images/banners/${n}.webp`, cat: 'banners' })),
  ...['kitchen', 'delivery', 'interior', 'quality', 'season', 'dessert'].map((n) => ({ path: `/images/articles/${n}.webp`, cat: 'articles' })),
  ...['cat-burger', 'cat-pizza', 'cat-sandwich', 'cat-fried', 'cat-appetizer', 'cat-drinks', 'cat-dessert', 'cat-special'].map((n) => ({ path: `/images/categories/${n}.webp`, cat: 'categories' })),
  ...['about-1', 'about-2'].map((n) => ({ path: `/images/pages/${n}.webp`, cat: 'pages' })),
];

const F = { q: '', type: 'all', cat: 'all', date: 'all', sort: 'new' };
let view: 'grid' | 'list' = 'grid';
const selected = new Set<string>();
let items: MediaItem[] = [];
let dragDepth = 0;

export function init(): void {
  const root = document.getElementById('media-root');
  if (!root) return;

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">کتابخانه رسانه</h1>
        <p class="page-sub">آپلود و مدیریت تصاویر و فایل‌ها — ذخیره‌سازی واقعی در IndexedDB مرورگر</p>
      </div>
      <button type="button" class="btn btn-primary" id="upload-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>
        آپلود فایل
      </button>
      <input type="file" id="file-input" class="hidden" multiple accept="image/*,application/pdf" />
    </div>

    <div class="card card-pad !p-4 flex flex-wrap items-center gap-x-6 gap-y-3" id="media-stats"></div>

    <div class="card card-pad !p-4 flex flex-wrap items-end gap-3">
      <div class="field min-w-44 flex-1">
        <label class="label" for="m-q">جست‌وجوی نام فایل</label>
        <input class="input" id="m-q" type="search" placeholder="مثلاً burger…" />
      </div>
      <div class="field">
        <label class="label" for="m-type">نوع فایل</label>
        <select class="input" id="m-type">
          <option value="all">همه</option>
          <option value="image">تصاویر</option>
          <option value="pdf">PDF</option>
        </select>
      </div>
      <div class="field">
        <label class="label" for="m-cat">دسته‌بندی</label>
        <select class="input" id="m-cat">
          <option value="all">همه دسته‌ها</option>
          ${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="label" for="m-date">تاریخ</label>
        <select class="input" id="m-date">
          <option value="all">همه زمان‌ها</option>
          <option value="today">امروز</option>
          <option value="week">هفته اخیر</option>
          <option value="month">ماه اخیر</option>
        </select>
      </div>
      <div class="field">
        <label class="label" for="m-sort">مرتب‌سازی</label>
        <select class="input" id="m-sort">
          <option value="new">جدیدترین</option>
          <option value="old">قدیمی‌ترین</option>
          <option value="name">نام (الفبا)</option>
          <option value="size">حجم (بیشترین)</option>
        </select>
      </div>
      <div class="field">
        <label class="label">نمایش</label>
        <div class="flex gap-1.5">
          <button type="button" class="btn btn-sm btn-outline h-10" id="view-grid" title="نمایش شبکه‌ای">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>
          </button>
          <button type="button" class="btn btn-sm btn-outline h-10" id="view-list" title="نمایش فهرستی">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></svg>
          </button>
        </div>
      </div>
    </div>

    <div id="bulk-bar" class="hidden card !border-brand-200 bg-brand-50/60 card-pad !p-3.5 flex flex-wrap items-center gap-3">
      <span class="text-sm font-bold text-brand-700" id="bulk-count"></span>
      <div class="flex gap-2 mr-auto">
        <button type="button" class="btn btn-sm btn-outline" id="bulk-clear">لغو انتخاب</button>
        <button type="button" class="btn btn-sm btn-danger" id="bulk-delete">حذف گروهی</button>
      </div>
    </div>

    <div class="card card-pad relative" id="media-content"></div>

    <!-- پوشش درگ‌ودراپ -->
    <div id="drop-overlay" class="hidden fixed inset-0 z-[60] bg-brand-600/90 backdrop-blur-sm flex items-center justify-center">
      <div class="border-4 border-dashed border-white/70 rounded-3xl p-14 text-center text-white">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="mx-auto mb-4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>
        <p class="text-lg font-bold">فایل‌ها را رها کنید تا آپلود شوند</p>
        <p class="text-sm text-white/80 mt-1.5">فرمت‌های مجاز: تصویر (JPG, PNG, WebP, GIF, SVG) و PDF · حداکثر ۵ مگابایت</p>
      </div>
    </div>`;

  bind(root);
  seedStaticImages(root).then(loadAndRender);
}

/* ---------- مقداردهی اولیه با تصاویر خود پروژه ---------- */
async function seedStaticImages(root: HTMLElement): Promise<void> {
  if (localStorage.getItem('fb_media_seeded')) return;
  const existing = await mediaAll();
  if (existing.length) { localStorage.setItem('fb_media_seeded', '1'); return; }
  toast('در حال آماده‌سازی کتابخانه رسانه…', 'info');
  let i = 0;
  let okCount = 0;
  for (const { path, cat } of SEED_PATHS) {
    try {
      const res = await fetch(asset(path));
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const dims = await imageDimsSafe(blob);
      await mediaPut({
        id: `s${i}${Math.random().toString(36).slice(2, 6)}`,
        name: path.split('/').pop()!,
        mime: blob.type || 'image/webp',
        size: blob.size,
        width: dims.w,
        height: dims.h,
        category: cat,
        createdAt: new Date(Date.now() - i * 60_000).toISOString(),
        blob,
      });
      okCount++;
    } catch { /* تصویر خراب — نادیده گرفته می‌شود */ }
    i++;
  }
  localStorage.setItem('fb_media_seeded', '1');
  toast(`${faNum(okCount)} تصویر پیش‌فرض پروژه به کتابخانه اضافه شد`);
  logActivity(`${faNum(okCount)} تصویر پیش‌فرض را به کتابخانه رسانه اضافه کرد`, 'رسانه');
}

function imageDimsSafe(blob: Blob): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ w: 0, h: 0 }); };
    img.src = url;
  });
}

/* ---------- بارگذاری و رندر ---------- */
async function loadAndRender(): Promise<void> {
  items = await mediaAll();
  render();
}

function filtered(): MediaItem[] {
  let list = [...items];
  if (F.q) list = list.filter((i) => i.name.toLowerCase().includes(F.q.toLowerCase()));
  if (F.type === 'image') list = list.filter((i) => i.mime.startsWith('image/'));
  if (F.type === 'pdf') list = list.filter((i) => i.mime === 'application/pdf');
  if (F.cat !== 'all') list = list.filter((i) => (i.category || 'misc') === F.cat);
  if (F.date !== 'all') {
    const now = Date.now();
    const span = F.date === 'today' ? 1 : F.date === 'week' ? 7 : 30;
    list = list.filter((i) => now - new Date(i.createdAt).getTime() <= span * 86400_000);
  }
  list.sort((a, b) => {
    if (F.sort === 'new') return b.createdAt.localeCompare(a.createdAt);
    if (F.sort === 'old') return a.createdAt.localeCompare(b.createdAt);
    if (F.sort === 'name') return a.name.localeCompare(b.name, 'fa');
    return b.size - a.size;
  });
  return list;
}

const fmtSize = (n: number): string =>
  n < 1024 ? `${faNum(n)} B` : n < 1048576 ? `${faNum(Math.round(n / 1024))} کیلوبایت` : `${(n / 1048576).toFixed(1).replace(/\.0$/, '')} مگابایت`.replace(/\d/g, (d) => faNum(d));

function render(): void {
  const stats = document.getElementById('media-stats');
  const content = document.getElementById('media-content');
  const bulk = document.getElementById('bulk-bar');
  if (!stats || !content || !bulk) return;

  const images = items.filter((i) => i.mime.startsWith('image/'));
  const pdfs = items.filter((i) => i.mime === 'application/pdf');
  const totalSize = items.reduce((s, i) => s + i.size, 0);

  stats.innerHTML = `
    <div class="flex items-center gap-2.5"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-brand-50 text-brand-600 !rounded-lg">${ICON_MEDIA.folder}</span><span><b>${faNum(items.length)}</b> فایل</span></div>
    <div class="flex items-center gap-2.5"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-sky-50 text-sky-600 !rounded-lg">${ICON_MEDIA.image}</span><span><b>${faNum(images.length)}</b> تصویر · <b>${faNum(pdfs.length)}</b> PDF</span></div>
    <div class="flex items-center gap-2.5 min-w-56 flex-1 max-w-sm">
      <span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-gold-100 text-yellow-700 !rounded-lg">${ICON_MEDIA.db}</span>
      <div class="flex-1">
        <div class="flex justify-between text-[11px] text-muted mb-1"><span>فضای مصرف‌شده مرورگر</span><span id="storage-label">…</span></div>
        <div class="h-1.5 rounded-full bg-cream-100 overflow-hidden"><div id="storage-bar" class="h-full rounded-full bg-brand-500" style="width:0%"></div></div>
      </div>
    </div>`;

  void storageEstimate().then(({ usage, quota }) => {
    const bar = document.getElementById('storage-bar');
    const label = document.getElementById('storage-label');
    const pct = quota ? Math.min(100, (usage / quota) * 100) : 0;
    if (bar) bar.style.width = Math.max(pct, 2) + '%';
    if (label) label.textContent = `${fmtSize(totalSize)} رسانه · ${pct.toFixed(0)}٪ از سهمیه`;
  });

  /* نوار انتخاب گروهی */
  bulk.classList.toggle('hidden', selected.size === 0);
  const bulkCount = document.getElementById('bulk-count');
  if (bulkCount) bulkCount.textContent = `${faNum(selected.size)} فایل انتخاب شده`;

  const list = filtered();
  if (!list.length) {
    content.innerHTML = `
      <div class="empty-state">
        <span class="kpi-icon w-16 h-16 rounded-2xl bg-cream text-muted/60 mb-3">${ICON_MEDIA.inbox}</span>
        <p class="text-sm font-medium mb-1">فایلی یافت نشد</p>
        <p class="text-xs text-muted">با دکمه «آپلود فایل» یا کشیدن و رها کردن فایل در همین صفحه، اولین فایل را اضافه کنید.</p>
      </div>`;
    return;
  }

  content.innerHTML = view === 'grid' ? gridHTML(list) : listHTML(list);
  void hydrateImages(content);
  bindItemActions(content);
}

function gridHTML(list: MediaItem[]): string {
  return `<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
    ${list.map((i) => `
      <div class="media-card" data-item="${i.id}">
        <img src="${i.mime === 'application/pdf' ? '' : 'idb:' + i.id}" alt="${esc(i.name)}" loading="lazy" class="media-thumb"
             onerror="this.src='${asset('/favicon.svg')}'" data-full="idb:${i.id}" />
        ${i.mime === 'application/pdf' ? `<div class="absolute inset-0 flex items-center justify-center text-red-500">${ICON_MEDIA.file}</div>` : ''}
        <label class="absolute top-2 start-2 z-10 bg-white/90 rounded-md p-0.5 cursor-pointer" title="انتخاب" data-check="${i.id}">
          <input type="checkbox" class="checkbox" ${selected.has(i.id) ? 'checked' : ''} />
        </label>
        <div class="p-2.5">
          <div class="text-xs font-semibold text-ink truncate" title="${esc(i.name)}">${esc(i.name)}</div>
          <div class="flex items-center justify-between mt-1 text-[10px] text-muted">
            <span>${fmtSize(i.size)}</span>
            <span>${i.width ? `${faNum(i.width ?? 0)}×${faNum(i.height ?? 0)}` : '—'}</span>
          </div>
        </div>
      </div>`).join('')}
  </div>`;
}

function listHTML(list: MediaItem[]): string {
  return `<div class="tbl-wrap">
    <table class="tbl">
      <thead><tr>
        <th class="w-10"><span class="skeleton hidden"></span>انتخاب</th>
        <th>فایل</th><th>دسته</th><th>نوع</th><th>ابعاد</th><th>حجم</th><th>تاریخ</th><th class="!text-end">عملیات</th>
      </tr></thead>
      <tbody>
        ${list.map((i) => `
          <tr data-item="${i.id}">
            <td><input type="checkbox" class="checkbox" data-check="${i.id}" ${selected.has(i.id) ? 'checked' : ''} /></td>
            <td>
              <div class="flex items-center gap-2.5 min-w-0">
                <img src="idb:${i.id}" alt="" loading="lazy" class="w-10 h-10 rounded-lg object-cover border border-line/70" onerror="this.src='${asset('/favicon.svg')}'" />
                <span class="font-medium text-ink truncate max-w-52">${esc(i.name)}</span>
              </div>
            </td>
            <td><span class="badge badge-gray">${CATS[i.category] ?? 'متفرقه'}</span></td>
            <td class="text-xs text-muted" dir="ltr">${esc(i.mime)}</td>
            <td class="text-xs text-muted">${i.width ? `${faNum(i.width ?? 0)}×${faNum(i.height ?? 0)}` : '—'}</td>
            <td class="text-xs">${fmtSize(i.size)}</td>
            <td class="text-xs text-muted">${fmtDate(i.createdAt)}</td>
            <td class="row-actions">
              <button class="icon-btn !w-8 !h-8" data-copy title="کپی آدرس">${ICON_MEDIA.link}</button>
              <button class="icon-btn !w-8 !h-8" data-rename title="تغییر نام">${ICON_MEDIA.edit}</button>
              <button class="icon-btn !w-8 !h-8" data-details title="جزئیات">${ICON_MEDIA.eye}</button>
              <button class="icon-btn !w-8 !h-8 !text-red-500 hover:!bg-red-50" data-del title="حذف">${ICON_MEDIA.trash}</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>
  </div>`;
}

function bindItemActions(scope: HTMLElement): void {
  scope.querySelectorAll<HTMLInputElement>('[data-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.check!;
      selected.has(id) ? selected.delete(id) : selected.add(id);
      render();
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-item]').forEach((card) => {
    card.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-check]') || t.closest('[data-copy],[data-rename],[data-del],[data-details]')) return;
      openDetails(card.dataset.item!);
    });
  });
  scope.querySelectorAll<HTMLElement>('[data-copy]').forEach((b) => b.addEventListener('click', () => void copyUrl((b.closest('[data-item]') as HTMLElement).dataset.item!)));
  scope.querySelectorAll<HTMLElement>('[data-rename]').forEach((b) => b.addEventListener('click', () => openRename((b.closest('[data-item]') as HTMLElement).dataset.item!)));
  scope.querySelectorAll<HTMLElement>('[data-del]').forEach((b) => b.addEventListener('click', () => void deleteItems([(b.closest('[data-item]') as HTMLElement).dataset.item!])));
  scope.querySelectorAll<HTMLElement>('[data-details]').forEach((b) => b.addEventListener('click', () => openDetails((b.closest('[data-item]') as HTMLElement).dataset.item!)));
}

/* ---------- عملیات ---------- */
async function copyUrl(id: string): Promise<void> {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  const url = URL.createObjectURL(item.blob);
  await copyText(url);
  toast('آدرس فایل کپی شد — در نسخه نمایشی این لینک فقط در همین نشست مرورگر معتبر است (آپلود دائمی نیازمند Backend است)', 'info');
  logActivity(`آدرس فایل «${item.name}» را کپی کرد`, 'رسانه');
}

function openRename(id: string): void {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  const m = openModal({
    title: 'تغییر نام فایل',
    size: 'sm',
    body: `
      <div class="field">
        <label class="label" for="rn-name">نام جدید</label>
        <input class="input" id="rn-name" value="${esc(item.name)}" data-validate="required" />
      </div>`,
    footer: `<button class="btn btn-outline" data-close>انصراف</button><button class="btn btn-primary" id="rn-save">ذخیره</button>`,
  });
  m.root.addEventListener('click', async (e) => {
    if (!(e.target as HTMLElement).closest('#rn-save')) return;
    const form = m.root.querySelector<HTMLInputElement>('#rn-name')!;
    if (!form.value.trim()) { toast('نام فایل نمی‌تواند خالی باشد', 'error'); return; }
    item.name = form.value.trim();
    await mediaPut(item);
    logActivity(`نام فایل را به «${item.name}» تغییر داد`, 'رسانه');
    toast('نام فایل تغییر کرد');
    m.close();
    await loadAndRender();
  });
}

async function deleteItems(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const ok = await confirmDialog({
    title: 'حذف فایل',
    text: `${faNum(ids.length)} فایل به‌طور کامل از کتابخانه حذف می‌شود. اگر این فایل‌ها در محصولات یا مقالات استفاده شده باشند، تصویر آن‌ها دیگر نمایش داده نمی‌شود. مطمئن هستید؟`,
    confirmText: 'حذف کن',
    danger: true,
  });
  if (!ok) return;
  await mediaDeleteMany(ids);
  ids.forEach((id) => selected.delete(id));
  logActivity(`${faNum(ids.length)} فایل را از کتابخانه رسانه حذف کرد`, 'رسانه');
  toast('فایل‌های انتخاب‌شده حذف شدند');
  await loadAndRender();
}

function openDetails(id: string): void {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  openModal({
    title: 'جزئیات فایل',
    size: 'md',
    body: `
      <div class="space-y-4">
        <div class="rounded-xl border border-line/70 overflow-hidden bg-cream flex items-center justify-center min-h-56">
          ${item.mime === 'application/pdf'
            ? `<div class="text-center py-12"><span class="text-red-500 text-4xl block mb-2">${ICON_MEDIA.file}</span><span class="text-xs text-muted">پیش‌نمایش PDF در دسترس نیست</span></div>`
            : `<img src="idb:${item.id}" alt="${esc(item.name)}" class="max-h-72 w-auto mx-auto" />`}
        </div>
        <div class="text-sm space-y-2.5">
          ${row('نام فایل', esc(item.name))}
          ${row('نوع / فرمت', `<span dir="ltr">${esc(item.mime)}</span>`)}
          ${row('حجم', fmtSize(item.size))}
          ${item.width ? row('ابعاد', `${faNum(item.width ?? 0)} × ${faNum(item.height ?? 0)} پیکسل`) : ''}
          ${row('دسته‌بندی', CATS[item.category] ?? 'متفرقه')}
          ${row('تاریخ افزودن', fmtDateTime(item.createdAt))}
        </div>
      </div>`,
    footer: `
      <button class="btn btn-outline" data-d-copy>${ICON_MEDIA.link} کپی آدرس</button>
      <button class="btn btn-outline" data-d-rename>تغییر نام</button>
      <button class="btn btn-danger" data-d-del>${ICON_MEDIA.trash} حذف</button>`,
  }).root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('[data-d-copy],[data-d-rename],[data-d-del]') as HTMLElement | null;
    if (!t) return;
    if (t.hasAttribute('data-d-copy')) void copyUrl(item.id);
    if (t.hasAttribute('data-d-rename')) openRename(item.id);
    if (t.hasAttribute('data-d-del')) void deleteItems([item.id]);
  });
}

const row = (k: string, v: string): string => `<div class="flex justify-between gap-4"><span class="text-muted text-xs pt-0.5">${k}</span><span class="font-semibold text-xs">${v}</span></div>`;

/* ---------- رویدادها ---------- */
function bind(root: HTMLElement): void {
  const fileInput = document.getElementById('file-input') as HTMLInputElement;

  document.getElementById('upload-btn')?.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const files = [...(fileInput.files ?? [])];
    if (!files.length) return;
    await uploadFiles(files, toast);
    fileInput.value = '';
    await loadAndRender();
  });

  /* درگ‌ودراپ */
  document.getElementById('drop-overlay')?.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = [...(e as DragEvent).dataTransfer?.files ?? []];
    hideDrop();
    if (files.length) void uploadFiles(files, toast).then(() => loadAndRender());
  });

  document.addEventListener('dragenter', (e) => {
    if (![...(e as DragEvent).dataTransfer?.types ?? []].includes('Files')) return;
    dragDepth++;
    document.getElementById('drop-overlay')?.classList.remove('hidden');
  });
  document.addEventListener('dragleave', () => { if (--dragDepth <= 0) hideDrop(); });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    hideDrop();
    if (!(e.target as HTMLElement).closest('#media-root')) return;
    const files = [...(e as DragEvent).dataTransfer?.files ?? []];
    if (files.length) void uploadFiles(files, toast).then(() => loadAndRender());
  });
  function hideDrop(): void { document.getElementById('drop-overlay')?.classList.add('hidden'); }

  /* فیلترها */
  const bindVal = (id: string, key: keyof typeof F) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      F[key] = (e.target as HTMLInputElement).value;
      render();
    });
    document.getElementById(id)?.addEventListener('change', (e) => {
      F[key] = (e.target as HTMLInputElement).value;
      render();
    });
  };
  bindVal('m-q', 'q'); bindVal('m-type', 'type'); bindVal('m-cat', 'cat'); bindVal('m-date', 'date'); bindVal('m-sort', 'sort');

  const setView = (v: 'grid' | 'list') => {
    view = v;
    document.getElementById('view-grid')?.classList.toggle('!bg-brand-600', v === 'grid');
    document.getElementById('view-grid')?.classList.toggle('!text-white', v === 'grid');
    document.getElementById('view-list')?.classList.toggle('!bg-brand-600', v === 'list');
    document.getElementById('view-list')?.classList.toggle('!text-white', v === 'list');
    render();
  };
  document.getElementById('view-grid')?.addEventListener('click', () => setView('grid'));
  document.getElementById('view-list')?.addEventListener('click', () => setView('list'));

  /* انتخاب گروهی */
  document.getElementById('bulk-clear')?.addEventListener('click', () => { selected.clear(); render(); });
  document.getElementById('bulk-delete')?.addEventListener('click', () => void deleteItems([...selected]));
}

const S2 = (d: string): string => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const ICON_MEDIA = {
  folder: S2('M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'),
  image: S2('M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7|M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'),
  db: S2('M12 2a9 3 0 0 0-9 3v14a9 3 0 0 0 18 0V5a9 3 0 0 0-9-3Z|M3 5a9 3 0 0 0 18 0'),
  inbox: S2('M22 12h-6l-2 3h-4l-2-3H2|M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'),
  file: S2('M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z|M14 2v5h5'),
  link: S2('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71|M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'),
  edit: S2('M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z'),
  eye: S2('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'),
  trash: S2('M3 6h18|M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6|m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2|M10 11v6|M14 11v6'),
};
