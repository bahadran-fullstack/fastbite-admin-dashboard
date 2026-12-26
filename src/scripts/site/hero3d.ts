/** صحنه سه‌بعدی برگر فست‌بایت — مدل رویه‌ای، قابل چرخش با درگ، بدون وابستگی خارجی */
import * as THREE from 'three';

export function initHero3D(container: HTMLElement): void {
  try {
    const canvas = document.createElement('canvas');
    canvas.className = 'w-full h-full block cursor-grab active:cursor-grabbing';
    canvas.setAttribute('aria-label', 'مدل سه‌بعدی برگر فست‌بایت — برای چرخاندن بکشید');
    container.append(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 1.1, 6.2);
    camera.lookAt(0, 0, 0);

    /* نورها */
    scene.add(new THREE.AmbientLight(0xfff2e0, 0.85));
    const key = new THREE.DirectionalLight(0xffe9c4, 1.6);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9a80, 0.8);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    /* مواد */
    const matBun = new THREE.MeshStandardMaterial({ color: 0xe9a24b, roughness: 0.55 });
    const matBunBottom = new THREE.MeshStandardMaterial({ color: 0xe39a3f, roughness: 0.6 });
    const matPatty = new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.85 });
    const matCheese = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.35 });
    const matLettuce = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.6 });
    const matTomato = new THREE.MeshStandardMaterial({ color: 0xd9382b, roughness: 0.4 });
    const matSeed = new THREE.MeshStandardMaterial({ color: 0xf7e8c9, roughness: 0.5 });

    const burger = new THREE.Group();

    /* نان پایین */
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.12, 0.5, 48), matBunBottom);
    bottom.position.y = -0.95;
    burger.add(bottom);

    /* گوشت */
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.34, 48), matPatty);
    patty.position.y = -0.5;
    burger.add(patty);

    /* پنیر چدار */
    const cheese = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.09, 1.95), matCheese);
    cheese.position.y = -0.24;
    cheese.rotation.y = Math.PI / 4;
    burger.add(cheese);

    /* کاهو موج‌دار */
    const lettuce = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.16, 20, 60), matLettuce);
    lettuce.rotation.x = Math.PI / 2;
    lettuce.scale.z = 1.15;
    lettuce.position.y = -0.1;
    burger.add(lettuce);
    const lettuce2 = lettuce.clone();
    lettuce2.position.y = -0.03;
    lettuce2.rotation.z = 0.5;
    burger.add(lettuce2);

    /* گوجه */
    const tomato = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.16, 48), matTomato);
    tomato.position.y = 0.14;
    burger.add(tomato);

    /* نان بالا (گنبدی) */
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), matBun);
    top.scale.y = 0.62;
    top.position.y = 0.22;
    burger.add(top);

    /* کنجد */
    const seedGeo = new THREE.SphereGeometry(0.045, 8, 8);
    for (let i = 0; i < 46; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = 0.15 + Math.random() * 0.95;
      const r = 1.3;
      const seed = new THREE.Mesh(seedGeo, matSeed);
      seed.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        0.22 + r * Math.cos(phi) * 0.62,
        r * Math.sin(phi) * Math.sin(theta),
      );
      seed.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      seed.scale.set(1.6, 0.9, 1);
      burger.add(seed);
    }

    burger.rotation.z = 0.06;
    scene.add(burger);

    /* حلقه‌های تزئینی شناور */
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2b705, transparent: true, opacity: 0.5 });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.015, 8, 80), ringMat);
    ring1.rotation.x = Math.PI / 2.3;
    scene.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.01, 8, 80), new THREE.MeshBasicMaterial({ color: 0xc92823, transparent: true, opacity: 0.35 }));
    ring2.rotation.x = Math.PI / 1.9;
    scene.add(ring2);

    /* تعامل درگ */
    let targetRotY = 0.5;
    let rotY = 0.5;
    let velocity = 0.004;
    let dragging = false;
    let lastX = 0;
    canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      velocity = dx * 0.006;
      targetRotY += velocity;
    });
    const stop = () => { dragging = false; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);

    /* اندازه */
    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      burger.position.y = w < 480 ? -0.15 : 0;
    };
    resize();
    new ResizeObserver(resize).observe(container);

    /* فقط در دید باشد رندر کن */
    let visible = true;
    new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 }).observe(container);

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      if (!visible) return;
      const t = clock.getElapsedTime();
      if (!dragging) {
        velocity += (0.004 - velocity) * 0.02;
        targetRotY += velocity;
      }
      rotY += (targetRotY - rotY) * 0.12;
      burger.rotation.y = rotY;
      burger.position.y = (container.clientWidth < 480 ? -0.15 : 0) + Math.sin(t * 1.4) * 0.07;
      ring1.rotation.z = t * 0.25;
      ring2.rotation.z = -t * 0.18;
      renderer.render(scene, camera);
    });
  } catch {
    /* بدون WebGL — تصویر ثابت جایگزین می‌شود */
    const img = document.createElement('img');
    img.src = (document.documentElement.dataset.base ?? '') + '/images/products/burger-1.webp';
    img.alt = 'برگر ذغالی مخصوص فست‌بایت';
    img.width = 640; img.height = 640;
    img.loading = 'lazy';
    img.className = 'w-full h-full object-cover rounded-[2.5rem]';
    container.append(img);
  }
}
