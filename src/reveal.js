// Scroll reveal for the content: images wipe in and settle, text fades up in a light stagger.
// Works on any page (home, About, Careers) by tagging elements with data attributes (React leaves
// those alone), and keeps tagging new content as routes / sections change.
const IMG_SEL = 'main img, .pc-loop__media, .ab-hero__media';
const TXT_SEL = [
  'main h2', 'main h3', 'main h4', 'main p', 'main li', 'main address', 'main figcaption',
  'main .ab-num', 'main [class*="label"]', 'main [class*="eyebrow"]', 'main [class*="kicker"]',
  '.ft .ft-label', '.ft address', '.ft a', '.ft .ft-wordmark', '.ft p',
].join(',');
// the landing film, the pinned sector stage (it has its own switch transition) and menus are left alone
const SKIP = '.pdf-hero, .hero-runway, .ab-hero, .wp-stage, .wp-tabs, .ac-menu, .ac-nav, .cookie-consent, [class*="cookie"]';
// images that already have their own motion (crossfading process stacks, line-up strip)
const SKIP_IMG = '.pst-media, .ab-process__img, .sectors-lineup';

export function initReveal() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.setAttribute('data-rv-in', '');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -40px 0px', threshold: 0 });

  const tag = (el, kind) => {
    if (el.hasAttribute('data-rv') || el.closest(SKIP)) return;
    if (kind === 'img' && el.closest(SKIP_IMG)) return;
    // text inside an already-revealed block moves with its parent
    if (kind === 'txt' && el.parentElement?.closest('[data-rv="txt"]')) return;
    if (kind === 'img' && el.tagName === 'IMG' && el.closest('[data-rv="img"]')) return;
    el.setAttribute('data-rv', kind);
    // stagger siblings of the same kind a little
    const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.getAttribute('data-rv') === kind) : [];
    el.style.setProperty('--rv-d', `${Math.min(sibs.length - 1, 6) * 70}ms`);
    // already on screen at load (above the fold): show without waiting
    io.observe(el);
  };

  const scan = () => {
    document.querySelectorAll(IMG_SEL).forEach((el) => tag(el, 'img'));
    document.querySelectorAll(TXT_SEL).forEach((el) => tag(el, 'txt'));
  };

  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  };
  scan();
  new MutationObserver(queue).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
}
