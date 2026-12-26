/** سبد خرید سایت — ذخیره در localStorage و ثبت سفارش واقعی در استور پنل مدیریت */
import { all, insert, getSettings, peekCounter, nextCounter } from '../client/core/store';
import type { Order, Product } from '../seed';
import { money, faNum, esc, isoDate } from '../client/core/utils';
import { asset } from '../client/core/utils';
import { validateForm, formValues, openModal, toast } from '../client/core/ui';

const CART_KEY = 'fb_cart';
type CartLine = { productId: string; qty: number };

export const getCart = (): CartLine[] => {
  try { return JSON.parse(localStorage.getItem(CART_KEY) ?? '[]'); } catch { return []; }
};
export const setCart = (c: CartLine[]): void => {
  localStorage.setItem(CART_KEY, JSON.stringify(c.slice(0, 30)));
  updateBadge();
};

export function updateBadge(): void {
  const n = getCart().reduce((s, l) => s + l.qty, 0);
  const b = document.getElementById('cart-badge');
  if (b) {
    b.textContent = faNum(n);
    b.classList.toggle('hidden', n === 0);
  }
}

export function addToCart(productId: string): void {
  const c = getCart();
  const line = c.find((l) => l.productId === productId);
  if (line) line.qty = Math.min(20, line.qty + 1);
  else c.push({ productId, qty: 1 });
  setCart(c);
  const p = all<Product>('products').find((x) => x.id === productId);
  toast(`«${p?.name ?? 'محصول'}» به سبد اضافه شد`);
  if (document.getElementById('cart-drawer')?.classList.contains('hidden') === false) renderCart();
}

/** قیمت فروش محصول */
export const priceOf = (p: Product): number => p.discountPrice ?? p.price;

export function openCart(): void {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  drawer.classList.remove('hidden');
  const panel = document.getElementById('cart-panel')!;
  requestAnimationFrame(() => { panel.classList.remove('translate-x-[-24px]', 'opacity-0'); });
  renderCart();
}

export function closeCart(): void {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return;
  const panel = document.getElementById('cart-panel')!;
  panel.classList.add('translate-x-[-24px]', 'opacity-0');
  setTimeout(() => drawer.classList.add('hidden'), 200);
}

export function renderCart(): void {
  const box = document.getElementById('cart-items');
  const foot = document.getElementById('cart-footer');
  if (!box || !foot) return;
  const cart = getCart();
  const st = getSettings();

  if (!cart.length) {
    box.innerHTML = `
      <div class="empty-state !py-16">
        <span class="kpi-icon w-16 h-16 rounded-2xl bg-cream text-muted/60 mb-3">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
        </span>
        <p class="text-sm font-medium mb-1">سبد شما خالی است</p>
        <p class="text-xs text-muted">از <a href="${asset('/site/menu/')}" class="text-brand-600 font-bold hover:underline">منوی فست‌بایت</a> سفارش‌های خوشمزه انتخاب کنید 🍔</p>
      </div>`;
    foot.innerHTML = `<a href="${asset('/site/menu/')}" class="btn btn-primary w-full">مشاهده منو</a>`;
    return;
  }

  const lines = cart
    .map((l) => ({ l, p: all<Product>('products').find((x) => x.id === l.productId) }))
    .filter((x) => x.p);
  const subtotal = lines.reduce((s, x) => s + priceOf(x.p!) * x.l.qty, 0);

  box.innerHTML = lines.map(({ l, p }) => `
    <div class="flex gap-3 items-center rounded-xl border border-line/70 p-3" data-line="${p!.id}">
      <img src="${esc(p!.image)}" alt="${esc(p!.name)}" width="52" height="52" class="w-13 h-13 w-[3.25rem] h-[3.25rem] rounded-lg object-cover border border-line/60 bg-cream-100" />
      <div class="flex-1 min-w-0">
        <div class="text-sm font-bold text-ink truncate">${esc(p!.name)}</div>
        <div class="text-[11px] text-muted mt-0.5">${money(priceOf(p!))}</div>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" class="w-7 h-7 rounded-lg border border-line text-muted hover:text-brand-600 flex items-center justify-center" data-qty="-1" aria-label="کاهش">−</button>
        <span class="w-7 text-center text-sm font-bold">${faNum(l.qty)}</span>
        <button type="button" class="w-7 h-7 rounded-lg bg-brand-600 text-white flex items-center justify-center hover:bg-brand-500" data-qty="1" aria-label="افزایش">+</button>
      </div>
    </div>`).join('');

  foot.innerHTML = `
    <div class="flex justify-between text-sm"><span class="text-muted">جمع اقلام</span><span class="font-bold">${money(subtotal)}</span></div>
    <div class="flex justify-between text-sm"><span class="text-muted">هزینه ارسال</span><span class="font-bold">${money(st.deliveryFee)}</span></div>
    <div class="flex justify-between text-base pt-2 border-t border-line"><span class="font-extrabold">مبلغ نهایی</span><span class="font-extrabold text-brand-600">${money(subtotal + st.deliveryFee)}</span></div>
    <button type="button" class="btn btn-primary w-full btn-lg" id="checkout-btn">
      ادامه و ثبت سفارش
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
    </button>
    <button type="button" class="btn btn-ghost w-full !h-8 !text-xs" id="clear-cart">خالی کردن سبد</button>`;

  box.onclick = (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-qty]');
    if (!btn) return;
    const id = (btn.closest('[data-line]') as HTMLElement).dataset.line!;
    const cart = getCart();
    const line = cart.find((x) => x.productId === id);
    if (!line) return;
    line.qty += Number(btn.dataset.qty);
    if (line.qty <= 0) setCart(cart.filter((x) => x.productId !== id));
    else setCart(cart);
    renderCart();
  };
  document.getElementById('clear-cart')!.addEventListener('click', () => { setCart([]); renderCart(); });
  document.getElementById('checkout-btn')!.addEventListener('click', openCheckout);
}

/** فرم تسویه و ثبت سفارش در استور پنل */
function openCheckout(): void {
  const cart = getCart();
  if (!cart.length) return;
  const st = getSettings();
  const lines = cart.map((l) => ({ l, p: all<Product>('products').find((x) => x.id === l.productId) })).filter((x) => x.p);
  const subtotal = lines.reduce((s, x) => s + priceOf(x.p!) * x.l.qty, 0);
  const total = subtotal + st.deliveryFee;

  const m = openModal({
    title: 'تکمیل سفارش',
    size: 'md',
    body: `
      <div class="rounded-xl bg-cream p-4 text-sm space-y-1.5 mb-5">
        <div class="flex justify-between"><span class="text-muted">تعداد اقلام</span><span class="font-bold">${faNum(cart.reduce((s, l) => s + l.qty, 0))} عدد</span></div>
        <div class="flex justify-between"><span class="text-muted">مبلغ نهایی</span><span class="font-extrabold text-brand-600">${money(total)}</span></div>
      </div>
      <form id="ck-form" novalidate>
        <div class="field mb-3.5">
          <label class="label" for="ck-name">نام و نام خانوادگی *</label>
          <input class="input" id="ck-name" name="customerName" data-validate="required" placeholder="مثلاً علی رضایی" />
        </div>
        <div class="field mb-3.5">
          <label class="label" for="ck-phone">شماره تماس *</label>
          <input class="input" id="ck-phone" name="phone" data-validate="required|phone" dir="ltr" placeholder="09121234567" />
        </div>
        <div class="field mb-3.5">
          <label class="label" for="ck-address">آدرس ارسال *</label>
          <textarea class="input" id="ck-address" name="address" rows="2" data-validate="required" placeholder="محله، خیابان، پلاک…"></textarea>
        </div>
        <div class="field mb-1">
          <label class="label" for="ck-note">یادداشت (اختیاری)</label>
          <input class="input" id="ck-note" name="note" placeholder="مثلاً بدون پیاز…" />
        </div>
        <p class="text-[11px] text-muted leading-5 mt-3">این یک نسخه نمایشی است — پرداخت واقعی و ارسال پیک به Backend نیاز دارد؛ اما سفارش شما همین حالا در پنل مدیریت با وضعیت «جدید» ثبت می‌شود.</p>
      </form>`,
    footer: `
      <button type="button" class="btn btn-outline" data-close>بازگشت</button>
      <button type="button" class="btn btn-primary" id="ck-submit">ثبت سفارش</button>`,
  });

  const form = m.root.querySelector<HTMLFormElement>('#ck-form')!;
  m.root.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('#ck-submit')) return;
    if (!validateForm(form)) return;
    const v = formValues(form);
    const no = nextCounter('order_no', peekCounter('order_no', 1041));
    const now = new Date().toISOString();
    const order: Order = {
      id: `o${no}`,
      no,
      customerName: v.customerName,
      phone: v.phone,
      address: v.address,
      items: lines.map(({ l, p }) => ({ productId: p!.id, name: p!.name, price: priceOf(p!), qty: l.qty })),
      subtotal,
      discount: 0,
      couponCode: null,
      deliveryFee: st.deliveryFee,
      total,
      status: 'new',
      createdAt: now,
      timeline: [{ status: 'new', at: now }],
      notes: v.note ? [{ text: v.note, at: now, author: 'ثبت از سایت' }] : [],
      paymentMethod: 'پرداخت آنلاین',
    };
    insert('orders', order);
    setCart([]);
    closeCart();
    m.close();
    openModal({
      title: 'سفارش ثبت شد 🎉',
      size: 'sm',
      body: `
        <div class="text-center py-3">
          <span class="kpi-icon w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto mb-4">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.8 10A10 10 0 1 1 17 3.3"/><path d="m9 11 3 3L22 4"/></svg>
          </span>
          <p class="text-sm leading-7 text-ink">سفارش <b class="text-brand-600" dir="ltr">#${faNum(no)}</b> با مبلغ <b>${money(total)}</b> ثبت شد.</p>
          <p class="text-xs text-muted leading-6 mt-2">این سفارش همین حالا در <a href="${asset('/orders')}" class="text-brand-600 font-bold hover:underline">پنل مدیریت → سفارش‌ها</a> با وضعیت «جدید» قابل مشاهده است.</p>
        </div>`,
      footer: `<button type="button" class="btn btn-primary" data-close>عالی است!</button>`,
    });
  });
}

/** اتصال دکمه‌های سبد در هدر */
export function wireCartUI(): void {
  updateBadge();
  document.getElementById('cart-btn')?.addEventListener('click', openCart);
  document.querySelectorAll('[data-cart-close]').forEach((el) => el.addEventListener('click', closeCart));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
}
