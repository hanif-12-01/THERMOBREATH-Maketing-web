export const HERO_STATES = [
  'idle',
  'exploring',
  'transforming',
  'signal',
  'reforming',
  'reducedMotion',
  'fallback',
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function selectQualityProfile({ width = 1280, hardwareConcurrency = 4 } = {}) {
  if (width >= 1100 && hardwareConcurrency >= 4) {
    return { tier: 'high', particleCount: 2400, glassNodes: 28, bondCount: 210, maxDpr: 2 };
  }
  if (width >= 720) {
    return { tier: 'medium', particleCount: 1350, glassNodes: 20, bondCount: 140, maxDpr: 1.75 };
  }
  return { tier: 'low', particleCount: 720, glassNodes: 14, bondCount: 85, maxDpr: 1.5 };
}

export function stageInfoFor(morph, phase) {
  if (phase === 'reducedMotion') {
    return {
      code: 'STAGE A · STATIS',
      text: 'Visualisasi konseptual dunia molekuler dan respons sensor (mode gerak dikurangi).',
    };
  }
  if (phase === 'fallback') {
    return {
      code: 'STAGE A · FALLBACK',
      text: 'Visualisasi konseptual dunia molekuler dan respons sensor (tampilan kompatibilitas).',
    };
  }
  if (phase === 'reforming' && morph > 0.05) {
    return {
      code: 'STAGE D · THE DISCOVERY',
      text: 'Mengembalikan molekul ke kondisi inti konseptual.',
    };
  }
  if (morph >= 0.62 || phase === 'signal') {
    return {
      code: 'STAGE C · THE SIGNAL',
      text: 'Dari respons sensor menuju kurva sinyal informasi digital konseptual.',
    };
  }
  if (morph >= 0.16 || phase === 'transforming') {
    return {
      code: 'STAGE B · THE RESPONSE',
      text: 'Partikel senyawa abstrak mengarah ke permukaan respons sensor konseptual.',
    };
  }
  return {
    code: 'STAGE A · THE INVISIBLE',
    text: 'Visualisasi konseptual dunia molekuler dan respons sensor.',
  };
}

export function createInitialHeroState({ reducedMotion = false, isFallback = false } = {}) {
  const phase = isFallback ? 'fallback' : reducedMotion ? 'reducedMotion' : 'idle';
  return {
    phase,
    isFallback,
    reducedMotion,
    paused: false,
    signalLocked: false,
    holding: false,
    morph: 0,
    goalMorph: 0,
    rotX: 0,
    rotY: 0,
    velX: 0,
    velY: 0,
    pointerX: 0,
    pointerY: 0,
    pointerGoalX: 0,
    pointerGoalY: 0,
    pointerStrength: 0,
    pointerActive: false,
    scrollMix: 0,
  };
}

export function transitionHeroState(state, action, payload = {}) {
  switch (action) {
    case 'fallback':
      return { ...state, isFallback: true, phase: 'fallback', holding: false };

    case 'reducedMotion': {
      const enabled = Boolean(payload);
      return {
        ...state,
        reducedMotion: enabled,
        phase: state.isFallback ? 'fallback' : enabled ? 'reducedMotion' : (state.signalLocked ? 'signal' : 'idle'),
        velX: 0,
        velY: 0,
      };
    }

    case 'transform': {
      const activating = !(state.signalLocked || state.goalMorph > 0.5);
      const nextPhase = activating
        ? (state.reducedMotion || state.isFallback ? 'signal' : 'transforming')
        : (state.reducedMotion || state.isFallback ? (state.isFallback ? 'fallback' : 'reducedMotion') : 'reforming');
      return {
        ...state,
        signalLocked: activating,
        goalMorph: activating ? 1 : 0,
        morph: state.reducedMotion ? (activating ? 1 : 0) : state.morph,
        phase: nextPhase,
      };
    }

    case 'holdStart':
      return {
        ...state,
        holding: true,
        goalMorph: 1,
        phase: state.reducedMotion || state.isFallback ? 'signal' : 'transforming',
      };

    case 'holdEnd': {
      const keepSignal = state.signalLocked;
      return {
        ...state,
        holding: false,
        goalMorph: keepSignal ? 1 : 0,
        phase: keepSignal
          ? 'signal'
          : (state.reducedMotion ? 'reducedMotion' : state.isFallback ? 'fallback' : 'reforming'),
      };
    }

    case 'reset':
      return {
        ...state,
        signalLocked: false,
        holding: false,
        goalMorph: 0,
        morph: state.reducedMotion ? 0 : state.morph,
        rotX: 0,
        rotY: 0,
        velX: 0,
        velY: 0,
        pointerGoalX: 0,
        pointerGoalY: 0,
        pointerActive: false,
        phase: state.isFallback
          ? 'fallback'
          : state.reducedMotion
            ? 'reducedMotion'
            : (state.morph > 0.04 ? 'reforming' : 'idle'),
      };

    case 'pause':
      return { ...state, paused: true };

    case 'resume':
      return { ...state, paused: false };

    case 'pointer':
      return {
        ...state,
        pointerGoalX: clamp(payload.x ?? 0, -1, 1),
        pointerGoalY: clamp(payload.y ?? 0, -1, 1),
        pointerActive: true,
        phase: state.phase === 'idle' ? 'exploring' : state.phase,
      };

    case 'pointerLeave':
      return {
        ...state,
        pointerGoalX: 0,
        pointerGoalY: 0,
        pointerActive: false,
        phase: state.phase === 'exploring' ? 'idle' : state.phase,
      };

    case 'drag': {
      const dx = Number(payload.dx) || 0;
      const dy = Number(payload.dy) || 0;
      return {
        ...state,
        rotY: state.rotY + dx * 0.0065,
        rotX: clamp(state.rotX + dy * 0.0045, -0.78, 0.78),
        velY: clamp(dx * 0.012, -0.18, 0.18),
        velX: clamp(dy * 0.008, -0.12, 0.12),
        phase: state.phase === 'idle' ? 'exploring' : state.phase,
      };
    }

    case 'scroll':
      return {
        ...state,
        scrollMix: clamp(Number(payload) || 0, 0, 1),
      };

    case 'tick': {
      const dt = clamp(Number(payload) || 0, 0, 0.05);
      if (state.paused || state.reducedMotion) return state;

      // Morph timeline
      let morph = state.morph;
      const diff = state.goalMorph - morph;
      if (Math.abs(diff) > 0.001) {
        const rate = diff > 0 ? 0.56 : 0.74;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * rate);
        morph = clamp(morph + step, 0, 1);
      } else {
        morph = state.goalMorph;
      }

      // Pointer & zero-drift damping
      const pSmooth = 1 - Math.exp(-dt * 8.5);
      const pointerX = state.pointerX + (state.pointerGoalX - state.pointerX) * pSmooth;
      const pointerY = state.pointerY + (state.pointerGoalY - state.pointerY) * pSmooth;
      const targetStrength = state.pointerActive ? 1 : 0;
      const pointerStrength = state.pointerStrength + (targetStrength - state.pointerStrength) * pSmooth;

      // Inertia damping on rotation
      const decay = Math.exp(-dt * 4.2);
      const rotY = state.rotY + state.velY * dt * 14;
      const rotX = clamp(state.rotX + state.velX * dt * 14, -0.78, 0.78);
      const velX = Math.abs(state.velX) < 0.0005 ? 0 : state.velX * decay;
      const velY = Math.abs(state.velY) < 0.0005 ? 0 : state.velY * decay;

      let phase = state.phase;
      if (!state.isFallback) {
        if (state.goalMorph > 0.5) {
          phase = morph >= 0.96 ? 'signal' : 'transforming';
        } else if (phase === 'reforming' || morph > 0.03) {
          phase = morph <= 0.03 ? (state.pointerActive ? 'exploring' : 'idle') : 'reforming';
        } else if (state.pointerActive || Math.abs(velX) > 0.005 || Math.abs(velY) > 0.005) {
          phase = 'exploring';
        } else {
          phase = 'idle';
        }
      }

      return {
        ...state,
        morph,
        rotX,
        rotY,
        velX,
        velY,
        pointerX,
        pointerY,
        pointerStrength,
        phase,
      };
    }

    default:
      return state;
  }
}
