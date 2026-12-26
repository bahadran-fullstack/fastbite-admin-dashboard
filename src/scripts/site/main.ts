/** راه‌انداز سایت — بر اساس data-site-page */
import { wireCartUI } from './cart';
import { init as initLanding } from './landing';
import { init as initMenu } from './menu';

const page = document.body.dataset.sitePage ?? '';

if (page !== 'menu') {
  // سبد در هدر همه صفحات سایت فعال است
  wireCartUI();
}
if (page === 'landing') initLanding();
else if (page === 'menu') initMenu();
