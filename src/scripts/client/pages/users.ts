/** مدیریت کاربران پنل و دسترسی ماژول‌ها — احراز هویت نمایشی سمت کلاینت */
import { all, insert, update, remove, logActivity, getSession } from '../core/store';
import type { User } from '../../seed';
import { esc, faNum } from '../core/utils';
import { renderTable, openModal, toast, confirmDialog, validateForm, formValues, type Column } from '../core/ui';

const MODULES: { key: string; label: string }[] = [
  { key: 'dashboard', label: 'داشبورد' },
  { key: 'orders', label: 'سفارش‌ها' },
  { key: 'products', label: 'محصولات و دسته‌ها' },
  { key: 'content', label: 'محتوای سایت (مقالات/صفحات/بنر/نظرات)' },
  { key: 'media', label: 'کتابخانه رسانه' },
  { key: 'customers', label: 'مشتریان' },
  { key: 'discounts', label: 'کدهای تخفیف' },
  { key: 'reports', label: 'گزارش‌ها' },
  { key: 'users', label: 'کاربران' },
  { key: 'settings', label: 'تنظیمات' },
];

const ROLE_PRESET: Record<string, string[]> = {
  'مدیر کل': MODULES.map((m) => m.key),
  'مدیر محتوا': ['dashboard', 'products', 'content', 'media'],
  'مدیر فروش': ['dashboard', 'orders', 'customers', 'discounts', 'reports'],
  'پشتیبانی': ['dashboard', 'orders', 'customers'],
};

export function init(): void {
  const root = document.getElementById('users-root');
  if (!root) return;

  root.innerHTML = `
    <div class="flex items-start justify-between gap-3 flex-wrap">
      <div>
        <h1 class="page-title">کاربران و دسترسی‌ها</h1>
        <p class="page-sub">مدیران پنل و سطح دسترسی آن‌ها به ماژول‌ها</p>
      </div>
      <button type="button" id="new-user" class="btn btn-primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        کاربر جدید
      </button>
    </div>

    <div class="rounded-xl bg-gold-100/60 border border-gold-200 p-4 text-xs leading-6 text-yellow-800 flex items-start gap-2.5">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 shrink-0"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
      <span>کنترل دسترسی در این نمونه‌کار فقط <b>سمت کلاینت و نمایشی</b> است و امنیت واقعی سمت سرور جایگزین آن می‌شود. رمز همه حساب‌های نمایشی: <b dir="ltr">123456</b></span>
    </div>

    <div class="card card-pad"><div id="users-table"></div></div>`;

  const table = document.getElementById('users-table')!;
  const me = getSession();

  const columns: Column<User>[] = [
    { key: 'name', label: 'کاربر', sortable: true, render: (u) => `
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-sm shadow-sm" style="background:${esc(u.color)}">${esc(u.name.charAt(0))}</span>
        <div class="leading-5">
          <div class="font-semibold text-ink">${esc(u.name)} ${me?.userId === u.id ? '<span class="badge badge-blue">شما</span>' : ''}</div>
          <div class="text-[11px] text-muted" dir="ltr">@${esc(u.username)}</div>
        </div>
      </div>` },
    { key: 'role', label: 'نقش', sortable: true, render: (u) => `<span class="badge badge-violet">${esc(u.role)}</span>` },
    { key: 'permissions', label: 'دسترسی‌ها', render: (u) => `<span class="text-xs text-muted">${faNum(u.permissions.length)} ماژول</span>` },
    { key: 'active', label: 'حساب', sortable: true, render: (u) => u.active
      ? '<span class="badge badge-green">فعال</span>'
      : '<span class="badge badge-gray">غیرفعال</span>' },
    { key: 'actions', label: 'عملیات', class: '!text-end', render: (u) => `
      <div class="row-actions">
        <button class="icon-btn !w-8.5 !h-8.5" data-edit="${u.id}" title="ویرایش"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
        ${me?.userId !== u.id ? `<button class="icon-btn !w-8.5 !h-8.5 !text-red-500 hover:!bg-red-50" data-del="${u.id}" title="حذف"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="m8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>` : ''}
      </div>` },
  ];

  const refresh = () => renderTable(table, { columns, rows: all<User>('users'), pageSize: 10, emptyText: 'کاربری ثبت نشده است' });

  table.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const ed = t.closest<HTMLElement>('[data-edit]');
    if (ed) { openForm(ed.dataset.edit!); return; }
    const dl = t.closest<HTMLElement>('[data-del]');
    if (dl) {
      const u = all<User>('users').find((x) => x.id === dl.dataset.del)!;
      const ok = await confirmDialog({ title: 'حذف کاربر', text: `کاربر «${u.name}» حذف شود؟`, confirmText: 'حذف کن', danger: true });
      if (!ok) return;
      remove('users', u.id);
      logActivity(`کاربر «${u.name}» را حذف کرد`, 'کاربران');
      toast('کاربر حذف شد');
      refresh();
    }
  });

  document.getElementById('new-user')!.addEventListener('click', () => openForm());

  function openForm(id?: string): void {
    const u = id ? all<User>('users').find((x) => x.id === id) : undefined;
    const m = openModal({
      title: u ? `ویرایش کاربر «${u.name}»` : 'کاربر جدید',
      size: 'lg',
      body: `
        <form id="u-form" novalidate>
          <div class="grid md:grid-cols-2 gap-4">
            <div class="field">
              <label class="label" for="uf-name">نام و نام خانوادگی *</label>
              <input class="input" id="uf-name" name="name" value="${esc(u?.name ?? '')}" data-validate="required" />
            </div>
            <div class="field">
              <label class="label" for="uf-username">نام کاربری (لاتین) *</label>
              <input class="input" id="uf-username" name="username" value="${esc(u?.username ?? '')}" data-validate="required" dir="ltr" placeholder="manager" />
            </div>
            <div class="field">
              <label class="label" for="uf-pass">رمز عبور *</label>
              <input class="input" id="uf-pass" name="password" value="${esc(u?.password ?? '123456')}" data-validate="required|min:4" dir="ltr" />
              <p class="text-[11px] text-muted mt-1.5">فقط نمایشی — در نسخه واقعی هش سمت سرور ذخیره می‌شود.</p>
            </div>
            <div class="field">
              <label class="label" for="uf-role">نقش مدیریتی *</label>
              <select class="input" id="uf-role" name="role">
                ${Object.keys(ROLE_PRESET).map((r) => `<option value="${r}" ${u?.role === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
            <div class="field md:col-span-2">
              <label class="label">دسترسی ماژول‌ها</label>
              <div class="grid sm:grid-cols-2 gap-2.5 rounded-xl border border-line/70 p-4" id="uf-perms">
                ${MODULES.map((mod) => `
                  <label class="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" class="checkbox" name="perm-${mod.key}" data-perm-key="${mod.key}" ${u ? (u.permissions.includes(mod.key) ? 'checked' : '') : ['dashboard', 'orders'].includes(mod.key) ? 'checked' : ''} />
                    ${mod.label}
                  </label>`).join('')}
              </div>
              <button type="button" class="btn btn-sm btn-ghost mt-2" id="uf-apply-role">اعمال دسترسی پیش‌فرض نقش</button>
            </div>
            <label class="flex items-center gap-2 text-sm cursor-pointer md:col-span-2"><input type="checkbox" name="active" class="checkbox" ${u ? (u.active ? 'checked' : '') : 'checked'} /> حساب فعال باشد (امکان ورود دارد)</label>
          </div>
        </form>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close>انصراف</button>
        <button type="button" class="btn btn-primary" id="uf-save">${u ? 'ذخیره تغییرات' : 'ایجاد کاربر'}</button>`,
    });
    const form = m.root.querySelector<HTMLFormElement>('#u-form')!;

    m.root.querySelector('#uf-apply-role')!.addEventListener('click', () => {
      const role = (m.root.querySelector<HTMLSelectElement>('#uf-role')!).value;
      const preset = ROLE_PRESET[role] ?? [];
      m.root.querySelectorAll<HTMLInputElement>('[data-perm-key]').forEach((cb) => {
        cb.checked = preset.includes(cb.dataset.permKey!);
      });
      toast(`دسترسی‌های پیش‌فرض نقش «${role}» اعمال شد`, 'info');
    });

    m.root.querySelector('#uf-save')!.addEventListener('click', () => {
      if (!validateForm(form)) return;
      const v = formValues(form);
      const usernameTaken = all<User>('users').some((x) => x.username === v.username && x.id !== u?.id);
      if (usernameTaken) { toast('این نام کاربری قبلاً ثبت شده است', 'error'); return; }
      const perms = [...m.root.querySelectorAll<HTMLInputElement>('[data-perm-key]')].filter((cb) => cb.checked).map((cb) => cb.dataset.permKey!);
      const colors = ['#b4151b', '#c97200', '#2563eb', '#7c3aed', '#0d9488', '#be185d'];
      const payload: User = {
        id: u?.id ?? `u${Date.now()}`,
        name: v.name,
        username: v.username.toLowerCase(),
        password: v.password,
        role: v.role,
        permissions: perms,
        active: !!(form.elements.namedItem('active') as HTMLInputElement).checked,
        color: u?.color ?? colors[all<User>('users').length % colors.length],
      };
      if (u) update<User>('users', u.id, payload); else insert('users', payload);
      logActivity(u ? `کاربر «${payload.name}» را ویرایش کرد` : `کاربر جدید «${payload.name}» را ایجاد کرد`, 'کاربران');
      toast(u ? 'کاربر ذخیره شد' : 'کاربر جدید ایجاد شد');
      m.close();
      refresh();
    });
  }

  refresh();
}
