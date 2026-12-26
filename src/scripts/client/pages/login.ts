/** صفحه ورود — احراز هویت نمایشی سمت کلاینت */
import { all, setSession, logActivity } from '../core/store';
import { asset, qs } from '../core/utils';
import { validateForm, formValues } from '../core/ui';
import type { User } from '../../seed';

export function init(): void {
  // اگر از قبل وارد شده، مستقیم به داشبورد
  if (localStorage.getItem('fb_session')) { location.replace(asset('/')); return; }

  const form = qs<HTMLFormElement>('#login-form');
  const err = qs('#login-error');
  if (!form) return;

  const submit = () => {
    if (!validateForm(form)) return;
    const { username, password } = formValues(form);
    const users = all<User>('users');
    const user = users.find((u) => u.username === username && u.password === password);
    if (!user || !user.active) {
      err?.classList.remove('hidden');
      return;
    }
    err?.classList.add('hidden');
    setSession({ userId: user.id, userName: user.name, role: user.role, permissions: user.permissions });
    logActivity('وارد پنل شد', 'احراز هویت');
    location.replace(asset('/'));
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });

  qs('#quick-admin')?.addEventListener('click', () => {
    const u = qs<HTMLInputElement>('#username');
    const p = qs<HTMLInputElement>('#password');
    if (u) u.value = 'admin';
    if (p) p.value = '123456';
    submit();
  });
}
