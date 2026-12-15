const stations = [
  // x, airflow, signal, ribbon width
  [-40, 207, 207, 68], [55, 190, 190, 63], [155, 128, 128, 56], [260, 115, 115, 46],
  [370, 161, 161, 51], [476, 199, 199, 53], [565, 189, 189, 39], [652, 152, 152, 24],
  [718, 134, 134, 12], [782, 130, 130, 5], [824, 132, 132, 7], [855, 134, 118, 8],
  [880, 136, 145, 8], [904, 139, 173, 9], [932, 142, 72, 12], [956, 145, 196, 11],
  [982, 147, 120, 10], [1012, 148, 151, 10], [1040, 148, 139, 12], [1084, 145, 154, 15],
  [1140, 138, 113, 22], [1204, 128, 151, 32], [1271, 124, 129, 44], [1360, 112, 127, 56],
];

const lanes = [-1, -.86, -.7, -.54, -.37, -.19, 0, .19, .37, .54, .7, .86, 1];
const restingMix = .23;
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const position = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;

function pathFor(lane, mix = restingMix, pointerX = 0, pointerY = 0, gathering = 0) {
  const points = stations.map(([x, air, signal, spread]) => {
    const reach = clamp(1 - Math.abs(x - pointerX) / 490);
    const gate = clamp(Math.abs(x - 782) / 125);
    const bend = pointerY * reach ** 2 * gate;
    const narrowing = 1 - gathering * .42 * clamp(1 - Math.abs(x - 782) / 730);
    return [x, air + (signal - air) * mix + lane * spread * narrowing + bend * (1 + lane * .17)];
  });
  let d = `M ${position(points[0][0], points[0][1])}`;
  for (let i = 1; i < points.length; i += 1) {
    const [lastX, lastY] = points[i - 2] ?? points[0];
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [nextX, nextY] = points[i + 1] ?? points[i];
    const handle = (x1 - x0) / 3;
    const incoming = (y1 - lastY) / (x1 - lastX);
    const outgoing = (nextY - y0) / (nextX - x0);
    d += ` C ${position(x0 + handle, y0 + incoming * handle)} ${position(x1 - handle, y1 - outgoing * handle)} ${position(x1, y1)}`;
  }
  return d;
}

export function renderBreath() {
  const ribbon = lanes.map((lane, index) => {
    const style = lane === 0 ? 'breath-core' : 'breath-line';
    const detail = index % 2 && lane !== 0 ? ' breath-detail' : '';
    return `<path data-lane="${lane}" class="${style}${detail}" d="${pathFor(lane)}"/>`;
  }).join('');
  return `<svg id="breath-art" class="breath-art" viewBox="0 0 1320 274" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="breath-ink" gradientUnits="userSpaceOnUse" x1="0" x2="1320"><stop stop-color="#53a1f1" stop-opacity=".25"/><stop offset=".25" stop-color="#76bbff"/><stop offset=".59" stop-color="#b3e9ff"/><stop offset=".79" stop-color="#7cdbff"/><stop offset="1" stop-color="#a6edff" stop-opacity=".4"/></linearGradient>
      <radialGradient id="breath-field"><stop stop-color="#388be3" stop-opacity=".46"/><stop offset="1" stop-color="#3175c6" stop-opacity="0"/></radialGradient>
      <pattern id="breath-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" stroke="#80b6ed" stroke-opacity=".22"/></pattern>
    </defs>
    <ellipse cx="782" cy="130" rx="540" ry="160" fill="url(#breath-field)"/>
    <rect x="782" y="4" width="538" height="252" fill="url(#breath-grid)"/>
    <path d="M0 130H1320 M782 3V256" stroke="#a1d4ff" stroke-opacity=".42" stroke-dasharray="2 7"/>
    <g class="breath-gate">
      <rect x="738" y="65" width="88" height="130" rx="18" fill="#143b6d" fill-opacity=".85" stroke="#77befa" stroke-opacity=".74"/>
      <rect x="755" y="87" width="54" height="86" rx="11" stroke="#91d4ff" stroke-opacity=".6"/>
      <path d="M752 54v11m15-11v11m15-11v11m15-11v11m15-11v11m-60 130v11m15-11v11m15-11v11m15-11v11m15-11v11" stroke="#77befa" stroke-opacity=".68"/>
      <path d="M770 115h24m-24 30h24" stroke="#7cdbff" stroke-opacity=".46" stroke-dasharray="2 4"/>
    </g>
    <g stroke="url(#breath-ink)">${ribbon}
    <path class="breath-particles" data-lane="0.79" d="${pathFor(.79)}"/></g>
    <g class="breath-drift" fill="#bbebff" opacity=".55">
      <circle cx="142" cy="156" r="2"/><circle cx="218" cy="115" r="1.8"/><circle cx="344" cy="165" r="1.6"/>
      <circle cx="482" cy="178" r="2"/><circle cx="600" cy="174" r="1.6"/><circle cx="704" cy="141" r="1.5"/>
    </g>
    <path data-breath-sweep data-lane="0" class="breath-sweep" pathLength="100" d="${pathFor(0)}" opacity="0"/>
    <circle class="breath-node" cx="782" cy="130" r="5.5" fill="#143b6d" stroke="#dcf6ff" stroke-width="2"/>
    <circle data-breath-pulse cx="782" cy="130" r="9" stroke="#b3e9ff" stroke-width="1.5" opacity="0"/>
  </svg>`;
}

/** @param {HTMLElement} figure @param {MediaQueryList} reducedMotion */
export function activateBreath(figure, reducedMotion) {
  const trigger = figure.querySelector('button');
  const stage = figure.querySelector('[data-breath-stage]');
  const pulse = figure.querySelector('[data-breath-pulse]');
  const sweep = figure.querySelector('[data-breath-sweep]');
  const status = figure.querySelector('[data-breath-status]');
  const art = figure.querySelector('svg');
  if (!trigger || !stage || !pulse || !sweep || !status || !art || typeof requestAnimationFrame !== 'function') return;

  const paths = [...art.querySelectorAll('path[data-lane]')].map((path) => ({
    path, lane: Number(path.getAttribute('data-lane')), detail: path.classList.contains('breath-detail'),
  }));
  const compact = matchMedia('(max-width: 660px)');
  let frame = 0;
  let visible = true;
  let signal = false;
  let scrollMix = 0;
  let readScroll = true;
  let lastTime = 0;
  let pulseStart = -Infinity;
  let pointerX = 0;
  let pointerGoal = 0;
  let pointerTarget = 0;
  let bend = 0;
  let mix = restingMix;
  let gathering = 0;
  let hold;
  let skipTriggerClick = false;
  const hero = figure.closest('.hero');

  function draw() {
    for (const { path, lane, detail } of paths) {
      if (!detail || !compact.matches) path.setAttribute('d', pathFor(lane, mix, pointerX, bend, gathering));
    }
  }

  function schedule(continuing = false) {
    if (!frame && visible && !document.hidden && !reducedMotion.matches) {
      if (!continuing) lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    frame = 0;
    if (readScroll && hero) {
      const bounds = hero.getBoundingClientRect();
      scrollMix = .45 * clamp(-bounds.top / (bounds.height * .66));
      readScroll = false;
    }
    const target = signal || hold ? 1 : restingMix + scrollMix;
    const gatheringTarget = hold ? 1 : 0;
    const previousMix = mix;
    const previousBend = bend;
    const previousX = pointerX;
    const previousGathering = gathering;
    const smoothing = 1 - Math.exp(-Math.max(0, now - lastTime) / 135);
    lastTime = now;
    pointerX += (pointerGoal - pointerX) * smoothing;
    bend += (pointerTarget - bend) * smoothing;
    mix += (target - mix) * smoothing;
    gathering += (gatheringTarget - gathering) * smoothing;
    const anchorMoving = Math.abs(pointerGoal - pointerX) > 1 && Math.abs(bend) > .25;
    const changing = anchorMoving || Math.abs(pointerTarget - bend) > .25 ||
      Math.abs(target - mix) > .003 || Math.abs(gatheringTarget - gathering) > .003;
    if (!changing) {
      bend = pointerTarget;
      pointerX = pointerGoal;
      mix = target;
      gathering = gatheringTarget;
    }
    if (mix !== previousMix || bend !== previousBend || gathering !== previousGathering ||
        (bend !== 0 && pointerX !== previousX)) draw();
    const transit = clamp((now - pulseStart) / 1120);
    const wave = clamp((now - pulseStart - 460) / 660);
    pulse.setAttribute('r', String(10 + 60 * (1 - (1 - wave) ** 2)));
    pulse.setAttribute('opacity', String(.8 * Math.min(wave * 7, 1) * (1 - wave) ** 2));
    sweep.setAttribute('stroke-dashoffset', String(12 - 112 * transit));
    sweep.setAttribute('opacity', (Math.sin(Math.PI * transit) ** 2).toFixed(3));
    if (changing || transit < 1) schedule(true);
  }

  function resetMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointerTarget = bend = 0;
    gathering = 0;
    hold = undefined;
    figure.removeAttribute('data-holding');
    pulseStart = -Infinity;
    pulse.setAttribute('opacity', '0');
    sweep.setAttribute('opacity', '0');
  }

  function updateSignal() {
    signal = !signal;
    trigger.setAttribute('aria-pressed', String(signal));
    figure.toggleAttribute('data-signal', signal);
    status.textContent = signal ? 'Pola sinyal konseptual ditampilkan.' : 'Aliran napas konseptual ditampilkan.';
    if (reducedMotion.matches) {
      mix = signal ? 1 : restingMix;
      draw();
      return;
    }
    pulseStart = performance.now();
    schedule();
  }

  function beginHold(event) {
    if (!event.isPrimary || event.button !== 0 || hold) return;
    const onTrigger = event.currentTarget === trigger;
    if (onTrigger) skipTriggerClick = false;
    hold = { id: event.pointerId, time: performance.now(), x: event.clientX, y: event.clientY, onTrigger };
    figure.setAttribute('data-holding', '');
    if (reducedMotion.matches) {
      mix = 1;
      gathering = 0;
      draw();
    } else {
      pulseStart = hold.time;
      schedule();
    }
  }

  function endHold(event, cancelled = false) {
    if (!hold || (event && hold.id !== event.pointerId)) return;
    const { time, onTrigger, x, y } = hold;
    const long = performance.now() - time >= 280;
    const stageTap = !onTrigger && !long && !cancelled &&
      Math.hypot(event.clientX - x, event.clientY - y) < 12 && stage.contains(event.target);
    hold = undefined;
    figure.removeAttribute('data-holding');
    if (onTrigger) skipTriggerClick = long || cancelled;
    else if (stageTap) updateSignal();
    if (reducedMotion.matches) {
      mix = signal ? 1 : restingMix;
      draw();
    } else {
      if (!stageTap) pulseStart = -Infinity;
      if (long || onTrigger) pointerTarget = 0;
      schedule();
    }
  }

  trigger.hidden = false;
  figure.setAttribute('data-breath-ready', '');
  trigger.addEventListener('click', (event) => {
    if (event.detail === 0 || !skipTriggerClick) updateSignal();
    skipTriggerClick = false;
  });
  trigger.addEventListener('pointerdown', beginHold);
  stage.addEventListener('pointerdown', beginHold);
  window.addEventListener('pointerup', (event) => endHold(event), { passive: true });
  window.addEventListener('pointercancel', (event) => endHold(event, true), { passive: true });
  window.addEventListener('blur', () => endHold(undefined, true));

  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const bounds = stage.getBoundingClientRect();
    pointerGoal = clamp((event.clientX - bounds.left) / bounds.width) * 1320;
    pointerTarget = clamp((event.clientY - bounds.top) / bounds.height - .5, -.5, .5) * 74;
    schedule();
  }, { passive: true });
  stage.addEventListener('pointerleave', () => { pointerTarget = 0; schedule(); });
  window.addEventListener('scroll', () => {
    readScroll = true;
    schedule();
  }, { passive: true });
  compact.addEventListener('change', draw);
  document.addEventListener('visibilitychange', () => {
    figure.toggleAttribute('data-breath-visible', visible && !document.hidden);
    if (document.hidden) resetMotion();
    else schedule();
  });
  reducedMotion.addEventListener('change', () => {
    resetMotion();
    mix = signal ? 1 : restingMix;
    draw();
    readScroll = true;
    schedule();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      figure.toggleAttribute('data-breath-visible', visible && !document.hidden);
      if (visible) {
        draw();
        readScroll = true;
        schedule();
      } else {
        resetMotion();
      }
    }).observe(figure);
  }
}
