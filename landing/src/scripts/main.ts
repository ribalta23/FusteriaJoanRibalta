import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

(window as any).__motionReady = true;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(sel) as NodeListOf<T>);

/* Smooth scroll, driven by GSAP's ticker so ScrollTrigger stays in sync */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToHash(hash: string) {
  const target = hash === '#' ? document.body : document.querySelector<HTMLElement>(hash);
  if (!target) return false;
  if (lenis) lenis.scrollTo(target, { duration: 1.4 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  return true;
}

/* Header: hides going down, comes back going up. Full screen menu on small screens */
const header = document.querySelector<HTMLElement>('[data-header]')!;
const stageRoot = document.querySelector<HTMLElement>('[data-stage]');
let lastY = scrollY;
addEventListener(
  'scroll',
  () => {
    if (Math.abs(scrollY - lastY) < 6) return;
    const down = scrollY > lastY;
    lastY = scrollY;
    const overStage = !!stageRoot && scrollY < stageRoot.offsetHeight - 80;
    header.dataset.state = overStage || scrollY < 80 ? 'top' : down ? 'hidden' : 'solid';
  },
  { passive: true },
);

const menu = document.querySelector<HTMLElement>('[data-menu]');
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');

function setMenu(open: boolean) {
  if (!menu || !toggle) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Tanca el menú' : 'Obre el menú');
  menu.toggleAttribute('data-open', open);
  if (open) lenis?.stop();
  else lenis?.start();
}

toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setMenu(false);
});

document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link) return;
  const hash = link.getAttribute('href')!;
  setMenu(false);
  if (scrollToHash(hash)) {
    e.preventDefault();
    history.pushState(null, '', hash);
  }
});


/* Current section in the menu */
const navLinks = $$<HTMLAnchorElement>('[data-nav-link]');
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((l) => l.setAttribute('aria-current', String(l.dataset.navLink === entry.target.id)));
    });
  },
  { rootMargin: '-45% 0px -50% 0px' },
);
navLinks.forEach((l) => {
  const section = document.getElementById(l.dataset.navLink!);
  if (section) sectionObserver.observe(section);
});

/* Entrances */
const enter = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      enter.unobserve(entry.target);
    });
  },
  { rootMargin: '0px 0px -12% 0px' },
);
$$('[data-reveal], [data-draw]').forEach((el) => enter.observe(el));

if (!reduced) {
  /* Big titles rise line by line. Split again when the width changes */
  document.fonts.ready.then(() =>
    $$('[data-lines]').forEach((el) =>
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: 110,
            duration: 1.1,
            ease: 'power4.out',
            stagger: 0.09,
            scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          }),
      }),
    ),
  );

  $$('[data-wipe]').forEach((el) =>
    gsap.fromTo(
      el,
      { clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: el, start: 'top 80%', once: true } },
    ),
  );

  const wordmark = document.querySelector('[data-wordmark]');
  if (wordmark)
    gsap.fromTo(
      wordmark,
      { fontStretch: '62%' },
      { fontStretch: '100%', ease: 'none', scrollTrigger: { trigger: wordmark, start: 'top bottom', end: 'bottom bottom', scrub: true } },
    );
}

/* Services: the colour comes in through the edge the pointer crossed */
$$('[data-service]').forEach((row) => {
  const from = (e: PointerEvent) => {
    const r = row.getBoundingClientRect();
    row.style.setProperty('--from', e.clientY < r.top + r.height / 2 ? '0%' : '100%');
  };
  row.addEventListener('pointerenter', from);
  row.addEventListener('pointerleave', from);
});

/* Rings: the trunk grows one ring per year as you scroll; pointing at a ring shows its year */
const trunk = document.querySelector<HTMLElement>('[data-rings]');
if (trunk) {
  const founded = Number(trunk.dataset.founded);
  const rings = $$<SVGPathElement>('[data-ring]', trunk);
  const yearEl = trunk.querySelector<HTMLElement>('[data-ring-year]')!;
  const countEl = trunk.querySelector<HTMLElement>('[data-ring-count]')!;
  let grown = rings.length;
  const show = (n: number) => {
    yearEl.textContent = String(founded + n);
    countEl.textContent = String(n);
  };
  const grow = (n: number) => {
    grown = n;
    rings.forEach((r, i) => r.classList.toggle('is-off', i >= n));
    show(n);
  };
  if (!reduced) {
    grow(1);
    ScrollTrigger.create({
      trigger: trunk,
      start: 'top 70%',
      end: () => (innerWidth < 1024 ? 'bottom bottom' : 'top top'),
      onUpdate: (self) => grow(Math.max(1, Math.round(self.progress * rings.length))),
      onRefresh: (self) => grow(Math.max(1, Math.round(self.progress * rings.length))),
    });
  }
  const highlight = (year: number | null) => {
    rings.forEach((r) => r.classList.toggle('is-hot', Number(r.dataset.ring) === year));
    show(year ? year - founded : grown);
  };
  trunk.addEventListener('pointerover', (e) => {
    const hit = (e.target as Element).closest<SVGPathElement>('[data-ring-hit]');
    const year = hit ? Number(hit.dataset.ringHit) : null;
    highlight(year && year - founded <= grown ? year : null);
  });
  trunk.addEventListener('pointerleave', () => highlight(null));
}

$$<HTMLDetailsElement>('details').forEach((d) => d.addEventListener('toggle', () => setTimeout(() => ScrollTrigger.refresh(), 550)));

/* Hero: made-to-measure furniture. The 3D code is only downloaded on the home page */
if (stageRoot) {
  const inputs = {
    width: stageRoot.querySelector<HTMLInputElement>('[data-size="width"]')!,
    height: stageRoot.querySelector<HTMLInputElement>('[data-size="height"]')!,
  };
  let stage: { setSize(w: number, h: number): void } | null = null;
  const read = () => ({ width: Number(inputs.width.value), height: Number(inputs.height.value) });
  const update = () => {
    const size = read();
    (['width', 'height'] as const).forEach((key) => {
      stageRoot.querySelector(`[data-output="${key}"]`)!.textContent = `${size[key]} cm`;
    });
    // "a mida" gets wider with the furniture: Archivo goes from 62% to 125%
    const { min, max } = inputs.width;
    const t = (size.width - Number(min)) / (Number(max) - Number(min));
    stageRoot.style.setProperty('--stretch', `${(62 + t * 63).toFixed(1)}%`);
    stage?.setSize(size.width, size.height);
  };
  Object.values(inputs).forEach((i) => i.addEventListener('input', update));
  update();

  import('./stage')
    .then(({ createStage }) => {
      stage = createStage(stageRoot, reduced, read());
    })
    .catch((err) => console.warn('Sense escena 3D, es manté el dibuix', err));

  /* The chosen measures travel to the contact form, without overwriting what the visitor wrote */
  let written = '';
  stageRoot.querySelector('[data-piece-cta]')?.addEventListener('click', () => {
    const message = document.querySelector<HTMLTextAreaElement>('#message');
    if (!message || (message.value.trim() && message.value !== written)) return;
    const { width, height } = read();
    written = `Hola, voldria pressupost per a un moble a mida de ${width} cm d’amplada i ${height} cm d’alçada.`;
    message.value = written;
  });
}

/* Projects: real photos from the backend. Without photos only the Instagram link is shown */
const projects = document.querySelector<HTMLElement>('[data-projects]');
if (projects) loadProjects(projects);

async function loadProjects(root: HTMLElement) {
  const isImage = (name: string) => /\.(jpe?g|png|gif|webp)$/i.test(name);
  type Listing = { folders: string[]; files: { name: string; url: string }[] };
  const list = async (prefix?: string): Promise<Listing> => {
    const url = new URL('/storage/list', root.dataset.api!);
    if (prefix) url.searchParams.set('prefix', prefix);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  let images: Listing['files'] = [];
  try {
    const top = await list();
    const folders = await Promise.all(top.folders.map((f) => list(f).catch(() => null)));
    images = [top, ...folders].flatMap((l) => l?.files ?? []).filter((f) => isImage(f.name));
  } catch (err) {
    console.warn('No s’han pogut carregar els projectes', err);
  }
  if (!images.length) return;

  root.querySelector('[data-projects-grid]')!.append(
    ...images.slice(0, 9).map(({ url }) => {
      const li = document.createElement('li');
      li.className = 'mb-4 break-inside-avoid overflow-hidden lg:mb-6';
      const img = new Image();
      img.alt = 'Projecte de Fusteria Joan Ribalta';
      img.loading = 'lazy';
      img.className = 'w-full transition-transform duration-700 ease-fluid hover:scale-105';
      img.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
      img.src = url;
      li.append(img);
      return li;
    }),
  );
  root.hidden = false;
  ScrollTrigger.refresh();
}

/* Contact form: client validation, inline errors, inline status */
const form = document.querySelector<HTMLFormElement>('[data-contact-form]');
if (form) {
  const status = form.querySelector<HTMLElement>('[data-form-status]')!;
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]')!;
  const label = form.querySelector<HTMLElement>('[data-submit-label]')!;
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const validate = (input: HTMLInputElement | HTMLTextAreaElement) => {
    const value = input.value.trim();
    let ok = true;
    if (input.required && !value) ok = false;
    if (input.type === 'email' && value && !emailRe.test(value)) ok = false;
    input.setAttribute('aria-invalid', String(!ok));
    document.getElementById(`${input.id}-error`)?.classList.toggle('hidden', ok);
    return ok;
  };

  const fields = $$<HTMLInputElement | HTMLTextAreaElement>('input[required], textarea[required]', form);
  fields.forEach((f) => {
    f.addEventListener('blur', () => validate(f));
    f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && validate(f));
  });

  const showStatus = (ok: boolean, text: string) => {
    status.textContent = text;
    status.style.color = ok ? '' : '#ff9d8a';
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const results = fields.map(validate);
    if (results.includes(false)) {
      fields[results.indexOf(false)].focus();
      return;
    }

    submit.disabled = true;
    label.textContent = 'Enviant…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      form.reset();
      showStatus(true, 'Missatge enviat. Et respondrem en menys de 24 hores.');
    } catch {
      showStatus(false, 'No hem pogut enviar el missatge. Torna a provar o truca’ns al 666 59 08 33.');
    } finally {
      submit.disabled = false;
      label.textContent = 'Demana el teu pressupost';
    }
  });
}

/* The drawn map settles into place while scrolling */
if (!reduced && document.querySelector('[data-map-zoom]')) {
  gsap.fromTo(
    '[data-map-zoom]',
    { scale: 1.25 },
    { scale: 1, ease: 'none', scrollTrigger: { trigger: '[data-map]', start: 'top bottom', end: 'center center', scrub: true } },
  );
}

/* Google map: loads Google Maps only when asked, so no third party cookies by default */
document.querySelector<HTMLButtonElement>('[data-map-load]')?.addEventListener('click', (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const frame = document.createElement('iframe');
  frame.src = btn.dataset.src!;
  frame.title = 'Mapa de Fusteria Joan Ribalta a Tàrrega';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'no-referrer-when-downgrade';
  document.querySelector('[data-map]')!.append(frame);
  btn.parentElement!.remove();
  ScrollTrigger.refresh();
});

window.addEventListener('load', () => {
  ScrollTrigger.refresh();
  // Arriving from another page with a hash: jump there once every position is final
  if (!location.hash) return;
  requestAnimationFrame(() => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    else target.scrollIntoView();
  });
});
