/** استور داده — لایه ذخیره‌سازی localStorage با ساختار Repository */
import type { SeedData } from '../../seed';

export type Collection =
  | 'products' | 'categories' | 'orders' | 'customers' | 'articles'
  | 'sitePages' | 'banners' | 'comments' | 'coupons' | 'users' | 'activity';

const P = 'fb_';
const KEYS: Record<Collection, string> = {
  products: `${P}products`, categories: `${P}categories`, orders: `${P}orders`,
  customers: `${P}customers`, articles: `${P}articles`, sitePages: `${P}site_pages`,
  banners: `${P}banners`, comments: `${P}comments`, coupons: `${P}coupons`,
  users: `${P}users`, activity: `${P}activity`,
};

export const SEED_VERSION_KEY = `${P}seed_version`;
export const SEED_VERSION = '2026-12-25-1';

/* ---------- خواندن/نوشتن امن ---------- */
export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- CRUD کالکشن‌ها ---------- */
export const all = <T extends { id: string }>(c: Collection): T[] => readJSON<T[]>(KEYS[c], []);
export const get = <T extends { id: string }>(c: Collection, id: string): T | undefined =>
  all<T>(c).find((x) => x.id === id);

export function insert<T extends { id: string }>(c: Collection, item: T): T {
  const arr = all<T>(c);
  arr.unshift(item);
  writeJSON(KEYS[c], arr);
  return item;
}

export function update<T extends { id: string }>(c: Collection, id: string, patch: Partial<T>): T | undefined {
  const arr = all<T>(c);
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) return undefined;
  arr[i] = { ...arr[i], ...patch };
  writeJSON(KEYS[c], arr);
  return arr[i];
}

export function remove(c: Collection, id: string): void {
  writeJSON(KEYS[c], all<{ id: string }>(c).filter((x) => x.id !== id));
}

export function saveAll<T extends { id: string }>(c: Collection, items: T[]): void {
  writeJSON(KEYS[c], items);
}

/** شمارنده شناسه‌های عددی (شماره سفارش و …) */
export function nextCounter(key: string, start = 1): number {
  const cur = readJSON<number>(`${P}counter_${key}`, start);
  writeJSON(`${P}counter_${key}`, cur + 1);
  return cur;
}
export const peekCounter = (key: string, start = 1): number => readJSON<number>(`${P}counter_${key}`, start);

/* ---------- تنظیمات ---------- */
export interface Settings {
  brandName: string;
  logo: string | null;
  phone: string;
  address: string;
  hours: string;
  social: { instagram: string; telegram: string; whatsapp: string; site: string };
  currencyLabel: string;
  deliveryFee: number;
  taxPercent: number;
  notifOrders: boolean;
  notifLowStock: boolean;
  notifComments: boolean;
  lowStockThreshold: number;
  itemsPerPage: number;
  adminNote: string;
}

export const DEFAULT_SETTINGS: Settings = {
  brandName: 'فست‌بایت',
  logo: null,
  phone: '۰۲۱-۹۱۰۰۸۸۷۷',
  address: 'تهران، خیابان ولیعصر، نبش کوچه بهار، پلاک ۱۲۴',
  hours: 'همه‌روزه از ۱۰ صبح تا ۱۲ شب',
  social: { instagram: 'fastbite.official', telegram: 'fastbite_ir', whatsapp: '09120000000', site: 'https://fastbite.ir' },
  currencyLabel: 'تومان',
  deliveryFee: 60000,
  taxPercent: 9,
  notifOrders: true,
  notifLowStock: true,
  notifComments: true,
  lowStockThreshold: 10,
  itemsPerPage: 10,
  adminNote: '',
};

export const getSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...readJSON(`${P}settings`, {}) });
export const setSettings = (s: Partial<Settings>): Settings => {
  const merged = { ...getSettings(), ...s };
  writeJSON(`${P}settings`, merged);
  return merged;
};

/* ---------- لاگ فعالیت مدیران ---------- */
export interface ActivityItem { id: string; at: string; userName: string; action: string; module: string }

export function logActivity(action: string, module: string): void {
  const session = getSession();
  const item: ActivityItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    userName: session?.userName ?? 'سیستم',
    action, module,
  };
  const arr = readJSON<ActivityItem[]>(KEYS.activity, []);
  arr.unshift(item);
  writeJSON(KEYS.activity, arr.slice(0, 120));
}

/* ---------- نشست نمایشی (احراز هویت دمو) ---------- */
export interface Session { userId: string; userName: string; role: string; permissions: string[] }
export const getSession = (): Session | null => readJSON<Session | null>(`${P}session`, null);
export const setSession = (s: Session | null): void => {
  if (s) writeJSON(`${P}session`, s); else localStorage.removeItem(`${P}session`);
};

/** بررسی دسترسی ماژول */
export const can = (module: string): boolean => {
  const s = getSession();
  if (!s) return false;
  return s.permissions.includes(module);
};

/* ---------- مقداردهی اولیه ---------- */
export function ensureSeed(seed: SeedData): boolean {
  const existing = localStorage.getItem(SEED_VERSION_KEY);
  const hasOrders = localStorage.getItem(KEYS.orders);
  if (existing === SEED_VERSION && hasOrders) return false;

  writeJSON(KEYS.categories, seed.categories);
  writeJSON(KEYS.products, seed.products);
  writeJSON(KEYS.orders, seed.orders);
  writeJSON(KEYS.customers, seed.customers);
  writeJSON(KEYS.articles, seed.articles);
  writeJSON(KEYS.sitePages, seed.sitePages);
  writeJSON(KEYS.banners, seed.banners);
  writeJSON(KEYS.comments, seed.comments);
  writeJSON(KEYS.coupons, seed.coupons);
  writeJSON(KEYS.users, seed.users);
  writeJSON(KEYS.activity, seed.activity);
  writeJSON(`${P}settings`, DEFAULT_SETTINGS);
  writeJSON(`${P}counter_order_no`, seed.nextOrderNo);
  writeJSON(SEED_VERSION_KEY, SEED_VERSION);
  return true;
}

/** بازنشانی کامل داده‌های نمونه */
export function resetAllData(seed: SeedData): void {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  localStorage.removeItem(`${P}settings`);
  localStorage.removeItem(`${P}counter_order_no`);
  localStorage.removeItem(SEED_VERSION_KEY);
  ensureSeed(seed);
}
