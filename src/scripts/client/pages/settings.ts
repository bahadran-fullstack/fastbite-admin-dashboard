/** تنظیمات پنل — اطلاعات رستوران، نمایش، اعلان‌ها و بازنشانی داده‌های نمونه */
import { getSettings, setSettings, resetAllData, logActivity } from '../core/store';
import type { SeedData } from '../../seed';
import { esc, faNum } from '../core/utils';
import { toast, validateForm, formValues, confirmDialog } from '../core/ui';
import { openMediaPicker } from '../core/picker';
import { hydrateImages } from '../core/images';
import { seed as initialSeed } from '../../seed';

export function init(): void {
  const root = document.getElementById('settings-root');
  if (!root) return;
  const s = getSettings();

  root.innerHTML = `
    <div>
      <h1 class="page-title">تنظیمات پنل</h1>
      <p class="page-sub">اطلاعات رستوران، تنظیمات نمایش و اعلان‌ها</p>
    </div>

    <form id="settings-form" novalidate>
      <div class="grid xl:grid-cols-2 gap-4">
        <!-- اطلاعات رستوران -->
        <div class="card card-pad space-y-4 xl:col-span-2">
          <h2 class="section-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22 4 3a6.97 6.97 0 0 1 14 0L16 22"/><path d="M6 12h12"/><path d="M3.82 13h16.36a1 1 0 0 1 .98 1.2l-1.02 5.08A2 2 0 0 1 18.2 21H7.8a2 2 0 0 1-1.94-1.72l-1.02-5.08a1 1 0 0 1 .98-1.2Z"/></svg>
            اطلاعات رستوران و برند
          </h2>
          <div class="grid md:grid-cols-3 gap-4">
            <div class="field">
              <label class="label" for="sf-brand">نام برند *</label>
              <input class="input" id="sf-brand" name="brandName" value="${esc(s.brandName)}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="sf-phone">شماره تماس *</label>
              <input class="input" id="sf-phone" name="phone" value="${esc(s.phone)}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="sf-hours">ساعات کاری</label>
              <input class="input" id="sf-hours" name="hours" value="${esc(s.hours)}" />
            </div>
            <div class="field md:col-span-3">
              <label class="label" for="sf-address">آدرس</label>
              <input class="input" id="sf-address" name="address" value="${esc(s.address)}" />
            </div>
            <div class="field md:col-span-3">
              <label class="label">لوگو</label>
              <div class="flex items-center gap-3.5 flex-wrap">
                <img id="sf-logo-preview" src="${esc(s.logo ?? '')}" alt="لوگو" width="56" height="56" class="w-14 h-14 rounded-xl object-cover border border-line/70 bg-cream-100 ${s.logo ? '' : 'hidden'}" />
                <input type="hidden" name="logo" id="sf-logo" value="${esc(s.logo ?? '')}" />
                <button type="button" class="btn btn-outline btn-sm" id="sf-logo-pick">انتخاب از کتابخانه رسانه</button>
                ${s.logo ? `<button type="button" class="btn btn-ghost btn-sm !text-red-500" id="sf-logo-remove">حذف لوگو</button>` : ''}
                <span class="text-[11px] text-muted">اگر لوگویی انتخاب نشود، آیکون پیش‌فرض برگر نمایش داده می‌شود.</span>
              </div>
            </div>
          </div>
        </div>

        <!-- شبکه‌های اجتماعی -->
        <div class="card card-pad space-y-4">
          <h2 class="section-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/></svg>
            شبکه‌های اجتماعی
          </h2>
          <div class="field">
            <label class="label" for="sf-instagram">اینستاگرام (آیدی)</label>
            <input class="input" id="sf-instagram" name="instagram" value="${esc(s.social.instagram)}" dir="ltr" />
          </div>
          <div class="field">
            <label class="label" for="sf-telegram">تلگرام (آیدی)</label>
            <input class="input" id="sf-telegram" name="telegram" value="${esc(s.social.telegram)}" dir="ltr" />
          </div>
          <div class="field">
            <label class="label" for="sf-whatsapp">واتساپ (شماره)</label>
            <input class="input" id="sf-whatsapp" name="whatsapp" value="${esc(s.social.whatsapp)}" dir="ltr" />
          </div>
          <div class="field">
            <label class="label" for="sf-site">وب‌سایت (URL)</label>
            <input class="input" id="sf-site" name="site" value="${esc(s.social.site)}" dir="ltr" />
          </div>
        </div>

        <!-- تنظیمات فروش و نمایش -->
        <div class="card card-pad space-y-4">
          <h2 class="section-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>
            تنظیمات فروش و نمایش
          </h2>
          <div class="field">
            <label class="label" for="sf-delivery">هزینه ارسال پیش‌فرض (تومان) *</label>
            <input class="input" id="sf-delivery" name="deliveryFee" type="number" min="0" value="${s.deliveryFee}" data-validate="required|number" />
          </div>
          <div class="field">
            <label class="label" for="sf-lowstock">آستانه هشدار کم‌موجودی (عدد) *</label>
            <input class="input" id="sf-lowstock" name="lowStockThreshold" type="number" min="0" value="${s.lowStockThreshold}" data-validate="required|number" />
          </div>
          <div class="field">
            <label class="label" for="sf-perpage">تعداد ردیف هر صفحه در جدول‌ها</label>
            <select class="input" id="sf-perpage" name="itemsPerPage">
              ${[10, 15, 20, 25].map((n) => `<option value="${n}" ${s.itemsPerPage === n ? 'selected' : ''}>${faNum(n)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="label" for="sf-note">یادداشت داخلی مدیر</label>
            <textarea class="input" id="sf-note" name="adminNote" rows="3">${esc(s.adminNote)}</textarea>
          </div>
        </div>

        <!-- اعلان‌ها -->
        <div class="card card-pad space-y-4">
          <h2 class="section-title">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
            تنظیمات اعلان‌ها
          </h2>
          ${[
            { key: 'notifOrders', label: 'هشدار سفارش‌های جدید و در انتظار', desc: 'نمایش سفارش‌های جدید در اعلان‌های هدر' },
            { key: 'notifLowStock', label: 'هشدار کم‌موجودی محصولات', desc: `محصولات با موجودی ${faNum(s.lowStockThreshold)} و کمتر` },
            { key: 'notifComments', label: 'هشدار نظرات در انتظار تأیید', desc: 'نمایش نظرات جدید در اعلان‌های هدر' },
          ].map((n) => `
            <div class="flex items-center justify-between gap-4 rounded-xl border border-line/70 p-3.5">
              <div>
                <div class="text-sm font-semibold text-ink">${n.label}</div>
                <div class="text-[11px] text-muted mt-0.5">${n.desc}</div>
              </div>
              <button type="button" class="switch ${s[n.key as 'notifOrders'] ? 'on' : ''}" data-notif="${n.key}"></button>
            </div>`).join('')}
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 mt-2">
        <div class="flex items-center gap-3">
          <button type="button" class="btn btn-primary btn-lg" id="sf-save">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>
            ذخیره تنظیمات
          </button>
          <span class="text-xs text-muted">تنظیمات در مرورگر شما ذخیره می‌شود و پس از Refresh باقی می‌ماند.</span>
        </div>
        <button type="button" class="btn btn-outline !text-red-600 hover:!border-red-300" id="sf-reset">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9 9 0 0 0-6.8 3.1L3 8"/><path d="M3 3v5h5"/></svg>
          بازنشانی داده‌های نمونه
        </button>
      </div>
    </form>`;

  const form = document.getElementById('settings-form') as HTMLFormElement;

  /* لوگو */
  document.getElementById('sf-logo-pick')?.addEventListener('click', () => {
    openMediaPicker({
      multiple: false,
      onDone: (sel) => {
        if (!sel.length) return;
        (document.getElementById('sf-logo') as HTMLInputElement).value = sel[0];
        const pv = document.getElementById('sf-logo-preview') as HTMLImageElement;
        pv.src = sel[0];
        pv.classList.remove('hidden');
        void hydrateImages(form);
      },
    });
  });
  document.getElementById('sf-logo-remove')?.addEventListener('click', () => {
    (document.getElementById('sf-logo') as HTMLInputElement).value = '';
    document.getElementById('sf-logo-preview')?.classList.add('hidden');
  });

  /* اعلان‌ها (سوییچ‌ها فقط UI هستند، مقدار نهایی هنگام ذخیره خوانده می‌شود) */
  form.addEventListener('click', (e) => {
    const sw = (e.target as HTMLElement).closest<HTMLElement>('[data-notif]');
    if (sw) sw.classList.toggle('on');
  });

  /* ذخیره */
  document.getElementById('sf-save')!.addEventListener('click', () => {
    if (!validateForm(form)) return;
    const v = formValues(form);
    const notif = (key: string) => !!form.querySelector<HTMLElement>(`[data-notif="${key}"]`)?.classList.contains('on');
    setSettings({
      brandName: v.brandName,
      logo: v.logo || null,
      phone: v.phone,
      address: v.address,
      hours: v.hours,
      social: { instagram: v.instagram, telegram: v.telegram, whatsapp: v.whatsapp, site: v.site },
      deliveryFee: Number(v.deliveryFee),
      lowStockThreshold: Number(v.lowStockThreshold),
      itemsPerPage: Number(v.itemsPerPage),
      adminNote: v.adminNote,
      notifOrders: notif('notifOrders'),
      notifLowStock: notif('notifLowStock'),
      notifComments: notif('notifComments'),
    });
    logActivity('تنظیمات پنل را ویرایش کرد', 'تنظیمات');
    toast('تنظیمات ذخیره شد — برخی تغییرات (مثل نام برند) در سایدبار از همین لحظه اعمال می‌شود');
    const brand = document.querySelector('#sidebar .text-white.font-bold');
    if (brand) brand.textContent = v.brandName;
  });

  /* بازنشانی داده‌ها */
  document.getElementById('sf-reset')!.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'بازنشانی داده‌های نمونه',
      text: 'همه تغییرات شما (محصولات، سفارش‌ها، مقالات و…) پاک می‌شود و داده‌های نمونه اولیه بازگردانده می‌شود. تصاویر کتابخانه رسانه حفظ می‌شوند. ادامه می‌دهید؟',
      confirmText: 'بازنشانی کن',
      danger: true,
    });
    if (!ok) return;
    resetAllData(initialSeed as SeedData);
    localStorage.removeItem('fb_session');
    toast('داده‌ها بازنشانی شد — در حال انتقال به صفحه ورود…', 'info');
    setTimeout(() => { location.reload(); }, 1200);
  });
}
