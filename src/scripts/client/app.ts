/** روتر و راه‌انداز پنل — گارد نشست نمایشی، هدر، سایدبار و بارگذاری ماژول صفحات */
import { seed } from '../seed';
import { all, ensureSeed, getSession, setSession, getSettings, can, type Session } from './core/store';
import type { Order, Product, Comment, Coupon } from '../seed';
import { asset, qs, qsa, fmtDate, esc, faNum } from './core/utils';
import { initDropdowns } from './core/ui';

const PAGE_PERM: Record<string, string> = {
  dashboard: 'dashboard', orders: 'orders', products: 'products', categories: 'products',
  articles: 'content', 'site-pages': 'content', banners: 'content', comments: 'content',
  media: 'media', customers: 'customers', coupons: 'discounts', users: 'users',
  reports: 'reports', settings: 'settings',
};

const LOADERS: Record<string, () => Promise<{ init: () => void }>> = {
  login: () => import('./pages/login'),
  dashboard: () => import('./pages/dashboard'),
  orders: () => import('./pages/orders'),
  products: () => import('./pages/products'),
  categories: () => import('./pages/categories'),
  articles: () => import('./pages/articles'),
  'site-pages': () => import('./pages/sitePages'),
  banners: () => import('./pages/banners'),
  comments: () => import('./pages/comments'),
  media: () => import('./pages/media'),
  customers: () => import('./pages/customers'),
  coupons: () => import('./pages/coupons'),
  users: () => import('./pages/users'),
  reports: () => import('./pages/reports'),
  settings: () => import('./pages/settings'),
};

function fillHeader(session: Session): void {
  const users = all<{ id: string; name: string; role: string; color: string }>('users');
  const me = users.find((x) => x.id === session.userId);
  const color = me?.color ?? '#b4151b';
  const letter = (me?.name ?? session.userName).trim().charAt(0);
  const avatar = qs('#avatar');
  if (avatar) { avatar.textContent = letter; avatar.style.background = color; }
  const set = (sel: string, v: string) => { const n = qs(sel); if (n) n.textContent = v; };
  set('#user-name', me?.name ?? session.userName);
  set('#user-role', me?.role ?? session.role);
  set('#menu-user-name', me?.name ?? session.userName);
  set('#menu-user-role', me?.role ?? session.role);
  set('#today-date span span', '') ;
  const dateBox = qs('#today-date span');
  if (dateBox) dateBox.textContent = fmtDate(new Date().toISOString());
}

/** حذف منوها و دکمه‌های بدون دسترسی (کنترل دسترسی سمت کلاینت — نمایشی) */
function applyPerms(): void {
  qsa('[data-perm]').forEach((n) => {
    if (!can(n.dataset.perm!)) n.remove();
  });
}

function updateSidebarBadges(): void {
  const newOrders = all<Order>('orders').filter((o) => o.status === 'new').length;
  const badge = qs('#badge-new-orders');
  if (badge) { badge.textContent = faNum(newOrders); badge.classList.toggle('hidden', newOrders === 0); }
  const pending = all<Comment>('comments').filter((c) => c.status === 'pending').length;
  const pc = qs('#pending-comments');
  if (pc) { pc.textContent = faNum(pending); pc.classList.toggle('hidden', pending === 0); }
}

interface Notif { icon: string; color: string; text: string; href: string }

function buildNotifications(): Notif[] {
  const st = getSettings();
  const out: Notif[] = [];
  if (st.notifOrders) {
    const n = all<Order>('orders').filter((o) => o.status === 'new');
    if (n.length) out.push({ icon: 'orders', color: 'bg-sky-50 text-sky-600', text: `${faNum(n.length)} سفارش جدید در انتظار تأیید`, href: '/orders?status=new' });
  }
  if (st.notifLowStock) {
    const low = all<Product>('products').filter((p) => p.active && p.stock <= st.lowStockThreshold);
    if (low.length) out.push({ icon: 'package', color: 'bg-red-50 text-red-600', text: `${faNum(low.length)} محصول کم‌موجود: ${esc(low.slice(0, 2).map((p) => p.name).join('، '))}`, href: '/products?stock=low' });
  }
  if (st.notifComments) {
    const n = all<Comment>('comments').filter((c) => c.status === 'pending');
    if (n.length) out.push({ icon: 'comments', color: 'bg-violet-50 text-violet-600', text: `${faNum(n.length)} نظر در انتظار تأیید`, href: '/comments' });
  }
  const soon = all<Coupon>('coupons').filter((c) => {
    if (!c.active || !c.endAt) return false;
    const d = (new Date(c.endAt).getTime() - Date.now()) / 86400_000;
    return d >= 0 && d <= 7;
  });
  if (soon.length) out.push({ icon: 'coupons', color: 'bg-gold-100 text-yellow-700', text: `${faNum(soon.length)} کد تخفیف تا هفته آینده منقضی می‌شود`, href: '/coupons' });
  return out;
}

function renderNotifications(): void {
  const list = qs('#notif-list');
  if (!list) return;
  const items = buildNotifications();
  const dot = qs('#notif-dot');
  const count = qs('#notif-count');
  if (dot) dot.classList.toggle('hidden', items.length === 0);
  if (count) {
    count.textContent = faNum(items.length);
    count.classList.toggle('hidden', items.length === 0);
  }
  list.innerHTML = items.length
    ? items.map((n) => `
      <a href="${asset(n.href)}" class="flex items-center gap-3 px-4 py-3 hover:bg-cream transition-colors">
        <span class="kpi-icon w-9 h-9 rounded-lg ${n.color}">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
        </span>
        <span class="text-xs leading-5 text-ink flex-1">${n.text}</span>
      </a>`).join('')
    : `<div class="px-4 py-6 text-center text-xs text-muted">هشدار جدیدی وجود ندارد</div>`;
}

function renderDenied(): void {
  const main = qs('main');
  if (!main) return;
  main.innerHTML = `
    <div class="card card-pad max-w-lg mx-auto text-center py-12">
      <span class="kpi-icon w-16 h-16 rounded-2xl bg-red-50 text-red-600 mx-auto mb-4">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </span>
      <h1 class="text-lg font-bold text-ink mb-2">دسترسی به این بخش ندارید</h1>
      <p class="text-sm text-muted leading-7 mb-5">نقش فعلی شما اجازه مشاهده این ماژول را ندارد. برای تغییر دسترسی‌ها با مدیر کل هماهنگ شوید.</p>
      <a href="${asset('/')}" class="btn btn-primary">بازگشت به داشبورد</a>
    </div>`;
}

function wireChrome(): void {
  const sb = qs('#sidebar');
  const backdrop = qs('#side-backdrop');
  const open = () => { if (sb) sb.classList.remove('translate-x-full'); if (backdrop) backdrop.classList.remove('hidden'); };
  const close = () => {
    if (sb && window.innerWidth < 1024) sb.classList.add('translate-x-full');
    if (backdrop) backdrop.classList.add('hidden');
  };
  qs('#menu-btn')?.addEventListener('click', open);
  qs('#side-close')?.addEventListener('click', close);
  backdrop?.addEventListener('click', close);

  qs('#quick-search')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = (qs<HTMLInputElement>('#quick-search-input')?.value ?? '').trim();
    location.href = asset(q ? `/orders?q=${encodeURIComponent(q)}` : '/orders');
  });

  qs('#logout-btn')?.addEventListener('click', () => {
    setSession(null);
    location.replace(asset('/login'));
  });
}

function boot(): void {
  ensureSeed(seed);
  const page = document.body.dataset.page ?? '';
  const loader = LOADERS[page];
  if (!loader) return;

  // صفحه لاگین بدون گارد
  if (page === 'login') { loader().then((m) => m.init()); return; }

  const session = getSession();
  if (!session) { location.replace(asset('/login')); return; }

  fillHeader(session);
  applyPerms();
  updateSidebarBadges();
  renderNotifications();
  initDropdowns();
  wireChrome();

  const perm = PAGE_PERM[page];
  if (perm && !can(perm)) { renderDenied(); return; }

  loader().then((m) => m.init()).catch((err) => {
    console.error('[FastBite] page init failed:', err);
    const main = qs('main');
    if (main) main.innerHTML = `<div class="card card-pad text-center text-sm text-muted">خطا در بارگذاری این صفحه. جزئیات در Console.</div>`;
  });
}

boot();
