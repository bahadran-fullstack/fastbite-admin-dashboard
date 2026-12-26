/** انتخاب‌گر تصویر از کتابخانه رسانه — استفاده در فرم محصولات، مقالات، بنرها و تنظیمات */
import { el, esc, faNum } from './utils';
import { openModal, toast, type ModalHandle } from './ui';
import { mediaAll, mediaPut, ALLOWED_MIME, MAX_FILE_SIZE, type MediaItem } from './idb';
import { hydrateImages } from './images';

export interface PickerOptions {
  multiple?: boolean;
  /** مسیر خروجی: برای فایل‌های استاتیک '/images/...' و برای کتابخانه 'idb:<id>' */
  onDone: (selected: string[]) => void;
}

let pickerOpen = false;

export function openMediaPicker(opts: PickerOptions): void {
  if (pickerOpen) return;
  pickerOpen = true;
  const selected = new Set<string>();
  let items: MediaItem[] = [];
  let q = '';

  const m: ModalHandle = openModal({
    title: 'انتخاب از کتابخانه رسانه',
    size: 'xl',
    body: `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-2.5">
          <input class="input flex-1 min-w-40" id="mp-search" type="search" placeholder="جست‌وجو بر اساس نام فایل…" />
          <button type="button" class="btn btn-outline btn-sm" id="mp-pick-files">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/></svg>
            افزودن فایل جدید
          </button>
          <input type="file" id="mp-file" class="hidden" multiple accept="image/*,application/pdf" />
        </div>
        <div id="mp-grid" class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 max-h-96 overflow-y-auto min-h-24">
          <span class="skeleton h-28"></span><span class="skeleton h-28"></span><span class="skeleton h-28"></span><span class="skeleton h-28"></span><span class="skeleton h-28"></span>
        </div>
        ${opts.multiple ? `<p class="text-xs text-muted">با کلیک روی هر تصویر آن را انتخاب کنید (چندتایی مجاز است).</p>` : `<p class="text-xs text-muted">روی تصویر موردنظر کلیک کنید.</p>`}
      </div>`,
      footer: `${opts.multiple ? `<span class="text-xs text-muted mr-auto" id="mp-count"></span>` : ''}
        <button type="button" class="btn btn-primary" id="mp-confirm">${opts.multiple ? 'تأیید انتخاب' : 'بستن'}</button>`,
    onClose: () => { pickerOpen = false; },
  });

  const grid = m.root.querySelector('#mp-grid')!;
  const count = m.root.querySelector('#mp-count');

  const render = () => {
    const list = items.filter((i) => i.name.toLowerCase().includes(q));
    if (!list.length) {
      grid.innerHTML = `<div class="col-span-full text-center text-sm text-muted py-10">موردی یافت نشد — می‌توانید فایل جدید اضافه کنید.</div>`;
      return;
    }
    grid.innerHTML = list.map((i) => `
      <button type="button" class="media-card ${selected.has('idb:' + i.id) ? '!border-brand-500 ring-2 ring-brand-100' : ''}" data-mp-item="${i.id}">
        <img src="idb:${i.id}" alt="${esc(i.name)}" loading="lazy" class="media-thumb" />
        <div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-ink/70 to-transparent p-2">
          <span class="text-[11px] text-white block truncate">${esc(i.name)}</span>
        </div>
        ${selected.has('idb:' + i.id) ? `<span class="absolute top-2 end-2 w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center text-xs">✓</span>` : ''}
      </button>`).join('');
    if (count) count.textContent = `${faNum(selected.size)} مورد انتخاب شده`;
    void hydrateImages(grid);
  };

  mediaAll().then((all) => { items = all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); render(); });

  grid.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-mp-item]');
    if (!btn) return;
    const ref = 'idb:' + btn.dataset.mpItem;
    if (opts.multiple) {
      selected.has(ref) ? selected.delete(ref) : selected.add(ref);
      render();
    } else {
      opts.onDone([ref]);
      m.close();
    }
  });

  m.root.querySelector('#mp-search')!.addEventListener('input', (e) => { q = (e.target as HTMLInputElement).value.toLowerCase(); render(); });
  m.root.querySelector('#mp-confirm')!.addEventListener('click', () => {
    if (opts.multiple) {
      opts.onDone([...selected]);
    }
    m.close();
  });

  /* آپلود مستقیم داخل پیکر */
  const fileInput = m.root.querySelector<HTMLInputElement>('#mp-file')!;
  m.root.querySelector('#mp-pick-files')!.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const files = [...(fileInput.files ?? [])];
    if (!files.length) return;
    const ok = await uploadFiles(files, (msg, t) => toast(msg, t));
    if (ok) { items = (await mediaAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); render(); }
    fileInput.value = '';
  });
}

/** آپلود با اعتبارسنجی فرمت/حجم — مشترک بین پیکر و صفحه رسانه */
export async function uploadFiles(files: File[], toastFn: (msg: string, type?: 'success' | 'error' | 'info') => void): Promise<boolean> {
  let ok = 0, fail = 0;
  for (const f of files) {
    if (!ALLOWED_MIME.includes(f.type)) { toastFn(`«${f.name}»: فرمت مجاز نیست (فقط تصویر و PDF)`, 'error'); fail++; continue; }
    if (f.size > MAX_FILE_SIZE) { toastFn(`«${f.name}»: حجم بیشتر از ۵ مگابایت است`, 'error'); fail++; continue; }
    try {
      const dims = f.type.startsWith('image/') && f.type !== 'image/svg+xml'
        ? await new Promise<{ w: number; h: number }>((res, rej) => {
            const url = URL.createObjectURL(f);
            const img = new Image();
            img.onload = () => { URL.revokeObjectURL(url); res({ w: img.naturalWidth, h: img.naturalHeight }); };
            img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تصویر قابل خواندن نیست')); };
            img.src = url;
          })
        : undefined;
      await mediaPut({
        id: `m${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        mime: f.type,
        size: f.size,
        width: dims?.w,
        height: dims?.h,
        category: 'misc',
        createdAt: new Date().toISOString(),
        blob: f,
      });
      ok++;
    } catch (err) {
      const e = err as Error & { name?: string };
      if (e.name === 'QuotaExceededError') { toastFn('فضای ذخیره‌سازی مرورگر پر است — فایل‌های کم‌اهمیت را حذف کنید', 'error'); return false; }
      toastFn(`«${f.name}»: ذخیره‌سازی ناموفق بود`, 'error');
      fail++;
    }
  }
  if (ok) toastFn(`${faNum(ok)} فایل با موفقیت به کتابخانه اضافه شد${fail ? ` · ${faNum(fail)} فایل ناموفق` : ''}`);
  return ok > 0;
}
