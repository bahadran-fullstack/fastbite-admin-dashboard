/** داشبورد اصلی — شاخص‌ها، نمودارها، آخرین سفارش‌ها، فعالیت‌ها و هشدارها */
import Chart from 'chart.js/auto';
import { all, getSettings } from '../core/store';
import type { Order, Product, ActivityItem, Coupon, Comment } from '../../seed';
import { money, faNum, fmtTime, timeAgo, esc, ORDER_STATUS, statusBadge, type OrderStatus } from '../core/utils';
import { asset } from '../core/utils';

export function init(): void {
  const root = document.getElementById('dash-root');
  if (!root) return;

  const st = getSettings();
  const orders = all<Order>('orders');
  const products = all<Product>('products');
  const activity = all<ActivityItem>('activity');
  const coupons = all<Coupon>('coupons');
  const comments = all<Comment>('comments');

  /* ---------- محاسبات ---------- */
  const todayIso = new Date().toDateString();
  const isToday = (o: Order) => new Date(o.createdAt).toDateString() === todayIso;
  const isCancelled = (o: Order) => o.status === 'cancelled';

  const todayOrders = orders.filter(isToday);
  const todaySales = todayOrders.filter((o) => !isCancelled(o)).reduce((s, o) => s + o.total, 0);
  const monthSales = orders
    .filter((o) => !isCancelled(o) && Date.now() - new Date(o.createdAt).getTime() <= 30 * 86400_000)
    .reduce((s, o) => s + o.total, 0);
  const pending = orders.filter((o) => ['new', 'confirmed', 'preparing'].includes(o.status)).length;
  const completed = orders.filter((o) => o.status === 'completed').length;
  const avgOrder = todayOrders.filter((o) => !isCancelled(o)).length
    ? Math.round(todaySales / todayOrders.filter((o) => !isCancelled(o)).length)
    : Math.round(monthSales / Math.max(1, orders.filter((o) => !isCancelled(o)).length));

  /* فروش ۳۰ روز اخیر */
  const days: { label: string; total: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toDateString();
    const total = orders.filter((o) => !isCancelled(o) && new Date(o.createdAt).toDateString() === key)
      .reduce((s, o) => s + o.total, 0);
    days.push({ label: new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'short' }).format(d), total });
  }

  /* وضعیت سفارش‌ها */
  const statusCount: Record<string, number> = {};
  orders.forEach((o) => { statusCount[o.status] = (statusCount[o.status] ?? 0) + 1; });

  /* پرفروش‌ها */
  const soldMap = new Map<string, number>();
  orders.filter((o) => !isCancelled(o)).forEach((o) =>
    o.items.forEach((it) => soldMap.set(it.productId, (soldMap.get(it.productId) ?? 0) + it.qty)));
  const top = [...soldMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([pid, qty]) => ({ p: products.find((x) => x.id === pid), qty })).filter((x) => x.p);

  /* هشدارها */
  const lowStock = products.filter((p) => p.active && p.stock <= st.lowStockThreshold);
  const expiringCoupons = coupons.filter((c) => c.active && c.endAt &&
    (new Date(c.endAt).getTime() - Date.now()) / 86400_000 <= 7 &&
    (new Date(c.endAt).getTime() - Date.now()) >= -1);
  const pendingComments = comments.filter((c) => c.status === 'pending');

  const latest = [...orders].slice(0, 6);
  const recentActivity = activity.slice(0, 6);

  /* ---------- رندر ---------- */
  const kpi = (icon: string, tint: string, label: string, value: string, sub: string) => `
    <div class="card card-pad flex items-center gap-4">
      <span class="kpi-icon ${tint}">
        ${ICONS[icon]}
      </span>
      <div class="min-w-0">
        <div class="text-xs text-muted">${label}</div>
        <div class="text-xl font-extrabold text-ink mt-0.5 leading-7">${value}</div>
        <div class="text-[11px] text-muted/80 mt-0.5">${sub}</div>
      </div>
    </div>`;

  root.innerHTML = `
    <!-- ردیف KPI -->
    <section class="grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3.5">
      ${kpi('orders', 'bg-brand-50 text-brand-600', 'سفارش‌های امروز', faNum(todayOrders.length), 'از شروع امروز تا این لحظه')}
      ${kpi('banknote', 'bg-emerald-50 text-emerald-600', 'فروش امروز', money(todaySales), `${faNum(todayOrders.filter((o) => !isCancelled(o)).length)} سفارش موفق`)}
      ${kpi('trending', 'bg-gold-100 text-yellow-700', 'فروش ۳۰ روز اخیر', money(monthSales), 'مجموع سفارش‌های تکمیل‌شده و جاری')}
      ${kpi('clock', 'bg-sky-50 text-sky-600', 'سفارش‌های در انتظار', faNum(pending), 'جدید، تأییدشده و در حال آماده‌سازی')}
      ${kpi('done', 'bg-violet-50 text-violet-600', 'سفارش‌های تکمیل‌شده', faNum(completed), 'کل بازه ثبت‌شده')}
      ${kpi('cash', 'bg-brand-50 text-brand-600', 'میانگین ارزش سفارش', money(avgOrder), 'بر اساس سفارش‌های امروز')}
    </section>

    <!-- نمودارها -->
    <section class="grid lg:grid-cols-[1.6fr,1fr] gap-4">
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 class="section-title">${ICONS.trending} روند فروش ۳۰ روز اخیر</h2>
          <a href="${asset('/reports')}" class="text-xs font-medium text-brand-600 hover:underline">گزارش کامل ←</a>
        </div>
        <div class="h-64"><canvas id="chart-sales"></canvas></div>
      </div>
      <div class="card card-pad">
        <h2 class="section-title mb-4">${ICONS.orders} وضعیت سفارش‌ها</h2>
        <div class="h-64"><canvas id="chart-status"></canvas></div>
      </div>
    </section>

    <!-- پرفروش‌ها + میانبرها/هشدارها -->
    <section class="grid lg:grid-cols-3 gap-4">
      <div class="card card-pad">
        <h2 class="section-title mb-4">${ICONS.flame} محصولات پرفروش</h2>
        <div class="space-y-3">
          ${top.length ? top.map(({ p, qty }, i) => `
            <a href="${asset('/products?q=' + encodeURIComponent(p!.name))}" class="flex items-center gap-3 group">
              <span class="w-6 text-xs font-bold text-muted">${faNum(i + 1)}</span>
              <img src="${asset(p!.image)}" alt="${esc(p!.name)}" width="44" height="44" loading="lazy" class="w-11 h-11 rounded-xl object-cover border border-line/70" />
              <span class="flex-1 min-w-0">
                <span class="block text-sm font-semibold text-ink truncate group-hover:text-brand-600 transition-colors">${esc(p!.name)}</span>
                <span class="block text-[11px] text-muted mt-0.5">${money(p!.discountPrice ?? p!.price)}</span>
              </span>
              <span class="badge badge-amber">${faNum(qty)} فروش</span>
            </a>`).join('') : `<p class="text-sm text-muted">هنوز فروشی ثبت نشده است.</p>`}
        </div>
      </div>

      <div class="card card-pad">
        <h2 class="section-title mb-4">${ICONS.rocket} میانبرهای کاربردی</h2>
        <div class="grid grid-cols-2 gap-2.5">
          <a class="quick-action" href="${asset('/products?action=new')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-brand-50 text-brand-600 !rounded-lg">${ICONS.plus}</span>محصول جدید</a>
          <a class="quick-action" href="${asset('/articles?action=new')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-sky-50 text-sky-600 !rounded-lg">${ICONS.articles}</span>مقاله جدید</a>
          <a class="quick-action" href="${asset('/media')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-violet-50 text-violet-600 !rounded-lg">${ICONS.media}</span>آپلود رسانه</a>
          <a class="quick-action" href="${asset('/coupons?action=new')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-gold-100 text-yellow-700 !rounded-lg">${ICONS.coupons}</span>کد تخفیف</a>
          <a class="quick-action" href="${asset('/orders?status=new')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-emerald-50 text-emerald-600 !rounded-lg">${ICONS.orders}</span>سفارش‌های جدید</a>
          <a class="quick-action" href="${asset('/reports')}"><span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-brand-50 text-brand-600 !rounded-lg">${ICONS.reports}</span>گزارش فروش</a>
        </div>
      </div>

      <div class="card card-pad">
        <h2 class="section-title mb-4">${ICONS.alert} هشدارهای مدیریتی</h2>
        <div class="space-y-2.5">
          ${lowStock.length ? `
            <a href="${asset('/products?stock=low')}" class="flex items-center gap-3 p-3 rounded-xl bg-red-50/70 border border-red-100 hover:bg-red-50 transition-colors">
              <span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-red-100 text-red-600 !rounded-lg">${ICONS.package}</span>
              <span class="text-xs leading-5 text-red-700 flex-1">${faNum(lowStock.length)} محصول موجودی کم دارد: <span class="font-bold">${esc(lowStock.slice(0, 2).map((p) => p.name).join('، '))}${lowStock.length > 2 ? ' و…' : ''}</span></span>
            </a>` : ''}
          ${pendingComments.length ? `
            <a href="${asset('/comments')}" class="flex items-center gap-3 p-3 rounded-xl bg-violet-50/70 border border-violet-100 hover:bg-violet-50 transition-colors">
              <span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-violet-100 text-violet-600 !rounded-lg">${ICONS.comments}</span>
              <span class="text-xs leading-5 text-violet-700 flex-1">${faNum(pendingComments.length)} نظر مشتری در انتظار تأیید است</span>
            </a>` : ''}
          ${expiringCoupons.length ? `
            <a href="${asset('/coupons')}" class="flex items-center gap-3 p-3 rounded-xl bg-gold-100/70 border border-gold-200 hover:bg-gold-100 transition-colors">
              <span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-gold-200 text-yellow-700 !rounded-lg">${ICONS.coupons}</span>
              <span class="text-xs leading-5 text-yellow-800 flex-1">${faNum(expiringCoupons.length)} کد تخفیف فعال به‌زودی منقضی می‌شود</span>
            </a>` : ''}
          ${todayOrders.filter((o) => isCancelled(o)).length ? `
            <a href="${asset('/orders?status=cancelled')}" class="flex items-center gap-3 p-3 rounded-xl bg-cream border border-line hover:bg-cream-100 transition-colors">
              <span class="kpi-icon w-9 h-9 !w-9 !h-9 bg-cream-100 text-muted !rounded-lg">${ICONS.banX}</span>
              <span class="text-xs leading-5 text-muted flex-1">${faNum(todayOrders.filter((o) => isCancelled(o)).length)} سفارش امروز لغو شده است</span>
            </a>` : ''}
          ${!lowStock.length && !pendingComments.length && !expiringCoupons.length ? `<div class="empty-state !py-8"><p class="text-sm">هشدار مهمی وجود ندارد — همه‌چیز مرتب است ✅</p></div>` : ''}
        </div>
      </div>
    </section>

    <!-- آخرین سفارش‌ها + فعالیت‌ها -->
    <section class="grid xl:grid-cols-[1.55fr,1fr] gap-4">
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-4">
          <h2 class="section-title">${ICONS.orders} آخرین سفارش‌ها</h2>
          <a href="${asset('/orders')}" class="text-xs font-medium text-brand-600 hover:underline">همه سفارش‌ها ←</a>
        </div>
        <div id="dash-latest-orders"></div>
      </div>
      <div class="card card-pad">
        <h2 class="section-title mb-4">${ICONS.history} فعالیت‌های اخیر مدیران</h2>
        <div class="space-y-0">
          ${recentActivity.length ? recentActivity.map((a, i) => `
            <div class="flex gap-3 ${i < recentActivity.length - 1 ? 'pb-4 mb-4 border-b border-line/70' : ''}">
              <span class="w-8 h-8 rounded-full bg-cream text-muted flex items-center justify-center text-[11px] font-bold shrink-0">${esc(a.userName.charAt(0))}</span>
              <div class="min-w-0">
                <p class="text-xs leading-5 text-ink"><span class="font-bold">${esc(a.userName)}</span> ${esc(a.action)}</p>
                <p class="text-[11px] text-muted mt-1">${a.module} · ${timeAgo(a.at)}</p>
              </div>
            </div>`).join('') : `<div class="empty-state !py-8"><p class="text-sm">فعالیتی ثبت نشده است.</p></div>`}
        </div>
      </div>
    </section>`;

  /* آخرین سفارش‌ها - جدول کوچک */
  const tbl = document.getElementById('dash-latest-orders');
  if (tbl) {
    tbl.innerHTML = `
      <div class="tbl-wrap">
        <table class="tbl">
          <thead><tr><th>شماره</th><th>مشتری</th><th>مبلغ</th><th>وضعیت</th><th>زمان</th><th></th></tr></thead>
          <tbody>
            ${latest.map((o) => `
              <tr>
                <td class="font-bold text-brand-600" dir="ltr">#${faNum(o.no)}</td>
                <td>${esc(o.customerName)}</td>
                <td class="font-semibold">${money(o.total)}</td>
                <td>${statusBadge(o.status as OrderStatus)}</td>
                <td class="text-muted text-xs">${fmtTime(o.createdAt)}</td>
                <td class="row-actions">
                  <a href="${asset('/orders?q=' + o.no)}" class="btn btn-sm btn-outline">${ICONS.eye} جزئیات</a>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  /* ---------- نمودارها ---------- */
  Chart.defaults.font.family = 'Vazirmatn, sans-serif';
  Chart.defaults.font.size = 11;

  const salesEl = document.getElementById('chart-sales') as HTMLCanvasElement | null;
  if (salesEl) {
    new Chart(salesEl, {
      type: 'line',
      data: {
        labels: days.map((d) => d.label),
        datasets: [{
          label: 'فروش (تومان)',
          data: days.map((d) => d.total),
          borderColor: '#b4151b',
          backgroundColor: (ctx) => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 260);
            g.addColorStop(0, 'rgba(180,21,27,.22)');
            g.addColorStop(1, 'rgba(180,21,27,0)');
            return g;
          },
          borderWidth: 2.5,
          fill: true,
          tension: 0.35,
          pointRadius: days.some((d) => d.total > 0) ? 0 : 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: '#b4151b',
        }],
      },
      options: {
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: { rtl: true, callbacks: { label: (c) => money(Number(c.parsed.y)) } },
        },
        scales: {
          x: { grid: { display: false }, border: { color: '#efe5d6' }, ticks: { maxTicksLimit: 10 } },
          y: { border: { display: false }, ticks: { callback: (v) => faNum(Number(v) / 1000) + ' هزار' } },
        },
      },
    });
  }

  const statusEl = document.getElementById('chart-status') as HTMLCanvasElement | null;
  if (statusEl) {
    const palette: Record<string, string> = {
      new: '#0284c7', confirmed: '#7c3aed', preparing: '#f2b705', ready: '#e0a800',
      dispatched: '#2563eb', completed: '#16a34a', cancelled: '#dc2626',
    };
    const labels = (Object.keys(statusCount) as OrderStatus[]).filter((k) => statusCount[k] > 0);
    new Chart(statusEl, {
      type: 'doughnut',
      data: {
        labels: labels.map((k) => ORDER_STATUS[k].label),
        datasets: [{ data: labels.map((k) => statusCount[k]), backgroundColor: labels.map((k) => palette[k]), borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }],
      },
      options: {
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: { legend: { position: 'bottom', rtl: true, labels: { boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true } } },
      },
    });
  }
}

/* آیکون‌های SVG موردنیاز داشبورد */
const S = (d: string): string => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
export const ICONS: Record<string, string> = {
  orders: S('M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z|M3 6h18|M16 10a4 4 0 0 1-8 0'),
  banknote: S('M2 12a10 10 0 0 1 20 0v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z|M12 12v4|M12 8h.01'),
  trending: S('M3 17l6-6 4 4 8-8|M14 7h7v7'),
  clock: S('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z|M12 6v6l4 2'),
  done: S('M21.8 10A10 10 0 1 1 17 3.3|M9 11l3 3L22 4'),
  cash: S('M12 2v20|M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'),
  plus: S('M12 5v14|M5 12h14'),
  articles: S('M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z|M14 2v5h5'),
  media: S('M18 22H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2Z|M22 12h-4l-3 9L9 8l-3 5H2'),
  coupons: S('M2.5 8.9a2 2 0 0 1 2-2.9H19.5a2 2 0 0 1 2 2.9v1.1a2 2 0 1 0 0 4v1.1a2 2 0 0 1-2 2.9H4.5a2 2 0 0 1-2-2.9V14a2 2 0 1 0 0-4Z|M13 5v2|M13 17v2|M13 11v2'),
  alert: S('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z|M12 8v4|M12 16h.01'),
  package: S('M16.5 9.4 7.5 4.2|M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z'),
  comments: S('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z'),
  banX: S('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z|m15 9-6 6|m9 9 6 6'),
  reports: S('M3 3v16a2 2 0 0 0 2 2h16|M18 17V9|M13 17V5|M8 17v-3'),
  history: S('M3 12a9 9 0 1 0 9-9 9 9 0 0 0-7.6 4.2|M3 4v4h4|M12 7v5l3 2'),
  eye: S('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'),
  rocket: S('M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2 0-2.8-.8-.7-2.1-.7-3 .8Z|M12 15l-3-3a22 22 0 0 1 2-3.9A12.7 12.7 0 0 1 21.6 2c0 2.7-.8 7.5-6 10.6a22 22 0 0 1-3.9 2.4Z|M9 12H4s.5-3.9 1.7-5.1c1.2-1.2 4.4-1 4.4-1|M12 15v5s3.9-.5 5.1-1.7c1.2-1.2 1-4.4 1-4.4'),
  flame: S('M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3 1.1-2.3 2.6-3.6 5-4 0 2 .8 3 2 4.3a6.5 6.5 0 1 1-11 4.6c0-1.6.6-3 1.6-4.2.4 1 .9 1.7 1.4 2.3'),
};
