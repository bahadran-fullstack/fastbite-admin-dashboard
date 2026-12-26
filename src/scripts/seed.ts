/** داده‌های نمونه منسجم پروژه — همه تاریخ‌ها نسبت به زمان اجرا تولید می‌شوند تا داشبورد همیشه به‌روز دیده شود */

export interface Category { id: string; name: string; slug: string; image: string; description: string; order: number; active: boolean }
export interface Product {
  id: string; name: string; categoryId: string; price: number; discountPrice: number | null;
  image: string; gallery: string[]; description: string; stock: number; prepTime: number;
  tags: string[]; featured: boolean; active: boolean; rating: number; createdAt: string;
}
export interface OrderItem { productId: string; name: string; price: number; qty: number }
export interface Order {
  id: string; no: number; customerName: string; phone: string; address: string;
  items: OrderItem[]; subtotal: number; discount: number; couponCode: string | null;
  deliveryFee: number; total: number; status: string; createdAt: string;
  timeline: { status: string; at: string }[];
  notes: { text: string; at: string; author: string }[];
  paymentMethod: string;
}
export interface Customer { id: string; name: string; phone: string; address: string; joinedAt: string; status: 'active' | 'vip' | 'blocked' }
export interface Article { id: string; title: string; excerpt: string; content: string; image: string; category: string; tags: string[]; status: 'draft' | 'published' | 'scheduled'; publishAt: string | null; views: number; createdAt: string }
export interface SitePage { id: string; title: string; slug: string; content: string; faq: { q: string; a: string }[]; updatedAt: string; active: boolean }
export interface Banner { id: string; title: string; subtitle: string; imageDesktop: string; imageMobile: string; link: string; order: number; active: boolean; startAt: string | null; endAt: string | null }
export interface Comment { id: string; customerName: string; productId: string | null; text: string; rating: number; status: 'pending' | 'approved' | 'rejected'; createdAt: string; reply: string | null }
export interface Coupon { id: string; code: string; type: 'percent' | 'fixed'; value: number; minOrder: number; startAt: string; endAt: string; usageLimit: number; usedCount: number; active: boolean }
export interface User { id: string; name: string; username: string; password: string; role: string; permissions: string[]; active: boolean; color: string }
export interface ActivityItem { id: string; at: string; userName: string; action: string; module: string }

export interface SeedData {
  categories: Category[]; products: Product[]; orders: Order[]; customers: Customer[];
  articles: Article[]; sitePages: SitePage[]; banners: Banner[]; comments: Comment[];
  coupons: Coupon[]; users: User[]; activity: ActivityItem[]; nextOrderNo: number;
}

/* ---------- ابزار ---------- */
const rnd = (n: number): number => Math.floor(Math.random() * n);
const pick = <T>(arr: T[]): T => arr[rnd(arr.length)];
const iso = (d: Date): string => d.toISOString();
const daysAgo = (n: number, h = 12, m = 0): Date => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, m, rnd(59), 0); return d; };

/* ---------- دسته‌بندی‌ها ---------- */
const categories: Category[] = [
  { id: 'c1', name: 'برگر', slug: 'burger', image: '/images/categories/cat-burger.webp', description: 'برگرهای گوشتی دست‌ساز با نان بریوش و ترکیبات خاص', order: 1, active: true },
  { id: 'c2', name: 'پیتزا', slug: 'pizza', image: '/images/categories/cat-pizza.webp', description: 'پیتزاهای ایتالیایی با خمیر دست‌ساز و پنیر موزارلا', order: 2, active: true },
  { id: 'c3', name: 'ساندویچ', slug: 'sandwich', image: '/images/categories/cat-sandwich.webp', description: 'ساندویچ‌های سرد و گرم با نان تازه روزانه', order: 3, active: true },
  { id: 'c4', name: 'سوخاری', slug: 'fried', image: '/images/categories/cat-fried.webp', description: 'مرغ سوخاری کریسپی با سس‌های مخصوص', order: 4, active: true },
  { id: 'c5', name: 'پیش‌غذا', slug: 'appetizer', image: '/images/categories/cat-appetizer.webp', description: 'پیش‌غذاها و سیب‌زمینی‌های ویژه', order: 5, active: true },
  { id: 'c6', name: 'نوشیدنی', slug: 'drinks', image: '/images/categories/cat-drinks.webp', description: 'نوشیدنی‌های سرد و میلک‌شیک‌های خانگی', order: 6, active: true },
  { id: 'c7', name: 'دسر', slug: 'dessert', image: '/images/categories/cat-dessert.webp', description: 'دسرهای مخصوص فست‌بایت', order: 7, active: true },
  { id: 'c8', name: 'پیشنهادهای ویژه', slug: 'special', image: '/images/categories/cat-special.webp', description: 'کمبوها و پیشنهادهای اقتصادی', order: 8, active: true },
];

/* ---------- محصولات ---------- */
const P = (id: string, name: string, cat: string, price: number, discount: number | null, img: string, desc: string, stock: number, prep: number, tags: string[], featured: boolean, rating: number, day: number): Product => ({
  id, name, categoryId: cat, price, discountPrice: discount, image: img, gallery: [],
  description: desc, stock, prepTime: prep, tags, featured, active: true, rating, createdAt: iso(daysAgo(day)),
});

const products: Product[] = [
  P('p1', 'برگر ذغالی مخصوص', 'c1', 485000, null, '/images/products/burger-1.webp', 'گوشت ۱۲۰ گرمی ذغالی، پنیر چدار، سس مخصوص فست‌بایت، کاهو و گوجه در نان بریوش تازه', 24, 15, ['ذغالی', 'مخصوص'], true, 4.8, 45),
  P('p2', 'چیزبرگر دوبل', 'c1', 545000, 495000, '/images/products/burger-2.webp', 'دو لایه گوشت ۱۰۰ گرمی با پنیر دوبل، پیاز کاراملی و سس باربیکیو', 18, 14, ['دوبل', 'پنیر'], true, 4.7, 40),
  P('p3', 'برگر مرغ تند', 'c1', 398000, null, '/images/products/burger-3.webp', 'فیله مرغ سوخاری تند، سس هات‌ساس، کلم بنفش و ترشی مخصوص', 15, 12, ['تند'], false, 4.5, 38),
  P('p4', 'پیتزا پپرونی', 'c2', 620000, null, '/images/products/pizza-1.webp', 'خمیر دست‌ساز، سس مارینارا، پنیر موزارلا فراوان و پپرونی تند', 20, 22, ['پرفروش'], true, 4.9, 42),
  P('p5', 'پیتزا چهارفصل', 'c2', 680000, null, '/images/products/pizza-2.webp', 'قارچ، پیتزا، زیتون و فلفل دلمه‌ای با موزارلا در چهار بخش مجزا', 12, 24, ['کلاسیک'], false, 4.6, 35),
  P('p6', 'پیتزا مخصوص فست‌بایت', 'c2', 745000, 665000, '/images/products/pizza-3.webp', 'ترکیب گوشت چرخ‌کرده، پپرونی، قارچ و پنیر پارمزان — امضای سرآشپز', 10, 26, ['امضای سرآشپز'], true, 5.0, 30),
  P('p7', 'ساندویچ فیله مرغ گریل', 'c3', 365000, null, '/images/products/sandwich-1.webp', 'فیله مرغ گریل‌شده، سس سیر و سبزیجات تازه در نان باگت', 22, 10, ['گریل'], false, 4.4, 33),
  P('p8', 'ساندویچ کلوپ سه‌طبقه', 'c3', 425000, null, '/images/products/sandwich-2.webp', 'سه طبقه نان تست با ژامبون بوقلمون، پنیر، تخم‌مرغ و سبزیجات', 17, 12, ['کلاسیک'], false, 4.5, 29),
  P('p9', 'ساندویچ ژامبون و پنیر', 'c3', 298000, null, '/images/products/sandwich-3.webp', 'ژامبون گوشت ممتاز با پنیر گودا ذوب‌شده و کچاپ مخصوص', 25, 8, [], false, 4.2, 28),
  P('p10', 'استریپس مرغ کریسپی (۴ عدد)', 'c4', 315000, null, '/images/products/fried-1.webp', 'چهار تکه فیله مرغ با پوشش سوخاری مخصوص به‌همراه سس سیر', 30, 12, ['پرفروش'], true, 4.7, 44),
  P('p11', 'استریپس مرغ تند (۶ عدد)', 'c4', 445000, null, '/images/products/fried-2.webp', 'شش تکه فیله مرغ سوخاری با آرد تند و سس بلوچیز', 14, 13, ['تند'], false, 4.6, 31),
  P('p12', 'بال مرغ تند ذغالی', 'c4', 385000, 345000, '/images/products/fried-3.webp', 'بال مرغ مارینادشده در سس تند با چاشنی ذغالی', 8, 16, ['تند'], false, 4.5, 26),
  P('p13', 'ناگتس مرغ (۶ عدد)', 'c4', 245000, null, '/images/products/nuggets-1.webp', 'شش عدد ناگتس مرغ خانگی با سس کچاپ و مایونز', 35, 10, [], false, 4.3, 27),
  P('p14', 'هات‌داگ کلاسیک', 'c4', 285000, null, '/images/products/hotdog-1.webp', 'سس ویینر سوخاری با سس خردل و پیازداغ در نان هات‌داگ', 20, 9, [], false, 4.1, 24),
  P('p15', 'سیب‌زمینی ویج مخصوص', 'c5', 195000, null, '/images/products/fries-1.webp', 'سیب‌زمینی سرخ‌شده با سس چدار، گوشت ریزشده و پیاز کاراملی', 40, 12, ['پرفروش'], true, 4.8, 39),
  P('p16', 'سیب‌زمینی خلالی', 'c5', 120000, null, '/images/products/fries-2.webp', 'خلالی طلایی ترد با نمک دریایی و سس دلخواه', 50, 8, [], false, 4.4, 22),
  P('p17', 'موزارلا استیکس', 'c5', 225000, null, '/images/products/appetizer-1.webp', 'شش عدد استیکس پنیر موزارلا سوخاری با سس مارینارا', 18, 11, [], false, 4.6, 25),
  P('p18', 'سالاد کول‌سلا', 'c5', 98000, null, '/images/products/salad-1.webp', 'کلم و هویت تازه با سس ماست مخصوص — همراه سبک غذاها', 30, 5, [], false, 4.0, 20),
  P('p19', 'میلک‌شیک شکلاتی', 'c6', 185000, null, '/images/products/milkshake-1.webp', 'شیر، بستنی وانیلی و شکلات بلژیکی با خامه و مارشمالو', 26, 7, ['محبوب'], true, 4.9, 36),
  P('p20', 'میلک‌شیک وانیلی', 'c6', 175000, null, '/images/products/milkshake-2.webp', 'بستنی وانیلی اصیل با شیر تازه و خامه فرم‌گرفته', 24, 7, [], false, 4.6, 21),
  P('p21', 'نوشابه کلاسیک', 'c6', 65000, null, '/images/products/soda-1.webp', 'نوشابه سرد و گازدار در بطری شخصی', 100, 2, [], false, 4.0, 18),
  P('p22', 'لیموناد طبیعی', 'c6', 95000, null, '/images/products/soda-2.webp', 'لیموی تازه، نعنا و شربت خانگی — خنک و انرژی‌بخش', 45, 5, [], false, 4.5, 19),
  P('p23', 'سوندای وانیلی', 'c7', 145000, null, '/images/products/dessert-1.webp', 'بستنی وانیلی با سس شکلات داغ و کره زمستانی', 28, 5, [], false, 4.5, 17),
  P('p24', 'پای سیب بستنی', 'c7', 210000, null, '/images/products/dessert-2.webp', 'پای سیب گرم همراه با بستنی وانیلی و کارامل', 15, 9, ['فصلی'], false, 4.7, 15),
  P('p25', 'کمبو برگر مخصوص', 'c8', 685000, 615000, '/images/products/combo-1.webp', 'برگر ذغالی مخصوص + سیب‌زمینی ویج + نوشیدنی به انتخاب شما', 25, 18, ['اقتصادی'], true, 4.9, 41),
  P('p26', 'کمبو پیتزا دوقلو', 'c8', 890000, null, '/images/products/combo-2.webp', 'دو عدد پیتزا پپرونی فردی + چهار عدد ناگتس + دو نوشیدنی', 16, 28, ['اقتصادی'], true, 4.8, 34),
];

/* ---------- مشتریان ---------- */
const names = ['علی رضایی', 'مریم احمدی', 'حسین کریمی', 'نگار موسوی', 'امیر شاهین', 'سارا اسدی', 'محمد قاسمی', 'زهرا نوری', 'رضا عباسی', 'فاطمه سلطانی', 'کامران یوسفی', 'الهام محمدی', 'سعید رحیمی', 'نیلوفر جعفری'];
const customers: Customer[] = names.map((n, i) => ({
  id: `cu${i + 1}`,
  name: n,
  phone: ['09121234567', '09192223344', '09353456789', '09125556677', '09012345678', '09127890123', '09365432198', '09106665544', '09112233445', '09379876543', '09193456781', '09211234567', '09391234569', '09142223344'][i],
  address: pick(['تهران، سعادت‌آباد، بلوار دریا، خیابان گلستان، پلاک ۱۲', 'تهران، ونک، خیابان گاندی، ساختمان نیلوفر، طبقه ۳', 'تهران، جردن، خیابان مریم، پلاک ۸، واحد ۲', 'تهران، نیاوران، خیابان مسیحی، کوی بهار، پلاک ۲۴', 'تهران، پونک، خیابان سیمون بولیوار، برج اسپیناس، طبقه ۷', 'کرج، مهرشهر، بلوار ارم، فاز ۲، پلاک ۱۵']),
  joinedAt: iso(daysAgo(60 + rnd(200), 10, rnd(50))),
  status: i < 3 ? 'vip' : (i === 13 ? 'blocked' : 'active'),
}));

/* ---------- سفارش‌ها ---------- */
const statuses = ['completed', 'completed', 'completed', 'completed', 'completed', 'completed', 'completed', 'completed', 'cancelled', 'dispatched', 'ready', 'preparing', 'confirmed', 'new', 'new'];
const PAY = ['پرداخت آنلاین', 'کارت‌به‌کارت', 'پرداخت در محل'];
const couponsMap: Record<string, number> = { 'WELCOME15': 15, 'FASTBITE50': 50000, 'PIZZA20': 20 };

function buildOrders(): Order[] {
  const orders: Order[] = [];
  let no = 1041;
  // امروز ۵ سفارش (شامل در انتظارها) + ۴۵ سفارش ۲۹ روز اخیر
  const plan: { day: number; count: number }[] = [
    { day: 0, count: 6 }, { day: 1, count: 3 }, { day: 2, count: 3 }, { day: 3, count: 2 },
    { day: 4, count: 3 }, { day: 5, count: 2 }, { day: 6, count: 3 }, { day: 7, count: 2 },
    { day: 8, count: 2 }, { day: 9, count: 2 }, { day: 10, count: 2 }, { day: 12, count: 2 },
    { day: 13, count: 1 }, { day: 14, count: 2 }, { day: 16, count: 1 }, { day: 18, count: 2 },
    { day: 20, count: 2 }, { day: 22, count: 1 }, { day: 24, count: 2 }, { day: 27, count: 1 },
    { day: 29, count: 2 },
  ];
  for (const { day, count } of plan) {
    for (let k = 0; k < count; k++) {
      const cu = pick(customers);
      const created = day === 0 ? new Date(Date.now() - rnd(6) * 3600_000 - rnd(55) * 60_000) : daysAgo(day, 11 + rnd(11), rnd(59));
      // روزهای اخیر سفارش‌های فعال‌تر
      const st = day === 0
        ? pick(['new', 'new', 'confirmed', 'preparing', 'ready', 'dispatched', 'completed', 'completed'])
        : pick(statuses);
      const nItems = 1 + rnd(3);
      const chosen = new Set<string>();
      const items: OrderItem[] = [];
      for (let j = 0; j < nItems; j++) {
        const pr = pick(products);
        if (chosen.has(pr.id)) continue;
        chosen.add(pr.id);
        items.push({ productId: pr.id, name: pr.name, price: pr.discountPrice ?? pr.price, qty: 1 + rnd(2) });
      }
      const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
      let couponCode: string | null = null;
      let discount = 0;
      if (Math.random() < 0.22) {
        couponCode = pick(Object.keys(couponsMap));
        const v = couponsMap[couponCode];
        discount = v <= 100 ? Math.round(subtotal * v / 100 / 1000) * 1000 : v;
        if (discount > subtotal) discount = Math.round(subtotal * 0.15);
      }
      const deliveryFee = 60000;
      const total = subtotal - discount + deliveryFee;
      const tl: { status: string; at: string }[] = [{ status: 'new', at: iso(created) }];
      const flow = ['confirmed', 'preparing', 'ready', 'dispatched', 'completed'];
      if (st !== 'new') {
        const upto = st === 'cancelled' ? -1 : flow.indexOf(st);
        if (upto >= 0) flow.slice(0, upto + 1).forEach((f, i) => tl.push({ status: f, at: iso(new Date(created.getTime() + (i + 1) * (8 + rnd(10)) * 60_000)) }));
        else tl.push({ status: 'cancelled', at: iso(new Date(created.getTime() + 12 * 60_000)) });
      }
      orders.push({
        id: `o${no}`,
        no,
        customerName: cu.name,
        phone: cu.phone,
        address: cu.address,
        items,
        subtotal,
        discount,
        couponCode,
        deliveryFee,
        total,
        status: st,
        createdAt: iso(created),
        timeline: tl,
        notes: st === 'cancelled' ? [{ text: pick(['مشتری از سفارش انصراف داد', 'آدرس خارج از محدوده ارسال بود']), at: iso(new Date(created.getTime() + 12 * 60_000)), author: 'مدیر فروش' }] : [],
        paymentMethod: pick(PAY),
      });
      no++;
    }
  }
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
const orders = buildOrders();
const nextOrderNo = orders.reduce((m, o) => Math.max(m, o.no), 1040) + 1;

/* ---------- مقالات ---------- */
const articles: Article[] = [
  {
    id: 'a1', title: 'راز برگر ذغالی فست‌بایت؛ از انتخاب گوشت تا نان بریوش', excerpt: 'پشت صحنه آشپزخانه ما را ببینید: چطور گوشت تازه روزانه را چرخ می‌کنیم و چرا نان بریوش تفاوت اصلی را می‌سازد.',
    content: 'در فست‌بایت باور داریم برگر خوب از سه چیز ساخته می‌شود: گوشت تازه، شعله درست و نان مناسب.\n\nگوشت ما هر روز صبح از فروشگاه‌های منتخب تأمین و در همان روز چرخ می‌شود؛ هیچ گوشت فریزری در آشپزخانه ما جایی ندارد. گوشت با نسبت چربی ۲۰ درصد چرخ می‌شود تا در پخت روی ذغال، آبدار بماند.\n\nنان‌های بریوش ما هم روزانه در نانوایی اختصاصی پخته می‌شوند. کره فراوان در خمیر، بافت لطیفی می‌سازد که سس‌ها را جذب می‌کند و برگر را از یک غذای معمولی به یک تجربه تبدیل می‌کند.\n\nدر نهایت، برگر روی ذغال بلوط با شعله غیرمستقیم پخته می‌شود تا دود طبیعی در بافت گوشت بنشیند. همین است که عطر ذغالی فست‌بایت را متمایز می‌کند.',
    image: '/images/articles/kitchen.webp', category: 'آشپزخانه فست‌بایت', tags: ['برگر', 'ذغالی', 'پشت‌صحنه'], status: 'published', publishAt: iso(daysAgo(5, 9)), views: 1240, createdAt: iso(daysAgo(6, 14)),
  },
  {
    id: 'a2', title: 'ارسال ۳۰ دقیقه‌ای؛ چگونه سفارش شما داغ می‌رسد؟', excerpt: 'ناوگان پیک اختصاصی و جعبه‌های حرارتی نسل جدید، سفارش را داغ و سریع به دستتان می‌رسانند.',
    content: 'سرعت ارسال، نیمی از لذت یک غذای فست‌فود است. برای همین، تیم لجستیک ما هر هفته مسیرهای پیک‌ها را بر اساس داده‌های سفارش‌ها بهینه می‌کند.\n\nهر پیک با جعبه حرارتی مجهز کار می‌کند که دما را تا ۶۵ درجه نگه می‌دارد. سفارش‌ها بلافاصله بعد از بسته‌بندی به نزدیک‌ترین پیک منتسب می‌شوند و از لحظه خروج تا تحویل، مشتری می‌تواند وضعیت را رهگیری کند.\n\nنتیجه؟ میانگین زمان ارسال ما در شش ماه اخیر به کمتر از ۳۰ دقیقه در محدوده مرکز شهر رسیده است.',
    image: '/images/articles/delivery.webp', category: 'خدمات', tags: ['ارسال', 'پیک'], status: 'published', publishAt: iso(daysAgo(12, 10)), views: 860, createdAt: iso(daysAgo(13, 9)),
  },
  {
    id: 'a3', title: 'منوی جدید فصلی؛ چه چیزهایی اضافه شد؟', excerpt: 'از پای سیب بستنی تا لیموناد نعنای خانگی — نگاهی به اضافه‌شدن‌های تازه منوی فست‌بایت.',
    content: 'هر فصل، سرآشپز ما منویی از پیشنهادهای تازه می‌سازد. امسال با فرا رسیدن زمستان، تمرکز روی دسرهای گرم و نوشیدنی‌های انرژی‌بخش بود.\n\n«پای سیب بستنی» با خمیر تازه روزانه و سیب کاراملی، گرمای خانه را به میز شما می‌آورد. «لیموناد نعنا» هم با ترکیب لیموی تازه و نعنای خانگی، انتخاب سبک و خنکی برای کنار غذاهای تند است.\n\nهمه آیتم‌های فصلی تا پایان فصل با تخفیف ۱۰ درصد عرضه می‌شوند.',
    image: '/images/articles/season.webp', category: 'منو', tags: ['منو', 'فصلی', 'دسر'], status: 'published', publishAt: iso(daysAgo(20, 11)), views: 640, createdAt: iso(daysAgo(21, 16)),
  },
  {
    id: 'a4', title: 'استاندارد بهداشت در آشپزخانه فست‌بایت؛ گزارش مستقل بازرسی', excerpt: 'نتایج بازرسی ادواری سرانه بهداشت و پروتکل‌های HACCP در آشپزخانه ما.',
    content: 'سلامت مشتریان برای ما خط قرمز است. آشپزخانه فست‌بایت هر فصل توسط بازرس مستقل سرانه بهداشت ارزیابی می‌شود.\n\nدر آخرین بازرسی، امتیاز کلی آشپزخانه ۹۶ از ۱۰۰ بود: زنجیره سرد کامل، جداسازی بخش خام و پخته، و شست‌وشوی دوسطحی ظروف از نقاط قوت گزارش شد.\n\nتمام کارکنان آشپزخانه نیز هر شش ماه دوره بهداشت عمومی و HACCP را با آزمون پایانی می‌گذرانند.',
    image: '/images/articles/quality.webp', category: 'اخبار', tags: ['بهداشت', 'استاندارد'], status: 'draft', publishAt: null, views: 0, createdAt: iso(daysAgo(3, 13)),
  },
  {
    id: 'a5', title: 'افتتاحیه شعبه دوم فست‌بایت در سعادت‌آباد', excerpt: 'شعبه جدید با فضایی بزرگ‌تر، زون بازی کودکان و منوی کامل، از هفته آینده پذیرای شماست.',
    content: 'بعد از موفقیت شعبه اصلی، فست‌بایت شعبه دوم خود را در سعادت‌آباد افتتاح می‌کند.\n\nفضای این شعبه دو برابر شعبه اصلی است و برای خانواده‌ها طراحی شده: زون بازی کودکان با نظارت مربی، پارکینگ اختصاصی و بخش سفارش حضوری جداگانه.\n\nبه مناسبت افتتاحیه، تا پایان ماه کد تخفیف WELCOME15 برای سفارش‌های شعبه جدید فعال است.',
    image: '/images/articles/interior.webp', category: 'اخبار', tags: ['شعبه', 'افتتاحیه'], status: 'scheduled', publishAt: iso(new Date(Date.now() + 2 * 86400_000)), views: 0, createdAt: iso(daysAgo(1, 15)),
  },
];

/* ---------- صفحات سایت ---------- */
const sitePages: SitePage[] = [
  { id: 'sp1', title: 'صفحه اصلی', slug: 'home', content: 'بنر معرفی برند با عبارت «غذای سریع، سلیقه شیک» + دکمه مشاهده منو و سفارش آنلاین.\n\nبخش دسته‌بندی‌ها: نمایش ۸ دسته منو با تصویر.\n\nبخش پرفروش‌ترین‌ها: ۴ محصول برتر هفته بر اساس فروش.\n\nبخش کمبوهای ویژه و بنر تخفیف آخر هفته.', faq: [], updatedAt: iso(daysAgo(9, 10)), active: true },
  { id: 'sp2', title: 'درباره ما', slug: 'about', content: 'فست‌بایت از سال ۱۳۹۸ با یک شعبه کوچک در قلب تهران شروع شد؛ امروز با دو شعبه و بیش از ۴۰ نفر همکار، روزانه بیش از ۶۰۰ سفارش را آماده و ارسال می‌کنیم.\n\nفلسفه ما ساده است: غذای سریع نباید بی‌کیفیت باشد. گوشت تازه روزانه، نان بریوش اختصاصی و سس‌های خانگی، سه ستون منوی ما هستند.\n\nمأموریت ما: در دسترس‌ترین غذای خوش‌طبع شهر، با سریع‌ترین ارسال.', faq: [], updatedAt: iso(daysAgo(15, 12)), active: true },
  { id: 'sp3', title: 'تماس با ما', slug: 'contact', content: 'تلفن پشتیبانی سفارش‌ها: ۰۲۱-۹۱۰۰۸۸۷۷ (همه‌روزه ۱۰ صبح تا ۱۲ شب)\n\nایمیل: hello@fastbite.ir\n\nآدرس شعبه مرکزی: تهران، خیابان ولیعصر، نبش کوچه بهار، پلاک ۱۲۴\n\nآدرس شعبه سعادت‌آباد: تهران، سعادت‌آباد، بلوار دریا، پلاک ۴۵\n\nشکایات و پیشنهادها از طریق فرم همین صفحه یا دایرکت اینستاگرام بررسی می‌شود؛ پاسخ‌گویی حداکثر تا ۲۴ ساعت.', faq: [], updatedAt: iso(daysAgo(7, 9)), active: true },
  { id: 'sp4', title: 'منوی غذا', slug: 'menu', content: 'معرفی کامل منو با فیلتر دسته‌بندی (برگر، پیتزا، ساندویچ، سوخاری، پیش‌غذا، نوشیدنی، دسر و پیشنهادهای ویژه).\n\nهر محصول با تصویر، توضیحات، زمان آماده‌سازی و اطلاعات آلرژن نمایش داده می‌شود.\n\nامکان افزودن مستقیم به سبد و انتخاب افزودنی‌ها.', faq: [], updatedAt: iso(daysAgo(4, 11)), active: true },
  { id: 'sp5', title: 'قوانین و مقررات', slug: 'rules', content: '۱) سفارش‌های آنلاین پس از تأیید تلفنی نهایی می‌شوند.\n\n۲) در صورت لغو سفارش پیش از شروع آماده‌سازی، مبلغ حداکثر تا ۷۲ ساعت بعد بازگردانده می‌شود.\n\n۳) بازه ارسال در روزهای شلوغ (پنجشنبه و جمعه) ممکن است تا ۱۵ دقیقه افزایش یابد.\n\n۴) کوپن‌های تخفیف قابل ترکیب با هم نیستند.\n\n۵) سلامت غذای تحویل‌شده را جدی می‌گیریم؛ در صورت مشاهده هر ایراد، حداکثر تا ۶ ساعت پس از تحویل گزارش کنید.', faq: [], updatedAt: iso(daysAgo(30, 10)), active: true },
  { id: 'sp6', title: 'سؤالات متداول', slug: 'faq', content: '', faq: [
    { q: 'زمان ارسال سفارش چقدر است؟', a: 'میانگین ارسال در محدوده مرکز شهر ۳۰ دقیقه و در سایر مناطق تا ۴۵ دقیقه است.' },
    { q: 'کد تخفیف را کجا وارد کنم؟', a: 'در صفحه پرداخت، کد را در فیلد «کد تخفیف» وارد و روی «اعمال» بزنید.' },
    { q: 'امکان پرداخت در محل دارید؟', a: 'بله، پرداخت در محل برای همه سفارش‌های تهران فعال است.' },
    { q: 'سفارش من تأخیر داشت، چه کنم؟', a: 'با شماره پشتیبانی تماس بگیرید؛ برای تأخیر بیش از ۱۵ دقیقه کد تخفیف سفارش بعدی صادر می‌شود.' },
    { q: 'منوی ویگان دارید؟', a: 'بله، سالاد کول‌سلا و برخی پیش‌غذاها بدون گوشت هستند؛ برای موارد دیگر با پشتیبانی هماهنگ کنید.' },
  ], updatedAt: iso(daysAgo(11, 14)), active: true },
];

/* ---------- بنرها ---------- */
const banners: Banner[] = [
  { id: 'b1', title: 'برگر ذغالی مخصوص رسید!', subtitle: 'تا ۲۵٪ تخفیف ویژه آخر هفته', imageDesktop: '/images/banners/hero-1.webp', imageMobile: '/images/banners/hero-1.webp', link: '/products', order: 1, active: true, startAt: iso(daysAgo(10, 0)), endAt: null },
  { id: 'b2', title: 'دو پیتزا بخر، یکی مهمان ما', subtitle: 'کمبو پیتزای دوقلو با تخفیف ویژه', imageDesktop: '/images/banners/hero-2.webp', imageMobile: '/images/banners/hero-2.webp', link: '/products', order: 2, active: true, startAt: iso(daysAgo(6, 0)), endAt: iso(new Date(Date.now() + 20 * 86400_000)) },
  { id: 'b3', title: 'کمبوهای اقتصادی فست‌بایت', subtitle: 'از ۶۱۵ هزار تومان — کامل و سیرکننده', imageDesktop: '/images/banners/hero-3.webp', imageMobile: '/images/banners/hero-3.webp', link: '/products', order: 3, active: true, startAt: null, endAt: null },
];

/* ---------- نظرات ---------- */
const comments: Comment[] = [
  { id: 'cm1', customerName: 'مریم احمدی', productId: 'p1', text: 'برگر ذغالی واقعاً فوق‌العاده بود، گوشت آبدار و نان تازه. حتماً دوباره سفارش می‌دم!', rating: 5, status: 'approved', createdAt: iso(daysAgo(2, 14)), reply: 'ممنون از لطف شما مریم جان! منتظر سفارش بعدی‌تان هستیم 🙌' },
  { id: 'cm2', customerName: 'امیر شاهین', productId: 'p4', text: 'پیتزا پپرونی خیلی خوش‌طعم بود ولی داغ‌تر می‌رسید بهتر می‌شد.', rating: 4, status: 'approved', createdAt: iso(daysAgo(4, 19)), reply: null },
  { id: 'cm3', customerName: 'نگار موسوی', productId: 'p15', text: 'سیب‌زمینی ویج مخصوص عالیه، مخصوصاً سس چدارش. پیشنهاد می‌کنم حتماً امتحان کنید.', rating: 5, status: 'pending', createdAt: iso(daysAgo(1, 10)), reply: null },
  { id: 'cm4', customerName: 'حسین کریمی', productId: 'p10', text: 'استریپس‌ها کوچک‌تر از انتظار بود ولی طعمش خوب بود.', rating: 3, status: 'pending', createdAt: iso(daysAgo(0, 9)), reply: null },
  { id: 'cm5', customerName: 'کامران یوسفی', productId: null, text: 'ارسال سریع و بسته‌بندی تمیز. پیک هم خیلی مؤدب بود.', rating: 5, status: 'pending', createdAt: iso(daysAgo(1, 17)), reply: null },
  { id: 'cm6', customerName: 'کاربر ناشناس', productId: 'p6', text: 'تبلیغ (اسپم) — لینک فروش محصولات جانبی', rating: 1, status: 'rejected', createdAt: iso(daysAgo(6, 12)), reply: null },
  { id: 'cm7', customerName: 'سارا اسدی', productId: 'p19', text: 'میلک‌شیک شکلاتی بهترین انتخاب بعد از کار است! غلیظ و خوش‌طعم.', rating: 5, status: 'approved', createdAt: iso(daysAgo(8, 20)), reply: null },
];

/* ---------- کوپن‌ها ---------- */
const coupons: Coupon[] = [
  { id: 'cp1', code: 'WELCOME15', type: 'percent', value: 15, minOrder: 300000, startAt: iso(daysAgo(60, 0)), endAt: iso(new Date(Date.now() + 40 * 86400_000)), usageLimit: 500, usedCount: 128, active: true },
  { id: 'cp2', code: 'FASTBITE50', type: 'fixed', value: 50000, minOrder: 400000, startAt: iso(daysAgo(15, 0)), endAt: iso(new Date(Date.now() + 7 * 86400_000)), usageLimit: 200, usedCount: 86, active: true },
  { id: 'cp3', code: 'PIZZA20', type: 'percent', value: 20, minOrder: 600000, startAt: iso(daysAgo(30, 0)), endAt: iso(daysAgo(2, 0)), usageLimit: 150, usedCount: 150, active: false },
  { id: 'cp4', code: 'FREEDEL', type: 'fixed', value: 60000, minOrder: 350000, startAt: iso(daysAgo(3, 0)), endAt: iso(new Date(Date.now() + 25 * 86400_000)), usageLimit: 300, usedCount: 41, active: true },
];

/* ---------- کاربران پنل ---------- */
const users: User[] = [
  { id: 'u1', name: 'مدیر کل', username: 'admin', password: '123456', role: 'مدیر کل', permissions: ['dashboard', 'orders', 'products', 'categories', 'content', 'media', 'customers', 'discounts', 'users', 'reports', 'settings'], active: true, color: '#b4151b' },
  { id: 'u2', name: 'سارا محمدی', username: 'sara', password: '123456', role: 'مدیر محتوا', permissions: ['dashboard', 'products', 'content', 'media'], active: true, color: '#c97200' },
  { id: 'u3', name: 'رضا کریمی', username: 'reza', password: '123456', role: 'مدیر فروش', permissions: ['dashboard', 'orders', 'customers', 'discounts', 'reports'], active: true, color: '#2563eb' },
  { id: 'u4', name: 'مینا پارسا', username: 'mina', password: '123456', role: 'پشتیبانی', permissions: ['dashboard', 'orders', 'customers'], active: false, color: '#7c3aed' },
];

/* ---------- فعالیت‌های اولیه ---------- */
const activity: ActivityItem[] = [
  { id: 'ac1', at: iso(new Date(Date.now() - 55 * 60_000)), userName: 'سارا محمدی', action: 'مقاله «منوی جدید فصلی» را ویرایش کرد', module: 'مقالات' },
  { id: 'ac2', at: iso(new Date(Date.now() - 3 * 3600_000)), userName: 'رضا کریمی', action: 'وضعیت سفارش ۱۰۶۳ را به «ارسال‌شده» تغییر داد', module: 'سفارش‌ها' },
  { id: 'ac3', at: iso(new Date(Date.now() - 6 * 3600_000)), userName: 'سارا محمدی', action: 'بنر «برگر ذغالی مخصوص» را فعال کرد', module: 'بنرها' },
  { id: 'ac4', at: iso(new Date(Date.now() - 26 * 3600_000)), userName: 'مدیر کل', action: 'کد تخفیف FASTBITE50 را ایجاد کرد', module: 'تخفیف‌ها' },
  { id: 'ac5', at: iso(new Date(Date.now() - 30 * 3600_000)), userName: 'سارا محمدی', action: '۳ تصویر جدید به کتابخانه رسانه اضافه کرد', module: 'رسانه' },
  { id: 'ac6', at: iso(new Date(Date.now() - 49 * 3600_000)), userName: 'رضا کریمی', action: 'نظر جدید مشتری را تأیید کرد', module: 'نظرات' },
];

export const seed: SeedData = { categories, products, orders, customers, articles, sitePages, banners, comments, coupons, users, activity, nextOrderNo };
