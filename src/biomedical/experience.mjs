import { annotations } from './markup.mjs';
import { projection, createRenderer, load, detailFile } from './anatomy.mjs';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const defaults = {
  human: [-0.55, 0.035, 6.57, 0.86, 68],
  anatomy: [-0.16, 0.045, 4.3, 0.08, 100],
  tb: [0.12, 0.025, 4.0, 0.12, 100],
  flow: [-0.96, 0.04, 6.52, 0.86, 76],
};
const focusViews = {
  Trachea: [-0.24, 0, 2.75, 0.78],
  Bronchi: [0, 0, 2.55, 0.21],
  Lung_Right: [-0.09, 0.04, 3.9, -0.05],
  Breath: [-1.17, 0, 4.65, 1.48],
};
const detailViews = {
  Tissue: [-0.42, 0.2, 3.3, 0],
  Pathology: [-0.2, 0.12, 2.4, 0],
  bacillus: [-0.2, 0.62, 4.6, 0],
};
const modes = {
  human: ['Lung_Right'],
  anatomy: ['Trachea', 'Bronchi', 'Lung_Right'],
  tb: ['Pathology', 'Tissue'],
  flow: ['Breath'],
};
const hints = {
  human: 'Setiap embusan napas membawa informasi biologis yang dapat diteliti.',
  anatomy: 'Pilih penanda untuk mengenali jalur udara. Seret model untuk memutarnya.',
  tb: 'Pilih granuloma atau jaringan paru untuk membuka ilustrasi yang diperbesar.',
  flow: annotations.Breath[1],
};
export function activateAnatomy(root, motion) {
  const $ = (q) => root.querySelector(q),
    all = (q) => [...root.querySelectorAll(q)];
  const canvas = $('canvas'),
    poster = $('img'),
    ui = $('.bio-ui'),
    slider = $('input');
  const pins = all('[data-pin]'),
    direction = $('.bio-direction');
  const note = $('.bio-note'),
    isHero = root.dataset.anatomy === 'hero';
  const explore = isHero && document.querySelector('[data-explore]');
  const state = {
    mode: 'human',
    selected: '',
    detail: '',
    dark: document.documentElement.dataset.theme === 'dark',
    reveal: 58,
    paused: motion.matches,
    auto: true,
  };
  let yaw = -0.46,
    pitch = 0.035,
    height = 6.57,
    center = 0.86,
    goal = defaults.human,
    parallax = 0;
  let reveal = 58;
  let renderer,
    asset,
    routes,
    live = false,
    loaded = false,
    frame = 0,
    previous = 0,
    phase = 0,
    drag,
    chapter = 0;
  let disposed = false,
    requestId = 0,
    userPause = false;
  let cost = 16,
    samples = 0,
    quality = 1;
  // Downscale the drawing buffer on consistently slow devices. DOM controls
  // and text keep their native resolution.
  function adapt(dt) {
    if (state.paused || dt > 170 || dt < 1 || quality < 1) return;
    cost = cost * 0.9 + 0.1 * dt;
    if (++samples > 22 && cost > 32) {
      quality = 0.73;
      resize();
    }
  }
  const controller = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: controller.signal });
  function motionOptions() {
    $('[data-do=pause]').hidden = state.paused;
    $('[data-do=play]').hidden = !state.paused;
  }
  function update() {
    const { mode, selected, detail, reveal } = state;
    root.dataset.mode = mode;
    root.dataset.detail = detail;
    root.dataset.pin = selected;
    slider.value = reveal;
    $('output').textContent = reveal + '%';
    $('.bio-range').hidden = !!detail;
    $('.bio-detail').hidden = !detail;
    $('[data-do=bacillus]').hidden = detail === 'bacillus';
    for (const btn of all('[data-mode]')) btn.setAttribute('aria-pressed', String(mode === btn.dataset.mode));
    for (const pin of pins) {
      pin.hidden =
        !loaded || !!detail || !modes[mode].includes(pin.dataset.pin) || (reveal < 12 && mode !== 'flow');
      pin.setAttribute('aria-pressed', String(selected === pin.dataset.pin));
    }
    direction.hidden = mode !== 'flow' || !loaded || reveal < 12;
    note.textContent =
      !loaded && mode === 'tb'
        ? 'Lihat panduan anatomi di bawah untuk mempelajari jaringan paru.'
        : !loaded && mode === 'human' && !isHero
          ? 'Tampilan luar tidak dapat menentukan apakah seseorang mengalami TBC.'
          : detail === 'bacillus'
            ? 'Mycobacterium tuberculosis adalah bakteri berbentuk batang penyebab TBC. Ukuran dan warna di sini bersifat ilustratif.'
            : selected
              ? annotations[selected][1]
              : hints[mode];
    if (!loaded) {
      const name = mode === 'flow' ? 'breath' : mode === 'human' ? (isHero ? 'human' : 'outer') : 'lungs';
      poster.src = './biomedical/' + name + '.webp';
      poster.alt =
        mode === 'flow'
          ? 'Ilustrasi saluran napas dari rongga mulut ke paru.'
          : mode === 'human'
            ? 'Tubuh manusia dan sistem pernapasan.'
            : 'Ilustrasi paru kanan, paru kiri, trakea dan bronkus.';
    }
    motionOptions();
    schedule();
  }
  function setView(mode, manual = true) {
    requestId++;
    delete root.dataset.staticDetail;
    state.auto = !manual;
    goal = [...defaults[mode]];
    if (!manual && !isHero && mode === 'human') goal[4] = 0;
    state.mode = mode;
    state.reveal = goal[4];
    state.selected = '';
    state.detail = '';
    parallax = 0;
    update();
  }
  function resize() {
    const ratio =
      Math.min(
        window.devicePixelRatio || 1,
        canvas.clientWidth < 560 ? 1.28 : 1.2,
        860 / Math.max(canvas.clientHeight, 1),
      ) * quality;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    schedule();
  }
  function schedule() {
    if (!frame && live && loaded && !document.hidden && !disposed) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!live || document.hidden || !loaded) return;
    const dt = Math.min(180, now - previous);
    previous = now;
    adapt(dt);
    const a = motion.matches ? 1 : 1 - Math.exp(-dt / 165);
    const nextYaw = goal[0] + parallax;
    yaw += (nextYaw - yaw) * a;
    pitch += (goal[1] - pitch) * a;
    height += (goal[2] - height) * a;
    center += (goal[3] - center) * a;
    if (!state.paused) phase = (phase + dt / 5000) % 1;
    const breath = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
    const aspect = canvas.width / canvas.height;
    const camera = projection({ yaw, pitch, height: height * Math.max(1, 0.87 / aspect), center, aspect });
    reveal += (state.reveal - reveal) * a;
    if (Math.abs(state.reveal - reveal) < 0.25) reveal = state.reveal;
    const busy = renderer.draw(camera, { ...state, reveal }, phase, state.paused ? 0 : dt, motion.matches);
    for (const pin of pins)
      if (!pin.hidden) {
        const key = pin.dataset.pin;
        let pos = asset.anchors[key];
        if (['Lung_Right', 'Tissue', 'Pathology'].includes(key)) {
          pos = [
            pos[0] * (1 + 0.025 * breath),
            pos[1] * (1 + 0.034 * breath) - 0.039 * breath,
            pos[2] * (1 + 0.03 * breath),
          ];
        }
        const [x, y] = camera.project(pos);
        pin.style.left = x + '%';
        pin.style.top = y + '%';
        const left = key === 'Lung_Right' || key === 'Pathology' || key === 'Bronchi';
        const room = (canvas.clientWidth * (left ? x : 100 - x)) / 100;
        pin.classList.toggle('to-left', room < (innerWidth < 600 ? 108 : 172) ? !left : left);
      }
    if (state.mode === 'flow') {
      const label = phase < 0.5 ? 'Inspirasi' : 'Ekspirasi';
      if (direction.textContent !== label) direction.textContent = label;
    }
    const moving =
      reveal !== state.reveal ||
      Math.abs(yaw - nextYaw) +
        Math.abs(height - goal[2]) +
        Math.abs(center - goal[3]) +
        Math.abs(pitch - goal[1]) >
        0.001;
    if (!state.paused || moving || busy) schedule();
  }
  async function select(key) {
    state.auto = false;
    if (state.selected === key && !state.detail) {
      setView(state.mode);
      return;
    }
    if (state.mode === 'human') setView('anatomy');
    if (key === 'Pathology' || key === 'Tissue') {
      const current = ++requestId;
      if (!motion.matches) {
        goal = key === 'Pathology' ? [0.34, 0.05, 2.64, 0.35] : [-0.4, 0.06, 2.7, -0.28];
        schedule();
      }
      note.textContent = 'Menyiapkan ilustrasi jaringan…';
      try {
        const [model] = await Promise.all([
          load(detailFile(key)),
          motion.matches ? null : new Promise((done) => setTimeout(done, 380)),
        ]);
        await renderer.addDetail(key, model);
        if (current !== requestId || disposed || !loaded) return;
        state.detail = key;
        goal = [...detailViews[key]];
        state.selected = key;
        update();
        $('[data-do=back]').focus({ preventScroll: true });
      } catch {
        if (current !== requestId) return;
        note.textContent = annotations[key][1];
        root.dataset.staticDetail = 'true';
        $('.bio-range').hidden = true;
        poster.src = './biomedical/tissue.webp';
        poster.alt = 'Ilustrasi jaringan paru dan contoh granuloma.';
        $('.bio-detail').hidden = false;
        $('[data-do=bacillus]').hidden = true;
      }
    } else {
      state.selected = key;
      goal = [...focusViews[key]];
      update();
    }
  }
  function returnToChapter() {
    delete root.dataset.staticDetail;
    setView(isHero ? 'human' : ['human', 'tb', 'flow'][chapter], false);
  }
  on(root, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { mode, pin, do: action } = b.dataset;
    if (mode || action === 'back') {
      const prev = state.selected;
      setView(mode || 'tb');
      if (action === 'back') {
        const pin = pins.find((p) => p.dataset.pin === prev);
        (pin || canvas).focus({ preventScroll: true });
      }
    }
    if (pin) select(pin);
    if (action === 'bacillus') {
      const current = ++requestId;
      note.textContent = 'Menyiapkan ilustrasi bakteri…';
      load(detailFile('bacillus'))
        .then((bytes) => renderer.addDetail('bacillus', bytes))
        .then(() => {
          if (current !== requestId || disposed || !loaded) return;
          state.detail = 'bacillus';
          goal = [...detailViews.bacillus];
          update();
          $('[data-do=back]').focus({ preventScroll: true });
        })
        .catch(() => current === requestId && update());
    }
    if (action === 'pause' || action === 'play') {
      state.paused = action === 'pause';
      userPause = state.paused;
      motionOptions();
      schedule();
      $('[data-do=' + (state.paused ? 'play' : 'pause') + ']').focus({ preventScroll: true });
    }
    if (action === 'reset') {
      phase = 0;
      returnToChapter();
    }
  });
  on(slider, 'input', () => {
    state.auto = false;
    state.reveal = reveal = Number(slider.value);
    update();
  });
  on(canvas, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
    parallax = 0;
  });
  on(canvas, 'pointermove', (e) => {
    if (drag) {
      state.auto = false;
      goal[0] = clamp(drag.yaw + (e.clientX - drag.x) * 0.009, -1.42, 1.42);
      goal[1] = clamp(drag.pitch + (e.clientY - drag.y) * 0.003, -0.29, 0.29);
    } else if (!motion.matches && state.auto && e.pointerType === 'mouse') {
      parallax = (e.offsetX / canvas.clientWidth - 0.5) * 0.14;
    }
    schedule();
  });
  on(canvas, 'lostpointercapture', () => {
    drag = null;
  });
  on(canvas, 'pointerleave', () => {
    parallax = 0;
    schedule();
  });
  on(canvas, 'keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', '+', '=', '-', 'Home'].includes(e.key)) return;
    e.preventDefault();
    state.auto = false;
    if (e.key === 'Home') return returnToChapter();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      goal[0] = clamp(goal[0] + (e.key === 'ArrowLeft' ? -0.16 : 0.16), -1.42, 1.42);
    else if (e.key.startsWith('Arrow'))
      goal[1] = clamp(goal[1] + (e.key === 'ArrowUp' ? -0.065 : 0.065), -0.29, 0.29);
    else goal[2] = clamp(goal[2] + (e.key === '-' ? 0.3 : -0.3), 2.3, 8);
    schedule();
  });
  if (explore)
    on(explore, 'click', (e) => {
      if (!loaded) return;
      e.preventDefault();
      setView('anatomy');
      canvas.focus({ preventScroll: true });
      if (innerWidth < 900)
        root.scrollIntoView({ block: 'center', behavior: motion.matches ? 'instant' : 'smooth' });
    });
  on(window, 'aethera-theme-change', (e) => {
    state.dark = e.detail.theme === 'dark';
    schedule();
  });
  on(motion, 'change', () => {
    state.paused = userPause || motion.matches;
    motionOptions();
    schedule();
  });
  on(document, 'visibilitychange', schedule);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  function fallback() {
    loaded = false;
    ui.hidden = true;
    canvas.removeAttribute('tabindex');
    root.dataset.status = 'fallback';
    renderer?.dispose();
    renderer = null;
    state.detail = '';
    state.selected = '';
    delete root.dataset.staticDetail;
    update();
  }
  on(canvas, 'webglcontextlost', fallback);
  async function start() {
    try {
      const [made, bytes, airflow] = await Promise.all([
        createRenderer(canvas),
        load('respiratory.glb'),
        load('airflow.json'),
      ]);
      renderer = made;
      if (disposed) return renderer.dispose();
      routes = airflow.paths;
      if (!routes?.length) throw Error('Missing airflow');
      asset = await renderer.add(bytes, routes);
      if (pins.some((pin) => !asset.anchors[pin.dataset.pin])) throw Error('Incomplete model');
      loaded = true;
      canvas.tabIndex = 0;
      ui.hidden = false;
      root.dataset.status = 'ready';
      resize();
      update();
    } catch {
      fallback();
    }
  }
  const visible = new IntersectionObserver(([entry]) => {
    live = entry.isIntersecting;
    if (live && !root.dataset.status) {
      root.dataset.status = 'loading';
      start();
    }
    if (live) {
      previous = performance.now();
      schedule();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  visible.observe(root);
  on(window, 'pagehide', (event) => {
    if (event.persisted) return;
    disposed = true;
    controller.abort();
    visible.disconnect();
    observer.disconnect();
    cancelAnimationFrame(frame);
    renderer?.dispose();
  });
  returnToChapter();
  return {
    show(index, force = false) {
      if (drag && !force) return;
      if (index !== chapter || force) {
        chapter = index;
        returnToChapter();
      }
    },
  };
}
