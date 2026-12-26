/** نگاشت مرجع‌های تصویر کتابخانه رسانه (idb:<id>) به URL قابل نمایش */
import { mediaGet } from './idb';
import { asset, qsa } from './utils';

const cache = new Map<string, string>();

/** آدرس نهایی برای نمایش — مسیر استاتیک یا blob URL کتابخانه */
export async function resolveImg(src: string | null | undefined): Promise<string> {
  if (!src) return '';
  if (src.startsWith('idb:')) {
    const hit = cache.get(src);
    if (hit) return hit;
    try {
      const item = await mediaGet(src.slice(4));
      if (!item) return asset('/favicon.svg');
      const url = URL.createObjectURL(item.blob);
      cache.set(src, url);
      return url;
    } catch {
      return asset('/favicon.svg');
    }
  }
  return asset(src);
}

/** تصحیح src تصویرهایی که مرجع کتابخانه یا مسیر استاتیک دارند — بعد از هر رندر صدا زده شود */
export async function hydrateImages(scope: ParentNode = document): Promise<void> {
  const imgs = qsa<HTMLImageElement>('img[src^="idb:"], img[src^="/images/"]', scope as Element);
  if (!imgs.length) return;
  await Promise.all(imgs.map(async (img) => {
    const ref = img.getAttribute('src')!;
    if (ref.startsWith('idb:')) {
      img.src = await resolveImg(ref);
    } else {
      img.src = asset(ref);
    }
    img.dataset.idbDone = '1';
  }));
}
