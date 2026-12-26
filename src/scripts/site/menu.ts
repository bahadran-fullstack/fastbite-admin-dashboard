/** صفحه منوی سایت — فیلتر دسته‌بندی، جست‌وجو و افزودن به سبد */
import { all, ensureSeed } from '../client/core/store';
import { seed } from '../seed';
import type { Category, Product } from '../seed';
import { faNum, esc } from '../client/core/utils';
import { hydrateImages } from '../client/core/images';
import { wireCartUI, addToCart, priceOf } from './cart';
import { bindAdd } from './landing';

let curCat = '';
let q = '';

export function init(): void {
  ensureSeed(seed);
  wireCartUI();

  const chips = document.getElementById('menu-chips')!;
  const grid = document.getElementById('menu-grid')!;
  const cats = all<Category>('categories').filter((c) => c.active).sort((a, b) => a.order - b.order);

  const params = new URLSearchParams(location.search);
  curCat = params.get('cat') ?? '';

  const renderChips = () => {
    chips.innerHTML = `
      <button type="button" class="chip ${curCat === '' ? 'active' : ''}" data-cat="">همه</button>
      ${cats.map((c) => `<button type="button" class="chip ${curCat === c.id ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}`;
  };

  const render = () => {
    let ps = all<Product>('products').filter((p) => p.active);
    if (curCat) ps = ps.filter((p) => p.categoryId === curCat);
    if (q) {
      const s = q.trim().toLowerCase();
      ps = ps.filter((p) => p.name.toLowerCase().includes(s) || p.description.toLowerCase().includes(s) || p.tags.some((t) => t.toLowerCase().includes(s)));
    }
    if (!ps.length) {
      grid.innerHTML = `
        <div class="col-span-full empty-state !py-16">
          <span class="kpi-icon w-16 h-16 rounded-2xl bg-cream text-muted/60 mb-3">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
          </span>
          <p class="text-sm font-medium">محصولی با این فیلترها پیدا نشد</p>
        </div>`;
      return;
    }
    grid.innerHTML = ps.map((p) => {
      const off = p.discountPrice ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;
      const catName = cats.find((c) => c.id === p.categoryId)?.name ?? '';
      return `
        <div class="card overflow-hidden flex flex-col group">
          <div class="relative">
            <img src="${esc(p.image)}" alt="${esc(p.name)}" width="640" height="640" loading="lazy" class="w-full aspect-[4/3] object-cover group-hover:scale-[1.04] transition-transform duration-500 bg-cream-100" />
            ${off ? `<span class="badge badge-red absolute top-3 start-3 shadow-sm">${faNum(off)}٪ تخفیف</span>` : ''}
            ${p.stock === 0 ? `<span class="absolute inset-0 bg-ink/55 text-white text-sm font-bold flex items-center justify-center">ناموجود</span>` : ''}
          </div>
          <div class="p-4 flex flex-col flex-1">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-bold text-ink">${esc(p.name)}</h3>
              <span class="badge badge-gray shrink-0">${esc(catName)}</span>
            </div>
            <p class="text-xs text-muted leading-6 mt-1.5 line-clamp-2 flex-1">${esc(p.description)}</p>
            <div class="flex items-center justify-between mt-3.5">
              <div class="leading-5">
                ${p.discountPrice ? `<span class="text-[11px] text-muted line-through block">${faNum(p.price)}</span>` : ''}
                <span class="font-extrabold text-brand-600">${money(priceOf(p))}</span>
              </div>
              ${p.stock === 0
                ? `<button type="button" class="btn btn-sm btn-outline" disabled>ناموجود</button>`
                : `<button type="button" class="btn btn-sm btn-primary" data-add="${p.id}">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
                    افزودن
                  </button>`}
            </div>
          </div>
        </div>`;
    }).join('');
    void hydrateImages(grid);
  };

  chips.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
    if (!b) return;
    curCat = b.dataset.cat!;
    renderChips();
    render();
  });
  document.getElementById('menu-q')!.addEventListener('input', (e) => { q = (e.target as HTMLInputElement).value; render(); });

  renderChips();
  render();
  bindAdd(grid);
}

function money(n: number): string {
  return `${Number(n).toLocaleString('fa-IR')} تومان`;
}
