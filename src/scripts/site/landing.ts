/** لندینگ سایت فست‌بایت — همه محتوا از استور پنل مدیریت خوانده می‌شود */
import { all, ensureSeed, getSettings } from '../client/core/store';
import { seed } from '../seed';
import type { Banner, Category, Product, Comment, Article, SitePage } from '../seed';
import { money, faNum, esc, fmtDate } from '../client/core/utils';
import { asset } from '../client/core/utils';
import { hydrateImages } from '../client/core/images';
import { openModal } from '../client/core/ui';
import { initScene3D } from './scene3d';
import { addToCart, priceOf } from './cart';

export function init(): void {
  ensureSeed(seed);
  fillFooter();
  renderScene();
  renderBanners();
  renderCategories();
  renderFeatured();
  renderAbout();
  renderReviews();
  renderArticles();
  renderFaq();
}

/* ---------- صحنه سه‌بعدی اسکرول‌محور ---------- */
function renderScene(): void {
  const root = document.getElementById('scene3d');
  const track = document.getElementById('stage');
  if (root && track) initScene3D(root, track);
}

/* ---------- بنرهای اسلایدر (از پنل) ---------- */
function renderBanners(): void {
  const wrap = document.getElementById('banners-wrap');
  if (!wrap) return;
  const banners = all<Banner>('banners')
    .filter((b) => b.active)
    .filter((b) => (!b.startAt || new Date(b.startAt).getTime() <= Date.now()) && (!b.endAt || new Date(b.endAt).getTime() >= Date.now()))
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);
  if (!banners.length) { wrap.closest('section')?.classList.add('hidden'); return; }

  wrap.innerHTML = `
    <div class="relative rounded-3xl overflow-hidden shadow-card group" id="banner-track">
      ${banners.map((b, i) => `
        <div class="banner-slide ${i === 0 ? '' : 'hidden'}" data-slide="${i}">
          <img src="${esc(b.imageDesktop)}" alt="${esc(b.title)}" width="1280" height="720" loading="${i === 0 ? 'eager' : 'lazy'}" class="w-full aspect-[21/9] sm:aspect-[2.6/1] object-cover" />
          <div class="absolute inset-0 bg-gradient-to-l from-ink/70 via-ink/25 to-transparent flex items-center">
            <div class="px-8 sm:px-12 max-w-lg">
              <h3 class="text-white text-xl sm:text-3xl font-extrabold leading-relaxed">${esc(b.title)}</h3>
              ${b.subtitle ? `<p class="text-cream/85 text-sm sm:text-base mt-2 leading-7">${esc(b.subtitle)}</p>` : ''}
              <a href="${asset('/site/menu/')}" class="btn btn-gold mt-4">سفارش بده</a>
            </div>
          </div>
        </div>`).join('')}
      <button type="button" class="banner-prev absolute top-1/2 -translate-y-1/2 end-3 w-10 h-10 rounded-full bg-white/85 backdrop-blur text-ink flex items-center justify-center shadow-md hover:bg-white transition-colors" aria-label="بنر قبلی">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
      </button>
      <button type="button" class="banner-next absolute top-1/2 -translate-y-1/2 start-3 w-10 h-10 rounded-full bg-white/85 backdrop-blur text-ink flex items-center justify-center shadow-md hover:bg-white transition-colors" aria-label="بنر بعدی">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <div class="absolute bottom-3 inset-x-0 flex justify-center gap-1.5" id="banner-dots">
        ${banners.map((_, i) => `<span class="w-2 h-2 rounded-full ${i === 0 ? 'bg-gold-400' : 'bg-white/50'}" data-dot="${i}"></span>`).join('')}
      </div>
    </div>`;
  void hydrateImages(wrap);

  let cur = 0;
  const show = (i: number) => {
    cur = (i + banners.length) % banners.length;
    wrap.querySelectorAll<HTMLElement>('.banner-slide').forEach((s) => s.classList.toggle('hidden', Number(s.dataset.slide) !== cur));
    wrap.querySelectorAll<HTMLElement>('[data-dot]').forEach((d, di) => {
      d.classList.toggle('bg-gold-400', di === cur);
      d.classList.toggle('bg-white/50', di !== cur);
    });
  };
  wrap.querySelector('.banner-next')!.addEventListener('click', () => { show(cur + 1); resetTimer(); });
  wrap.querySelector('.banner-prev')!.addEventListener('click', () => { show(cur - 1); resetTimer(); });
  let timer = setInterval(() => show(cur + 1), 5000);
  const resetTimer = () => { clearInterval(timer); timer = setInterval(() => show(cur + 1), 5000); };
}

/* ---------- دسته‌بندی‌ها ---------- */
function renderCategories(): void {
  const grid = document.getElementById('cats-grid');
  if (!grid) return;
  const cats = all<Category>('categories').filter((c) => c.active).sort((a, b) => a.order - b.order);
  grid.innerHTML = cats.map((c) => `
    <a href="${asset('/site/menu/?cat=' + c.id)}" class="group relative rounded-2xl overflow-hidden shadow-card block">
      <img src="${esc(c.image)}" alt="${esc(c.name)}" width="400" height="400" loading="lazy" class="w-full aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-500 bg-cream-100" />
      <div class="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent flex items-end">
        <span class="p-4 text-white font-bold text-lg group-hover:text-gold-400 transition-colors">${esc(c.name)}</span>
      </div>
    </a>`).join('');
  void hydrateImages(grid);
}

/* ---------- محصولات ویژه ---------- */
function productCard(p: Product): string {
  const off = p.discountPrice ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;
  return `
    <div class="card overflow-hidden flex flex-col group">
      <div class="relative">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" width="640" height="640" loading="lazy" class="w-full aspect-[4/3] object-cover group-hover:scale-[1.04] transition-transform duration-500 bg-cream-100" />
        ${off ? `<span class="badge badge-red absolute top-3 start-3 shadow-sm">${faNum(off)}٪ تخفیف</span>` : ''}
        ${p.featured ? `<span class="badge badge-amber absolute top-3 end-3 shadow-sm">⭐ پرفروش</span>` : ''}
      </div>
      <div class="p-4 flex flex-col flex-1">
        <h3 class="font-bold text-ink">${esc(p.name)}</h3>
        <p class="text-xs text-muted leading-6 mt-1.5 line-clamp-2 flex-1">${esc(p.description)}</p>
        <div class="flex items-center justify-between mt-3.5">
          <div class="leading-5">
            ${p.discountPrice ? `<span class="text-[11px] text-muted line-through block">${money(p.price)}</span>` : ''}
            <span class="font-extrabold text-brand-600">${money(priceOf(p))}</span>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-add="${p.id}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            افزودن
          </button>
        </div>
      </div>
    </div>`;
}

function renderFeatured(): void {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;
  const featured = all<Product>('products').filter((p) => p.featured && p.active).slice(0, 8);
  grid.innerHTML = featured.map(productCard).join('');
  void hydrateImages(grid);
  bindAdd(grid);
}

export function bindAdd(scope: HTMLElement): void {
  scope.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-add]');
    if (b) addToCart(b.dataset.add!);
  });
}

/* ---------- درباره ما (از صفحات پنل) ---------- */
function renderAbout(): void {
  const box = document.getElementById('about-body');
  if (!box) return;
  const page = all<SitePage>('sitePages').find((p) => p.slug === 'about');
  if (!page) { box.closest('section')?.classList.add('hidden'); return; }
  box.innerHTML = page.content.split('\n\n').slice(0, 2).map((p) => `<p class="text-sm sm:text-base leading-8 text-muted">${esc(p)}</p>`).join('');
}

/* ---------- نظرات تأییدشده ---------- */
function renderReviews(): void {
  const grid = document.getElementById('reviews-grid');
  if (!grid) return;
  const comments = all<Comment>('comments').filter((c) => c.status === 'approved').slice(0, 6);
  if (!comments.length) { grid.closest('section')?.classList.add('hidden'); return; }
  const products = all<Product>('products');
  grid.innerHTML = comments.map((c) => {
    const p = c.productId ? products.find((x) => x.id === c.productId) : null;
    return `
      <figure class="card card-pad">
        <div class="flex items-center gap-3 mb-3">
          <span class="w-10 h-10 rounded-full bg-cream-100 flex items-center justify-center font-bold text-ink">${esc(c.customerName.charAt(0))}</span>
          <div class="leading-5">
            <div class="text-sm font-bold text-ink">${esc(c.customerName)}</div>
            <div class="text-[11px] text-muted">${p ? `خرید: ${esc(p.name)}` : 'مشتری فست‌بایت'}</div>
          </div>
          <span class="text-gold-400 text-sm tracking-tight mr-auto" title="${faNum(c.rating)} از ۵">${'★'.repeat(c.rating)}<span class="opacity-25">${'★'.repeat(5 - c.rating)}</span></span>
        </div>
        <blockquote class="text-sm leading-7 text-muted">«${esc(c.text)}»</blockquote>
        ${c.reply ? `<figcaption class="mt-3 rounded-lg bg-brand-50/60 border border-brand-100 p-3 text-xs leading-6 text-brand-700"><b>پاسخ فست‌بایت:</b> ${esc(c.reply)}</figcaption>` : ''}
      </figure>`;
  }).join('');
}

/* ---------- مقالات منتشرشده ---------- */
function renderArticles(): void {
  const grid = document.getElementById('articles-grid');
  if (!grid) return;
  const articles = all<Article>('articles').filter((a) => a.status === 'published').slice(0, 3);
  if (!articles.length) { grid.closest('section')?.classList.add('hidden'); return; }
  grid.innerHTML = articles.map((a) => `
    <article class="card overflow-hidden group cursor-pointer" data-article="${a.id}">
      <img src="${esc(a.image)}" alt="${esc(a.title)}" width="800" height="450" loading="lazy" class="w-full aspect-[16/9] object-cover group-hover:scale-[1.03] transition-transform duration-500 bg-cream-100" />
      <div class="p-5">
        <div class="flex items-center gap-2 text-[11px] text-muted mb-2"><span class="badge badge-blue">${esc(a.category)}</span><span>${fmtDate(a.publishAt ?? undefined)}</span></div>
        <h3 class="font-bold text-ink leading-7 group-hover:text-brand-600 transition-colors">${esc(a.title)}</h3>
        <p class="text-xs text-muted leading-6 mt-2 line-clamp-2">${esc(a.excerpt)}</p>
      </div>
    </article>`).join('');
  void hydrateImages(grid);
  grid.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-article]');
    if (!card) return;
    const a = all<Article>('articles').find((x) => x.id === card.dataset.article);
    if (!a) return;
    openModal({
      title: a.title,
      size: 'lg',
      body: `
        <img src="${esc(a.image)}" alt="" width="800" height="450" class="w-full rounded-xl object-cover max-h-64 mb-4" />
        <p class="text-sm text-muted leading-7 mb-4 font-medium">${esc(a.excerpt)}</p>
        <div class="text-sm leading-8 text-ink whitespace-pre-line">${esc(a.content)}</div>`,
      footer: `<button type="button" class="btn btn-primary" data-close>بستن</button>`,
    });
    void hydrateImages(document);
  });
}

/* ---------- FAQ از صفحات پنل ---------- */
function renderFaq(): void {
  const box = document.getElementById('faq-list');
  if (!box) return;
  const page = all<SitePage>('sitePages').find((p) => p.slug === 'faq');
  if (!page || !page.faq.length) { box.closest('section')?.classList.add('hidden'); return; }
  box.innerHTML = page.faq.map((f, i) => `
    <div class="card overflow-hidden" data-faq>
      <button type="button" class="w-full flex items-center justify-between gap-3 px-5 py-4 text-start" data-faq-toggle aria-expanded="false">
        <span class="text-sm font-bold text-ink flex items-center gap-2.5">
          <span class="w-7 h-7 rounded-full bg-cream-100 text-muted text-xs flex items-center justify-center shrink-0">${faNum(i + 1)}</span>
          ${esc(f.q)}
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="text-muted transition-transform shrink-0"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="hidden px-5 pb-5 -mt-1 text-sm leading-7 text-muted" data-faq-body>${esc(f.a)}</div>
    </div>`).join('');
  box.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-faq-toggle]');
    if (!btn) return;
    const item = btn.closest('[data-faq]')!;
    const body = item.querySelector('[data-faq-body]')!;
    const open = body.classList.toggle('hidden');
    btn.setAttribute('aria-expanded', String(!open));
    btn.querySelector('svg')?.classList.toggle('rotate-180', !open);
  });
}

/* ---------- فوتر از تنظیمات پنل ---------- */
function fillFooter(): void {
  const st = getSettings();
  const set = (id: string, v: string) => { const n = document.getElementById(id); if (n) n.textContent = v; };
  set('ft-brand', st.brandName);
  set('ft-phone', st.phone);
  set('ft-address', st.address);
  set('ft-hours', st.hours);
  const social = document.getElementById('ft-social');
  if (social) {
    const links: [string, string][] = [
      ['instagram', st.social.instagram ? `https://instagram.com/${st.social.instagram}` : ''],
      ['send', st.social.telegram ? `https://t.me/${st.social.telegram}` : ''],
      ['globe', st.social.site],
    ];
    social.innerHTML = links.filter(([, url]) => url)
      .map(([icon, url]) => `
        <a href="${esc(url)}" target="_blank" rel="noopener" class="w-10 h-10 rounded-xl bg-white/10 hover:bg-gold-400 hover:text-brand-800 text-cream flex items-center justify-center transition-colors" aria-label="شبکه اجتماعی">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon === 'instagram' ? '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>' : icon === 'send' ? '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>' : '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>'}</svg>
        </a>`).join('');
  }
}
