/** هلپر مسیرها — سازگار با base مسیر GitHub Pages (سمت سرور Astro) */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const u = (p: string): string => BASE + p;
