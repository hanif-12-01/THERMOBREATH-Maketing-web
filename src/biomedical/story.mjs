import { activateAnatomy } from './experience.mjs';

export function activateStory(section, motion) {
  const story = section.querySelector('.bio-story');
  const scene = activateAnatomy(story.querySelector('[data-anatomy]'), motion);
  const chapters = [...story.querySelectorAll('[data-chapter]')];
  const tabs = [...story.querySelectorAll('[data-tab]')];
  const mobile = matchMedia('(max-width:899px)');
  const nav = story.querySelector('.bio-tabs');
  const stage = story.querySelector('.bio-stage');
  function placeTabs() {
    (mobile.matches ? story : stage).prepend(nav);
  }
  placeTabs();
  mobile.addEventListener('change', placeTabs);
  const indexFromURL = () => chapters.findIndex((c) => '#' + c.id === location.hash);
  let active = -1,
    scheduled = 0,
    destination = -1;
  // Follow native scroll only at a chapter boundary. Pointer and slider changes
  // inside the current chapter never overwrite the visitor's camera.
  function sync() {
    scheduled = 0;
    if (mobile.matches) return;
    const mid = innerHeight * 0.5 + 34;
    const index = chapters.findLastIndex((el) => el.getBoundingClientRect().top <= mid);
    if (index === destination) destination = -1;
    if (destination < 0 && index >= 0 && story.getBoundingClientRect().bottom > mid) show(index);
  }
  function queue() {
    if (!scheduled) scheduled = requestAnimationFrame(sync);
  }
  function interrupt() {
    destination = -1;
    queue();
  }
  for (const type of ['wheel', 'touchstart', 'keydown'])
    window.addEventListener(type, interrupt, { passive: true });
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('scrollend', interrupt);
  window.addEventListener('resize', queue);
  queue();
  function show(index, force = false) {
    if (index === active && !force) return;
    active = index;
    for (const [i, tab] of tabs.entries()) {
      if (i === index) tab.setAttribute('aria-current', 'step');
      else tab.removeAttribute('aria-current');
      chapters[i].toggleAttribute('data-current', i === index);
    }
    scene.show(index, force);
  }
  story.dataset.enhanced = '';
  show(Math.max(0, indexFromURL()), true);
  tabs.forEach((tab, i) =>
    tab.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      history.replaceState(null, '', tab.hash);
      destination = mobile.matches ? -1 : i;
      show(i, true);
      chapters[i].scrollIntoView({
        behavior: motion.matches ? 'instant' : 'smooth',
        block: mobile.matches ? 'start' : 'center',
      });
    }),
  );
  window.addEventListener('hashchange', () => {
    const index = indexFromURL();
    if (index >= 0) {
      show(index, true);
      chapters[index].scrollIntoView({ block: 'start' });
    }
  });
}
