/**
 * صحنه سه‌بعدی اسکرول‌محور فست‌بایت — الگوگرفته از تجربه‌های Awwwards
 * (exploded-view و storytelling اسکرول‌محور):
 *  فاز ۱ Hero: برگر شناور و چرخان
 *  فاز ۲ انفجار: لایه‌های برگر باز می‌شوند
 *  فاز ۳ سوییچ: برگر می‌رود، پیتزا با پرتاب می‌آید
 *  فاز ۴ وارونه: پیتزا با اسکرول می‌چرخد و وارونه می‌شود
 *  فاز ۵ سس: سس مخصوص ریخته می‌شود (استریم + قطره + پخش شدن روی پیتزا)
 *  فاز ۶ فینال: دوربین عقب می‌کشد و CTA
 */
import * as THREE from 'three';

type Key = { p: number; pos: [number, number, number] };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;
const easeOutBack = (t: number) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const easeOutBounce = (t: number) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
/** RNG با seed ثابت برای چیدمان پایدار پپرونی‌ها */
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAM_KEYS: Key[] = [
  { p: 0.0, pos: [2.6, 1.15, 6.0] },
  { p: 0.15, pos: [1.2, 0.7, 6.6] },
  { p: 0.3, pos: [0, 0.9, 6.9] },
  { p: 0.46, pos: [0, 2.0, 7.0] },
  { p: 0.68, pos: [0, 3.4, 5.2] },
  { p: 0.9, pos: [0, 4.4, 4.4] },
  { p: 1.0, pos: [1.4, 2.0, 7.2] },
];

export function initScene3D(root: HTMLElement, track: HTMLElement): void {
  try {
    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSmall = () => root.clientWidth < 560;

    const canvas = document.createElement('canvas');
    canvas.className = 'w-full h-full block';
    canvas.setAttribute('aria-label', 'تجربه سه‌بعدی فست‌بایت — با اسکرول، برگر باز و پیتزا وارونه می‌شود');
    root.append(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall() ? 1.75 : 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    const world = new THREE.Group();
    scene.add(world);

    /* نورها */
    scene.add(new THREE.AmbientLight(0xfff2e0, 0.8));
    const key = new THREE.DirectionalLight(0xffe9c4, 1.7);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9a80, 0.9);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    const pourLight = new THREE.SpotLight(0xffd7a0, 0, 20, 0.5, 0.6);
    pourLight.position.set(0, 6, 2);
    scene.add(pourLight);

    /* ---------- برگر ---------- */
    const matBun = new THREE.MeshStandardMaterial({ color: 0xe9a24b, roughness: 0.55 });
    const matBunBottom = new THREE.MeshStandardMaterial({ color: 0xe39a3f, roughness: 0.6 });
    const matPatty = new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.85 });
    const matCheese = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.35 });
    const matLettuce = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.6 });
    const matTomato = new THREE.MeshStandardMaterial({ color: 0xd9382b, roughness: 0.4 });
    const matSeed = new THREE.MeshStandardMaterial({ color: 0xf7e8c9, roughness: 0.5 });

    const burger = new THREE.Group();
    const layers: { obj: THREE.Object3D; baseY: number }[] = [];
    const addLayer = (mesh: THREE.Object3D, y: number) => {
      mesh.position.y = y;
      burger.add(mesh);
      layers.push({ obj: mesh, baseY: y });
    };

    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.12, 0.5, 48), matBunBottom);
    addLayer(bottom, -0.95);
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.34, 48), matPatty);
    addLayer(patty, -0.5);
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.09, 1.95), matCheese);
    cheese.rotation.y = Math.PI / 4;
    addLayer(cheese, -0.24);
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.16, 20, 60), matLettuce);
    lettuce.rotation.x = Math.PI / 2;
    lettuce.scale.z = 1.15;
    addLayer(lettuce, -0.08);
    const tomato = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.16, 48), matTomato);
    addLayer(tomato, 0.16);
    const topGroup = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), matBun);
    top.scale.y = 0.62;
    topGroup.add(top);
    const seedGeo = new THREE.SphereGeometry(0.045, 8, 8);
    for (let i = 0; i < 46; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = 0.15 + Math.random() * 0.95;
      const seed = new THREE.Mesh(seedGeo, matSeed);
      seed.position.set(1.3 * Math.sin(phi) * Math.cos(theta), 1.3 * Math.cos(phi) * 0.62, 1.3 * Math.sin(phi) * Math.sin(theta));
      seed.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      seed.scale.set(1.6, 0.9, 1);
      topGroup.add(seed);
    }
    addLayer(topGroup, 0.24);
    burger.rotation.z = 0.05;
    world.add(burger);

    /* ---------- پیتزا ---------- */
    const pizza = new THREE.Group();
    const matDough = new THREE.MeshStandardMaterial({ color: 0xe8b96a, roughness: 0.7 });
    const matCrust = new THREE.MeshStandardMaterial({ color: 0xd9a054, roughness: 0.65 });
    const matSauce = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.45 });
    const matChz = new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: 0.4 });
    const matPep = new THREE.MeshStandardMaterial({ color: 0xa93226, roughness: 0.5 });
    const matBasil = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.55 });

    const dough = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.72, 0.2, 56), matDough);
    pizza.add(dough);
    const crust = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.13, 18, 64), matCrust);
    crust.rotation.x = Math.PI / 2;
    crust.position.y = 0.02;
    pizza.add(crust);
    const pzSauce = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), matSauce);
    pzSauce.rotation.x = -Math.PI / 2;
    pzSauce.position.y = 0.105;
    pizza.add(pzSauce);
    const pzCheese = new THREE.Mesh(new THREE.CircleGeometry(1.42, 48), matChz);
    pzCheese.rotation.x = -Math.PI / 2;
    pzCheese.position.y = 0.115;
    pizza.add(pzCheese);
    const rng = mulberry32(1400);
    const pepGeo = new THREE.CylinderGeometry(1, 1, 0.035, 24);
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.2 + rng() * 0.95;
      const pep = new THREE.Mesh(pepGeo, matPep);
      const pr = 0.16 + rng() * 0.05;
      pep.scale.set(pr, 1, pr);
      pep.position.set(Math.cos(a) * r, 0.15, Math.sin(a) * r);
      pizza.add(pep);
    }
    const basilGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.25 + rng() * 1.0;
      const b = new THREE.Mesh(basilGeo, matBasil);
      b.scale.set(0.1, 0.018, 0.16);
      b.rotation.y = rng() * Math.PI;
      b.position.set(Math.cos(a) * r, 0.155, Math.sin(a) * r);
      pizza.add(b);
    }
    pizza.visible = false;
    world.add(pizza);

    /* ---------- سس: پخش‌شدنی روی پیتزا + استریم + قطره‌ها ---------- */
    const matPour = new THREE.MeshStandardMaterial({ color: 0xb3271e, roughness: 0.22 });
    const splatGeo = new THREE.SphereGeometry(1, 40, 18);
    const posAttr = splatGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const n = 1 + (rng() - 0.5) * 0.24;
      posAttr.setXYZ(i, posAttr.getX(i) * n, posAttr.getY(i), posAttr.getZ(i) * n);
    }
    splatGeo.computeVertexNormals();
    const splat = new THREE.Mesh(splatGeo, matPour);
    splat.position.y = -0.16;
    splat.visible = false;
    pizza.add(splat);
    const drips: THREE.Mesh[] = [];
    const dripGeo = new THREE.SphereGeometry(0.09, 12, 12);
    for (let i = 0; i < 3; i++) {
      const a = rng() * Math.PI * 2;
      const d = new THREE.Mesh(dripGeo, matPour);
      d.position.set(Math.cos(a) * 1.45, -0.2, Math.sin(a) * 1.45);
      d.scale.set(1, 1.6, 1);
      d.visible = false;
      pizza.add(d);
      drips.push(d);
    }
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 5.1, 16, 1, true), matPour);
    stream.position.set(0, 2.6, 0);
    stream.visible = false;
    world.add(stream);
    const drops: THREE.Mesh[] = [];
    const dropGeo = new THREE.SphereGeometry(0.07, 10, 10);
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(dropGeo, matPour);
      d.position.set((rng() - 0.5) * 0.9, 0, (rng() - 0.5) * 0.9);
      d.visible = false;
      world.add(d);
      drops.push({ mesh: d, off: rng() * 5, speed: 2.2 + rng() * 1.3 } as unknown as THREE.Mesh);
    }

    /* ---------- تزئین: ذرات طلایی و حلقه‌ها ---------- */
    const partMat = new THREE.MeshBasicMaterial({ color: 0xf2b705, transparent: true, opacity: 0.55 });
    const partGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const parts: { m: THREE.Mesh; off: number; sp: number; amp: number }[] = [];
    const PN = isSmall() ? 28 : 60;
    for (let i = 0; i < PN; i++) {
      const m = new THREE.Mesh(partGeo, partMat);
      m.position.set((rng() - 0.5) * 8, rng() * 5 - 1.5, (rng() - 0.5) * 5 - 1);
      const s = 0.5 + rng();
      m.scale.setScalar(s);
      world.add(m);
      parts.push({ m, off: rng() * Math.PI * 2, sp: 0.4 + rng() * 0.8, amp: 0.3 + rng() * 0.5 });
    }
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.015, 8, 90), new THREE.MeshBasicMaterial({ color: 0xf2b705, transparent: true, opacity: 0.45 }));
    ring1.rotation.x = Math.PI / 2.3;
    world.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.01, 8, 90), new THREE.MeshBasicMaterial({ color: 0xc92823, transparent: true, opacity: 0.3 }));
    ring2.rotation.x = Math.PI / 1.9;
    world.add(ring2);

    /* متن‌های فازی و دات‌های ناوبری */
    const copies = Array.from(document.querySelectorAll<HTMLElement>('.stage-copy'));
    const dots = Array.from(document.querySelectorAll<HTMLElement>('#stage-dots span'));
    const setPhase = (i: number) => {
      copies.forEach((c, ci) => c.classList.toggle('active', ci === i));
      dots.forEach((d, di) => d.classList.toggle('active', di === i));
    };

    /* پارالاکس موس */
    let px = 0, py = 0;
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth - 0.5) * 0.7;
      py = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    if (!REDUCED) window.addEventListener('pointermove', onMove);

    /* اندازه */
    const fit = () => clamp01(root.clientWidth / 900) * 0.42 + 0.58;
    const resize = () => {
      const w = root.clientWidth, h = root.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const small = isSmall();
      /* در موبایل: صحنه کوچکتر و پایین‌تر تا زیر متن Hero قرار گیرد */
      world.scale.setScalar(small ? 0.68 : fit());
      world.position.y = small ? -1.8 : 0;
    };
    resize();
    new ResizeObserver(resize).observe(root);

    /* فقط وقتی در دید است رندر کن */
    let visible = true;
    new IntersectionObserver((en) => { visible = en[0]?.isIntersecting ?? true; }, { threshold: 0.02 }).observe(root);

    const clock = new THREE.Clock();
    let smooth = 0;
    const camPos = new THREE.Vector3();
    const look = new THREE.Vector3(0, 0.15, 0);
    const v1 = new THREE.Vector3();

    const camAt = (p: number) => {
      let a = CAM_KEYS[0], b = CAM_KEYS[CAM_KEYS.length - 1];
      for (let i = 0; i < CAM_KEYS.length - 1; i++) {
        if (p >= CAM_KEYS[i].p && p <= CAM_KEYS[i + 1].p) { a = CAM_KEYS[i]; b = CAM_KEYS[i + 1]; break; }
      }
      const t = b.p === a.p ? 0 : (p - a.p) / (b.p - a.p);
      camPos.set(
        THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
        THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
        THREE.MathUtils.lerp(a.pos[2], b.pos[2], t),
      );
    };

    renderer.setAnimationLoop(() => {
      if (!visible) return;
      const t = clock.getElapsedTime();

      /* پیشرفت اسکرول */
      const rect = track.getBoundingClientRect();
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      const target = clamp01(-rect.top / total);
      smooth += (target - smooth) * 0.09;
      const p = smooth;
      setPhase(Math.min(5, Math.floor(p * 6)));

      /* فازها */
      const explodeF = easeInOut(seg(p, 0.14, 0.3));
      const leaveF = easeIn(seg(p, 0.3, 0.42));
      const dropF = easeOutBounce(seg(p, 0.4, 0.53));
      const flipF = easeInOut(seg(p, 0.5, 0.68));
      const pourF = seg(p, 0.68, 0.9);
      const finalF = easeInOut(seg(p, 0.9, 1));

      /* برگر: چرخش خودکار، انفجار لایه‌ها، خروج */
      const mid = (layers.length - 1) / 2;
      layers.forEach((l, i) => {
        l.obj.position.y = l.baseY + (i - mid) * 0.62 * explodeF;
        l.obj.rotation.z = explodeF * 0.14 * Math.sin(i * 2.1);
      });
      burger.rotation.y = REDUCED ? 0.5 : 0.5 + t * 0.22 + leaveF * 4;
      burger.position.x = -4.6 * leaveF;
      burger.position.y = 1.6 * leaveF;
      const bs = Math.max(0.001, (1 - 0.4 * leaveF));
      burger.scale.setScalar(bs);
      burger.visible = leaveF < 0.999;

      /* پیتزا: ورود، چرخش، وارونه شدن */
      pizza.visible = dropF > 0.001;
      if (pizza.visible) {
        pizza.position.y = THREE.MathUtils.lerp(6, 0, dropF) + Math.sin(t * 1.3) * 0.06 * (1 - flipF);
        const s = THREE.MathUtils.lerp(0.65, 1, dropF);
        pizza.scale.setScalar(s);
        pizza.rotation.y = REDUCED ? 0.4 : 0.4 + t * 0.12 + flipF * 2.4;
        pizza.rotation.x = -Math.PI * flipF - 0.45 * (1 - dropF);
        pizza.rotation.z = Math.sin(t * 0.8) * 0.04;
      }

      /* سس */
      const streamOn = pourF > 0.02 && pourF < 0.95;
      const sVis = Math.min(1, pourF * 9, (1 - pourF) * 9);
      stream.visible = streamOn && !REDUCED;
      (stream.material as THREE.MeshStandardMaterial).opacity = 1;
      stream.scale.set(0.8 + Math.sin(t * 5) * 0.12, 1, 0.8 + Math.cos(t * 4) * 0.12);
      stream.rotation.z = Math.sin(t * 2.5) * 0.03;
      pourLight.intensity = streamOn ? 2.2 * sVis : 0;
      const splatR = 0.12 + 1.18 * easeOut(Math.min(1, pourF * 1.45));
      splat.visible = pourF > 0.03;
      splat.scale.set(splatR, splatR * 0.1, splatR * 0.92);
      splat.rotation.y = 0.3;
      drips.forEach((d, i) => {
        d.visible = pourF > 0.45;
        const g = easeOut(seg(pourF, 0.45, 0.95));
        d.scale.set(1, 1 + g * 2.6, 1);
        d.position.y = -0.2 - g * 0.35 * (0.6 + i * 0.3);
      });
      if (!REDUCED) {
        drops.forEach((d) => {
          const dm = d as unknown as { mesh: THREE.Mesh; off: number; speed: number };
          dm.mesh.visible = streamOn;
          const yTop = 5.1, yBot = 0.12;
          dm.mesh.position.y = yTop - ((t * dm.speed + dm.off) % (yTop - yBot));
          dm.mesh.scale.setScalar(0.7 + 0.5 * (1 - (dm.mesh.position.y - yBot) / (yTop - yBot)));
        });
      }

      /* ذرات و حلقه‌ها */
      if (!REDUCED) {
        parts.forEach((pt) => { pt.m.position.y += Math.sin(t * pt.sp + pt.off) * 0.0035; pt.m.rotation.y = t * pt.sp; });
        ring1.rotation.z = t * 0.22;
        ring2.rotation.z = -t * 0.16;
      }

      /* دوربین */
      camAt(p);
      camera.position.set(
        camPos.x + px * 0.5,
        camPos.y - py * 0.35,
        camPos.z,
      );
      look.y = 0.15 + finalF * 0.25;
      camera.lookAt(look);

      renderer.render(scene, camera);
    });
  } catch {
    /* بدون WebGL — تصویر ثابت */
    root.innerHTML = `<img src="${document.documentElement.dataset.base ?? ''}/images/products/burger-1.webp" alt="برگر فست‌بایت" class="absolute inset-0 w-full h-full object-cover" />`;
  }
}
