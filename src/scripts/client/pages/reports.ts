/** گزارش‌ها و تحلیل فروش — روزانه/هفتگی/ماهانه، پرفروش‌ها، دسته‌بندی‌ها، لغوشده‌ها و CSV */
import Chart from 'chart.js/auto';
import { all } from '../core/store';
import type { Order, Product, Customer } from '../../seed';
import { money, faNum, esc, exportCSV, ORDER_STATUS, type OrderStatus } from '../core/utils';
import { toast } from '../core/ui';

const RANGES: Record<string, { label: string; days: number }> = {
  '7': { label: '۷ روز اخیر', days: 7 },
  '30': { label: '۳۰ روز اخیر', days: 30 },
  '90': { label: '۳ ماه اخیر', days: 90 },
};

export function init(): void {
  const root = document.getElementById('reports-root');
  if (!root) return;

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">گزارش‌ها و تحلیل فروش</h1>
        <p class="page-sub">تحلیل عملکرد فروش بر اساس داده‌های سفارش‌ها</p>
      </div>
      <div class="flex items-center gap-2">
        <select class="input !w-auto" id="r-range">
          ${Object.entries(RANGES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-outline" id="r-csv">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>
          خروجی CSV سفارش‌ها
        </button>
      </div>
    </div>

    <section class="grid grid-cols-2 xl:grid-cols-4 gap-3.5" id="r-kpis"></section>

    <section class="grid lg:grid-cols-2 gap-4">
      <div class="card card-pad">
        <h2 class="section-title mb-4">فروش روزانه</h2>
        <div class="h-60"><canvas id="r-daily"></canvas></div>
      </div>
      <div class="card card-pad">
        <h2 class="section-title mb-4">فروش هفتگی</h2>
        <div class="h-60"><canvas id="r-weekly"></canvas></div>
      </div>
      <div class="card card-pad">
        <h2 class="section-title mb-4">فروش ماهانه (۱۲ ماه)</h2>
        <div class="h-60"><canvas id="r-monthly"></canvas></div>
      </div>
      <div class="card card-pad">
        <h2 class="section-title mb-4">عملکرد دسته‌بندی‌ها</h2>
        <div class="h-60"><canvas id="r-cats"></canvas></div>
      </div>
    </section>

    <section class="grid lg:grid-cols-2 gap-4">
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-4">
          <h2 class="section-title">محصولات پرفروش</h2>
          <button type="button" class="btn btn-sm btn-ghost" id="r-csv-products">CSV</button>
        </div>
        <div id="r-top-products" class="space-y-3"></div>
      </div>
      <div class="card card-pad">
        <div class="flex items-center justify-between mb-4">
          <h2 class="section-title">مشتریان برتر</h2>
          <button type="button" class="btn btn-sm btn-ghost" id="r-csv-customers">CSV</button>
        </div>
        <div id="r-top-customers"></div>
      </div>
    </section>

    <section class="card card-pad">
      <h2 class="section-title mb-4">سفارش‌های لغوشده (${RANGES['30'].label})</h2>
      <div id="r-cancelled"></div>
    </section>`;

  Chart.defaults.font.family = 'Vazirmatn, sans-serif';
  Chart.defaults.font.size = 11;
  const charts: Chart[] = [];

  const render = (rangeKey: string): void => {
    const orders = all<Order>('orders');
    const products = all<Product>('products');
    const cats = all<{ id: string; name: string }>('categories');
    const days = RANGES[rangeKey].days;
    const from = Date.now() - days * 86400_000;
    const valid = orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= from);

    /* KPI ها */
    const revenue = valid.reduce((s, o) => s + o.total, 0);
    const cancelled = orders.filter((o) => o.status === 'cancelled' && new Date(o.createdAt).getTime() >= from);
    const avg = revenue / Math.max(1, valid.length);
    const kpis = document.getElementById('r-kpis')!;
    const prevFrom = from - days * 86400_000;
    const prevRevenue = orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= prevFrom && new Date(o.createdAt).getTime() < from).reduce((s, o) => s + o.total, 0);
    const growth = prevRevenue ? ((revenue - prevRevenue) / prevRevenue) * 100 : 0;
    kpis.innerHTML = `
      ${kpi('درآمد دوره', money(revenue), 'bg-brand-50 text-brand-600', growth >= 0 ? `▲ ${faNum(Math.round(growth))}٪ نسبت به دوره قبل` : `▼ ${faNum(Math.abs(Math.round(growth)))}٪ نسبت به دوره قبل`)}
      ${kpi('سفارش موفق', `${faNum(valid.length)} سفارش`, 'bg-emerald-50 text-emerald-600', `${faNum(cancelled.length)} سفارش لغوشده در دوره`)}
      ${kpi('میانگین سفارش', money(Math.round(avg)), 'bg-sky-50 text-sky-600', 'ارزش متوسط هر سفارش')}
      ${kpi('تعداد اقلام فروخته‌شده', `${faNum(valid.reduce((s, o) => s + o.items.reduce((x, i) => x + i.qty, 0), 0))} عدد`, 'bg-gold-100 text-yellow-700', 'در بازه انتخابی')}`;

    /* فروش روزانه */
    const daily: { label: string; v: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toDateString();
      daily.push({
        label: new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'short' }).format(d),
        v: orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).toDateString() === key).reduce((s, o) => s + o.total, 0),
      });
    }

    /* فروش هفتگی (۸ هفته اخیر) */
    const weekly: { label: string; v: number }[] = [];
    for (let w = 7; w >= 0; w--) {
      const end = Date.now() - w * 7 * 86400_000;
      const start = end - 7 * 86400_000;
      weekly.push({
        label: w === 0 ? 'این هفته' : `${faNum(w)} هفته قبل`,
        v: orders.filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).getTime() > start && new Date(o.createdAt).getTime() <= end).reduce((s, o) => s + o.total, 0),
      });
    }

    /* فروش ماهانه ۱۲ ماه */
    const monthly: { label: string; v: number }[] = [];
    const monthFmt = new Intl.DateTimeFormat('fa-IR', { month: 'short' });
    for (let m = 11; m >= 0; m--) {
      const d = new Date(); d.setMonth(d.getMonth() - m, 1);
      const ym = `${d.getFullYear()}-${d.getMonth()}`;
      monthly.push({
        label: monthFmt.format(d),
        v: orders.filter((o) => o.status !== 'cancelled' && (() => { const od = new Date(o.createdAt); return `${od.getFullYear()}-${od.getMonth()}` === ym; })()).reduce((s, o) => s + o.total, 0),
      });
    }

    /* دسته‌بندی‌ها */
    const catSales = new Map<string, number>();
    valid.forEach((o) => o.items.forEach((it) => {
      const p = products.find((x) => x.id === it.productId);
      if (!p) return;
      const cn = cats.find((c) => c.id === p.categoryId)?.name ?? 'سایر';
      catSales.set(cn, (catSales.get(cn) ?? 0) + it.price * it.qty);
    }));

    charts.forEach((c) => c.destroy());
    charts.length = 0;

    charts.push(barChart('r-daily', daily.map((d) => d.label), daily.map((d) => d.v), '#b4151b'));
    charts.push(barChart('r-weekly', weekly.map((d) => d.label), weekly.map((d) => d.v), '#c97200'));
    charts.push(lineChart('r-monthly', monthly.map((d) => d.label), monthly.map((d) => d.v)));
    const catColors = ['#b4151b', '#c92823', '#e25a50', '#ee948a', '#c97200', '#f2b705', '#f7cf55', '#0d9488'];
    charts.push(doughnutChart('r-cats', [...catSales.keys()], [...catSales.values()], catColors));

    /* پرفروش‌ها */
    const sold = new Map<string, number>();
    valid.forEach((o) => o.items.forEach((it) => sold.set(it.productId, (sold.get(it.productId) ?? 0) + it.qty)));
    const top = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
      .map(([pid, qty]) => ({ p: products.find((x) => x.id === pid), qty })).filter((x) => x.p);
    document.getElementById('r-top-products')!.innerHTML = top.length ? top.map(({ p, qty }, i) => `
      <div class="flex items-center gap-3">
        <span class="w-6 text-xs font-bold text-muted">${faNum(i + 1)}</span>
        <img src="${esc(p!.image)}" alt="" width="40" height="40" loading="lazy" class="w-10 h-10 rounded-lg object-cover border border-line/70" />
        <span class="flex-1 min-w-0 text-sm font-medium text-ink truncate">${esc(p!.name)}</span>
        <span class="badge badge-amber">${faNum(qty)} عدد</span>
        <span class="text-xs text-muted w-28 text-end">${money(qty * (p!.discountPrice ?? p!.price))}</span>
      </div>`).join('') : '<p class="text-sm text-muted">فروشی در این بازه ثبت نشده است.</p>';

    /* مشتریان برتر */
    const customers = all<Customer>('customers');
    const cusAgg = new Map<string, { name: string; total: number; n: number }>();
    valid.forEach((o) => {
      const c = cusAgg.get(o.phone) ?? { name: o.customerName, total: 0, n: 0 };
      c.total += o.total; c.n++;
      cusAgg.set(o.phone, c);
    });
    const topCus = [...cusAgg.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 8);
    document.getElementById('r-top-customers')!.innerHTML = topCus.length ? `
      <div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>مشتری</th><th>سفارش</th><th>مجموع خرید</th></tr></thead>
        <tbody>${topCus.map(([phone, c]) => {
          const cu = customers.find((x) => x.phone === phone);
          return `<tr><td class="font-medium">${esc(cu?.name ?? c.name)}<div class="text-[10px] text-muted" dir="ltr">${esc(phone)}</div></td><td>${faNum(c.n)}</td><td class="font-semibold">${money(c.total)}</td></tr>`;
        }).join('')}</tbody>
      </table></div>` : '<p class="text-sm text-muted">داده‌ای موجود نیست.</p>';

    /* لغوشده‌ها */
    document.getElementById('r-cancelled')!.innerHTML = cancelled.length ? `
      <div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>شماره</th><th>مشتری</th><th>مبلغ</th><th>تاریخ</th><th>علت (یادداشت)</th></tr></thead>
        <tbody>${cancelled.map((o) => `
          <tr><td class="font-bold text-brand-600" dir="ltr">#${faNum(o.no)}</td><td>${esc(o.customerName)}</td><td class="font-semibold">${money(o.total)}</td><td class="text-xs text-muted">${new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short' }).format(new Date(o.createdAt))}</td><td class="text-xs text-muted">${esc(o.notes[0]?.text ?? 'ثبت نشده')}</td></tr>`).join('')}</tbody>
      </table></div>` : '<div class="empty-state !py-8"><p class="text-sm">در این بازه سفارش لغوشده‌ای وجود ندارد 🎉</p></div>';

    function kpi(label: string, value: string, tint: string, sub: string): string {
      return `
        <div class="card card-pad flex items-center gap-3.5">
          <span class="kpi-icon ${tint}">${label === 'درآمد دوره' ? ICONS.r.banknote : label === 'سفارش موفق' ? ICONS.r.check : label === 'میانگین سفارش' ? ICONS.r.cash : ICONS.r.box}</span>
          <div class="min-w-0">
            <div class="text-xs text-muted">${label}</div>
            <div class="text-lg font-extrabold text-ink mt-0.5 leading-7">${value}</div>
            <div class="text-[11px] text-muted/80 mt-0.5">${sub}</div>
          </div>
        </div>`;
    }
  };

  document.getElementById('r-range')!.addEventListener('change', (e) => {
    render((e.target as HTMLSelectElement).value);
  });

  document.getElementById('r-csv')!.addEventListener('click', () => {
    const days = RANGES[(document.getElementById('r-range') as HTMLSelectElement).value].days;
    const from = Date.now() - days * 86400_000;
    const rows = all<Order>('orders').filter((o) => new Date(o.createdAt).getTime() >= from);
    exportCSV('fastbite-sales-report.csv', ['شماره', 'مشتری', 'وضعیت', 'مبلغ (تومان)', 'تاریخ'],
      rows.map((o) => [o.no, o.customerName, ORDER_STATUS[o.status as OrderStatus].label, o.total, o.createdAt]));
    toast('گزارش CSV دانلود شد');
  });
  document.getElementById('r-csv-products')!.addEventListener('click', () => {
    const sold = new Map<string, number>();
    all<Order>('orders').filter((o) => o.status !== 'cancelled').forEach((o) => o.items.forEach((it) => sold.set(it.productId, (sold.get(it.productId) ?? 0) + it.qty)));
    exportCSV('fastbite-top-products.csv', ['محصول', 'تعداد فروش'], [...sold.entries()].map(([pid, qty]) => {
      const p = all<Product>('products').find((x) => x.id === pid);
      return [p?.name ?? '—', qty];
    }));
    toast('گزارش پرفروش‌ها دانلود شد');
  });
  document.getElementById('r-csv-customers')!.addEventListener('click', () => {
    const agg = new Map<string, { name: string; total: number; n: number }>();
    all<Order>('orders').filter((o) => o.status !== 'cancelled').forEach((o) => {
      const c = agg.get(o.phone) ?? { name: o.customerName, total: 0, n: 0 };
      c.total += o.total; c.n++;
      agg.set(o.phone, c);
    });
    exportCSV('fastbite-top-customers.csv', ['مشتری', 'تلفن', 'سفارش‌ها', 'مجموع خرید (تومان)'],
      [...agg.entries()].map(([phone, c]) => [c.name, phone, c.n, c.total]));
    toast('گزارش مشتریان دانلود شد');
  });

  render('30');
}

/* ---------- نمودارها ---------- */
function barChart(id: string, labels: string[], values: number[], color: string): Chart {
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return null as unknown as Chart;
  return new Chart(el, {
    type: 'bar',
    data: { labels, datasets: [{ data: values, backgroundColor: color + 'cc', hoverBackgroundColor: color, borderRadius: 6, maxBarThickness: 26 }] },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { rtl: true, callbacks: { label: (c) => money(Number(c.parsed.y)) } } },
      scales: {
        x: { grid: { display: false }, border: { color: '#efe5d6' }, ticks: { maxTicksLimit: 8 } },
        y: { border: { display: false }, ticks: { callback: (v) => faNum(Number(v) / 1000) + ' هزار' } },
      },
    },
  });
}

function lineChart(id: string, labels: string[], values: number[]): Chart {
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return null as unknown as Chart;
  return new Chart(el, {
    type: 'line',
    data: { labels, datasets: [{ data: values, borderColor: '#8c1210', borderWidth: 2.5, tension: 0.35, fill: true, backgroundColor: 'rgba(140,18,16,.12)', pointHoverRadius: 5 }] },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { rtl: true, callbacks: { label: (c) => money(Number(c.parsed.y)) } } },
      scales: {
        x: { grid: { display: false }, border: { color: '#efe5d6' } },
        y: { border: { display: false }, ticks: { callback: (v) => faNum(Number(v) / 1000) + ' هزار' } },
      },
    },
  });
}

function doughnutChart(id: string, labels: string[], values: number[], colors: string[]): Chart {
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return null as unknown as Chart;
  return new Chart(el, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors.slice(0, labels.length), borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }] },
    options: {
      maintainAspectRatio: false,
      cutout: '58%',
      plugins: { legend: { position: 'bottom', rtl: true, labels: { boxWidth: 10, boxHeight: 10, padding: 10, usePointStyle: true } }, tooltip: { rtl: true, callbacks: { label: (c) => money(Number(c.parsed)) } } },
    },
  });
}

const S3 = (d: string): string => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const ICONS = {
  r: {
    banknote: S3('M2 12a10 10 0 0 1 20 0v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z|M12 12v4'),
    check: S3('M21.8 10A10 10 0 1 1 17 3.3|M9 11l3 3L22 4'),
    cash: S3('M12 2v20|M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'),
    box: S3('M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z|M3.3 7 12 12l8.7-5|M12 22V12'),
  },
};
