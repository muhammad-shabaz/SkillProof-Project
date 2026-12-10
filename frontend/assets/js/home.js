/* SkillProof homepage — cinematic hero, 3D stage, cursor lighting, reveals. */

import * as THREE from '/vendor/three/three.module.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- Navigation ----------------------------------------------------------- */
const nav = document.getElementById('siteNav');
const navToggle = document.getElementById('navToggle');

navToggle?.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  navToggle.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    navToggle?.setAttribute('aria-expanded', 'false');
  });
});

window.addEventListener('scroll', () => {
  nav.classList.toggle('is-scrolled', window.scrollY > 12);
}, { passive: true });

document.getElementById('year').textContent = new Date().getFullYear();

/* Auth-aware navigation ---------------------------------------------------- */
async function hydrateNav() {
  try {
    const response = await fetch('/api/auth/me', { headers: { Accept: 'application/json' } });
    const payload = await response.json();
    const user = payload?.data?.user;
    const actions = document.getElementById('navActions');
    if (!user || !actions) return;
    actions.innerHTML = `
      <a class="btn btn--quiet btn--sm" href="/dashboard">Dashboard</a>
      <a class="btn btn--primary btn--sm" href="/dashboard#/portfolio">My portfolio</a>`;
  } catch (_) { /* signed-out or offline: keep default actions */ }
}
hydrateNav();

/* --- Cursor spotlight ----------------------------------------------------- */
const hero = document.getElementById('hero');
const spotlight = document.getElementById('heroSpotlight');

if (hero && spotlight && !reducedMotion) {
  const pointer = { x: 0.55, y: 0.35, active: false };
  const current = { x: 0.55, y: 0.35 };

  hero.addEventListener('pointermove', (event) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) / rect.width;
    pointer.y = (event.clientY - rect.top) / rect.height;
    pointer.active = true;
    spotlight.classList.add('is-active');
  }, { passive: true });

  hero.addEventListener('pointerleave', () => {
    pointer.active = false;
    spotlight.classList.remove('is-active');
  });

  const smooth = () => {
    current.x += (pointer.x - current.x) * 0.09;
    current.y += (pointer.y - current.y) * 0.09;
    spotlight.style.setProperty('--sx', `${(current.x * 100).toFixed(2)}%`);
    spotlight.style.setProperty('--sy', `${(current.y * 100).toFixed(2)}%`);
    requestAnimationFrame(smooth);
  };
  requestAnimationFrame(smooth);
}

/* Per-card spotlight that tracks the pointer inside the card */
document.querySelectorAll('.spotlight-card').forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${((event.clientX - rect.left) / rect.width) * 100}%`);
    card.style.setProperty('--my', `${((event.clientY - rect.top) / rect.height) * 100}%`);
  }, { passive: true });
});

/* Preview parallax --------------------------------------------------------- */
const preview = document.getElementById('heroPreview');
if (preview && !reducedMotion) {
  const windowEl = preview.querySelector('.preview-window');
  preview.addEventListener('pointermove', (event) => {
    const rect = preview.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    windowEl.style.transform = `rotateY(${(-8 + x * 6).toFixed(2)}deg) rotateX(${(4 - y * 5).toFixed(2)}deg)`;
  }, { passive: true });
  preview.addEventListener('pointerleave', () => {
    windowEl.style.transform = '';
  });
}

/* Hero video fallback ------------------------------------------------------ */
const video = document.getElementById('heroVideo');
if (video) {
  video.addEventListener('error', () => { video.style.display = 'none'; }, { once: true });
  const source = video.querySelector('source');
  source?.addEventListener('error', () => { video.style.display = 'none'; });
}

/* --- Reveal animations ---------------------------------------------------- */
function setupReveals() {
  const targets = document.querySelectorAll(
    '.section .section-head, .split, .step-card, .feature-card, .match-card, .match-side > .card, .benefit, .faq-item, .final-cta, .capability-inner'
  );
  const gsap = window.gsap;

  if (gsap && window.ScrollTrigger && !reducedMotion) {
    gsap.registerPlugin(window.ScrollTrigger);
    gsap.set(targets, { opacity: 0, y: 24 });
    targets.forEach((el) => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.75,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });
    gsap.from('.hero-copy > *', { opacity: 0, y: 22, duration: 0.8, stagger: 0.08, ease: 'power3.out', delay: 0.1 });
    gsap.from('.hero-preview', { opacity: 0, y: 30, duration: 1, ease: 'power3.out', delay: 0.35 });
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'none';
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  targets.forEach((el) => {
    if (reducedMotion) return;
    el.style.opacity = '0';
    el.style.transform = 'translateY(18px)';
    el.style.transition = 'opacity .6s ease, transform .6s cubic-bezier(.22,.61,.36,1)';
    observer.observe(el);
  });
}
if (document.readyState === 'complete') setupReveals();
else window.addEventListener('load', setupReveals, { once: true });

/* --- 3D stage ------------------------------------------------------------- */
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makePanelTexture({ kind, title, subtitle, rows, accent }) {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(15,23,38,0.96)';
  roundedRect(ctx, 8, 8, 544, 364, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // window dots
  const dots = ['#ef4444', '#f59e0b', '#22c55e'];
  dots.forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(40 + i * 20, 36, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  ctx.fillStyle = 'rgba(148,163,184,0.55)';
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  ctx.fillText(kind.toUpperCase(), 500 - ctx.measureText(kind.toUpperCase()).width, 40);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 30px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(title, 40, 102);

  ctx.fillStyle = 'rgba(148,163,184,0.9)';
  ctx.font = '400 16px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 40, 132);

  let y = 178;
  for (const row of rows) {
    ctx.fillStyle = 'rgba(148,163,184,0.16)';
    roundedRect(ctx, 40, y, 480, 46, 12);
    ctx.fill();

    ctx.fillStyle = accent;
    roundedRect(ctx, 52, y + 14, 18, 18, 5);
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 16px Inter, system-ui, sans-serif';
    ctx.fillText(row.label, 82, y + 29);

    ctx.fillStyle = 'rgba(148,163,184,0.8)';
    ctx.font = '400 13px Inter, system-ui, sans-serif';
    const valueWidth = ctx.measureText(row.value).width;
    ctx.fillText(row.value, 500 - valueWidth, y + 28);

    y += 58;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function initThree() {
  const container = document.getElementById('heroCanvas');
  if (!container) return;
  const supportsWebGL = (() => {
    try {
      const test = document.createElement('canvas');
      return Boolean(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
    } catch (_) { return false; }
  })();

  // Lightweight fallback: on small screens or without WebGL the hero keeps its
  // video, gradients and cursor spotlight instead of a heavy scene.
  if (!supportsWebGL || window.innerWidth < 860 || reducedMotion) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (_) {
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 8.4);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const group = new THREE.Group();
  scene.add(group);

  const panels = [
    {
      texture: makePanelTexture({
        kind: 'Portfolio', title: 'Evidence map', subtitle: 'Skills → proof',
        rows: [
          { label: 'JavaScript', value: '3 items' },
          { label: 'CSS systems', value: '2 items' },
          { label: 'React', value: 'add proof' }
        ],
        accent: '#3b82f6'
      }),
      position: [-1.55, 1.05, 0.2], rotation: [0.06, 0.34, -0.03], scale: 1
    },
    {
      texture: makePanelTexture({
        kind: 'Matching', title: 'Role fit', subtitle: 'Frontend · entry level',
        rows: [
          { label: 'Required skills', value: '7 / 9' },
          { label: 'Education', value: 'met' },
          { label: 'Readiness', value: '82%' }
        ],
        accent: '#14b8a6'
      }),
      position: [1.85, 1.6, -1.4], rotation: [-0.05, -0.38, 0.03], scale: 0.86
    },
    {
      texture: makePanelTexture({
        kind: 'Roadmap', title: 'Skill gaps', subtitle: 'Next actions',
        rows: [
          { label: 'React fundamentals', value: '2 weeks' },
          { label: 'API project', value: 'build' },
          { label: 'Publish evidence', value: 'todo' }
        ],
        accent: '#8b5cf6'
      }),
      position: [1.15, -1.45, 0.5], rotation: [0.04, -0.22, -0.02], scale: 0.78
    }
  ];

  const meshes = [];
  for (const panel of panels) {
    const geometry = new THREE.PlaneGeometry(3.3, 2.24);
    const material = new THREE.MeshBasicMaterial({ map: panel.texture, transparent: true, opacity: 0.78, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...panel.position);
    mesh.rotation.set(...panel.rotation);
    mesh.scale.setScalar(panel.scale);
    mesh.userData.base = {
      y: panel.position[1],
      rotation: [...panel.rotation],
      phase: Math.random() * Math.PI * 2
    };
    group.add(mesh);
    meshes.push(mesh);
  }

  // Particle field
  const particleCount = window.innerWidth < 1200 ? 120 : 220;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: 0x7fb0ff, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  // Connection lines between panels
  const lineGeometry = new THREE.BufferGeometry();
  const linePoints = [];
  for (let i = 0; i < meshes.length - 1; i += 1) {
    linePoints.push(...meshes[i].position.toArray(), ...meshes[i + 1].position.toArray());
  }
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));
  const lines = new THREE.LineSegments(
    lineGeometry,
    new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.12 })
  );
  scene.add(lines);

  // Lighting: a soft key light plus a cursor-following accent light
  scene.add(new THREE.AmbientLight(0x8ab4ff, 0.75));
  const keyLight = new THREE.DirectionalLight(0xbfd7ff, 0.85);
  keyLight.position.set(-3, 4, 6);
  scene.add(keyLight);
  const cursorLight = new THREE.PointLight(0x5ea2ff, 0, 18, 2);
  cursorLight.position.set(0, 0, 3);
  scene.add(cursorLight);

  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  hero?.addEventListener('pointermove', (event) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }, { passive: true });

  let visible = true;
  let running = true;
  const clock = new THREE.Clock();

  const observer = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
  }, { threshold: 0.02 });
  observer.observe(container);

  document.addEventListener('visibilitychange', () => { running = !document.hidden; });

  const resize = () => {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  };
  window.addEventListener('resize', resize, { passive: true });

  let firstFrame = true;
  const animate = () => {
    requestAnimationFrame(animate);
    if (!running || !visible) return;

    const t = clock.getElapsedTime();
    target.x += (pointer.x * 0.55 - target.x) * 0.045;
    target.y += (pointer.y * 0.32 - target.y) * 0.045;

    camera.position.x = target.x;
    camera.position.y = -target.y;
    camera.lookAt(0, 0, 0);

    cursorLight.position.set(target.x * 4.2, -target.y * 3, 2.6);
    cursorLight.intensity = 24;

    meshes.forEach((mesh, index) => {
      const base = mesh.userData.base;
      mesh.position.y = base.y + Math.sin(t * 0.42 + base.phase) * 0.075;
      mesh.rotation.y = base.rotation[1] + Math.sin(t * 0.24 + index) * 0.035;
      mesh.rotation.x = base.rotation[0] + Math.cos(t * 0.3 + index) * 0.018;
    });

    particles.rotation.y = t * 0.012;
    particles.rotation.x = Math.sin(t * 0.06) * 0.04;
    lines.material.opacity = 0.09 + Math.sin(t * 0.5) * 0.03;

    renderer.render(scene, camera);
    if (firstFrame) {
      firstFrame = false;
      container.classList.add('is-ready');
    }
  };

  animate();
  window.addEventListener('beforeunload', () => {
    renderer.dispose();
    observer.disconnect();
  }, { once: true });
}

initThree();
