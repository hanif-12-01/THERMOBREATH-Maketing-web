import { activateExplorer } from './explorer.mjs';
import { activateMolecularHero } from './hero/molecular-hero.mjs';
import { activateScienceWithin } from './challenge/science-within.mjs';
import { activateProductTour } from './product-tour.mjs';
import { activateTheme } from './theme.mjs';

/**
 * @template {Element} T
 * @param {ParentNode} root
 * @param {string} selector
 * @param {{new (): T}} type
 */
function find(root, selector, type) {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`Invalid UI element: ${selector}`);
  return element;
}

const navigation = find(document, '#navigation', HTMLElement);
const menu = find(document, '[data-menu]', HTMLButtonElement);
const setMenu = (open) => {
  navigation.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
};
menu.hidden = false;
menu.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
navigation.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
matchMedia('(min-width: 896px)').addEventListener('change', () => setMenu(false));

const flow = find(document, '[data-flow]', HTMLElement);
const steps = [...flow.querySelectorAll('button')];
const descriptions = [...flow.querySelectorAll('article')];
const flowDisplay = flow.querySelector('.flow-display');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
activateTheme(document);
const redirectBreathJourney = () => {
  if (window.location.hash === '#breath-journey') {
    history.replaceState(null, '', '#thermobreath');
    document.getElementById('thermobreath')?.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }
};
redirectBreathJourney();
window.addEventListener('hashchange', redirectBreathJourney);
activateMolecularHero(find(document, '[data-molecular-hero]', HTMLElement), reducedMotion);
activateScienceWithin(find(document, '[data-science-within]', HTMLElement), reducedMotion);

const topbar = find(document, '.topbar', HTMLElement);
const navSections = [...navigation.querySelectorAll('a')].map((link) => ({
  link, section: document.getElementById(link.hash.slice(1)),
}));
let activeLink;
let pageFrame = 0;
function updatePagePosition() {
  pageFrame = 0;
  const line = topbar.offsetHeight + Math.min(120, window.innerHeight * .2);
  const visible = navSections.findLast(({ section }) => section?.getBoundingClientRect().top <= line);
  topbar.toggleAttribute('data-scrolled', window.scrollY > 28);
  if (visible?.link !== activeLink) {
    activeLink?.removeAttribute('aria-current');
    activeLink = visible?.link;
    activeLink?.setAttribute('aria-current', 'location');
  }
}
function schedulePagePosition() {
  if (!pageFrame && !document.hidden) pageFrame = requestAnimationFrame(updatePagePosition);
}
updatePagePosition();
window.addEventListener('scroll', schedulePagePosition, { passive: true });
window.addEventListener('resize', schedulePagePosition);
document.addEventListener('visibilitychange', schedulePagePosition);

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (!reducedMotion.matches && !document.hidden) entry.target.classList.add('section-reveal');
    }
  }, { threshold: .16 });
  document.querySelectorAll('.section .section-title').forEach((heading) => reveal.observe(heading));
}
let animationFrame;
steps.forEach((step, i) => {
  descriptions[i].hidden = i !== 0;
  step.addEventListener('click', () => {
    steps.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === i));
      descriptions[index].hidden = index !== i;
    });
    if (reducedMotion.matches) return;
    flowDisplay.classList.remove('animating');
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(() => {
      animationFrame = requestAnimationFrame(() => flowDisplay.classList.add('animating'));
    });
  });
});
find(flow, '[data-flow-controls]', HTMLElement).hidden = false;

const explorer = activateExplorer(find(document, '[data-explorer]', HTMLElement), reducedMotion);
activateProductTour(find(document, '[data-product-tour]', HTMLElement), explorer, reducedMotion);

const simulator = find(document, '[data-simulator]', HTMLElement);
let simulatorModule;
function loadSimulator() {
  if (simulatorModule) return;
  const status = find(simulator, '[data-sim-loading]', HTMLElement);
  status.hidden = false;
  status.textContent = 'Menyiapkan simulator…';
  simulatorModule = import('./simulator.mjs').then(({ activateSimulator }) => activateSimulator(simulator, reducedMotion)).catch(() => {
    status.textContent = 'Simulator belum dapat dibuka. Ringkasan fase tetap tersedia. Muat ulang halaman untuk mencoba lagi.';
    simulatorModule = undefined;
  });
}
if (window.location.hash === '#simulator' || !('IntersectionObserver' in window)) {
  loadSimulator();
} else {
  const simObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    simObserver.disconnect();
    loadSimulator();
  }, { rootMargin: '320px 0px' });
  simObserver.observe(simulator);
}
