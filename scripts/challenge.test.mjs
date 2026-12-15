import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMERA_LIMITS,
  CHALLENGE_VARIABLES,
  CHAPTERS,
  DISCLOSURE_TEXT,
  OVERVIEW_CAMERA,
  SUPPORTING_THESIS,
} from '../src/challenge/chapter-registry.mjs';
import { HOTSPOTS, getHotspotByCode, getHotspotById } from '../src/challenge/hotspots.mjs';
import {
  computeGuidedPose,
  createScienceWithinController,
  selectChallengeQuality,
} from '../src/challenge/camera-controller.mjs';

test('chapters, variables, and 7 hotspots satisfy content & safety contracts', () => {
  assert.equal(CHAPTERS.length, 5);
  assert.equal(CHALLENGE_VARIABLES.length, 4);
  assert.equal(HOTSPOTS.length, 7);
  assert.equal(SUPPORTING_THESIS, 'Sinyal napas layak diteliti.');
  assert(DISCLOSURE_TEXT.includes('anatomi pernapasan'));

  const codes = HOTSPOTS.map((h) => h.code).join('');
  assert.equal(codes, 'ABCDEFG');
  assert.equal(getHotspotByCode('F').sourceUrl, 'https://www.who.int/news-room/fact-sheets/detail/pneumonia');
  assert.equal(getHotspotByCode('G').ctaHref, '#thermobreath');

  for (const h of HOTSPOTS) {
    assert.equal(h.anchor3d.length, 3);
    assert.equal(h.svgAnchor.length, 2);
    assert.ok(h.cameraPreset.dist >= CAMERA_LIMITS.minDist && h.cameraPreset.dist <= CAMERA_LIMITS.maxDist);
  }
});

test('guided scroll progression is deterministic and 100% reversible with zero drift', () => {
  const ctrl = createScienceWithinController();
  const forwardMid = computeGuidedPose(0.5);
  assert.equal(forwardMid.activeChapter, 2);

  ctrl.setScrollProgress(0.25);
  const atCh2 = ctrl.getSnapshot().camera;
  ctrl.setScrollProgress(1.0);
  assert.equal(ctrl.getSnapshot().activeChapter, 4);

  // Reverse scroll back to 0.25 -> must match identically
  ctrl.setScrollProgress(0.25);
  const revCh2 = ctrl.getSnapshot().camera;
  assert.ok(Math.abs(revCh2.yaw - atCh2.yaw) < 1e-6);
  assert.ok(Math.abs(revCh2.dist - atCh2.dist) < 1e-6);

  ctrl.setScrollProgress(0);
  assert.equal(ctrl.getSnapshot().activeChapter, 0);
});

test('camera ownership arbitrates cleanly between guided scroll, manual drag, hotspots, and returnToGuided', () => {
  const ctrl = createScienceWithinController();
  assert.equal(ctrl.getSnapshot().interactionMode, 'guided');
  assert.equal(ctrl.getSnapshot().cameraOwner, 'guided');

  // Scroll advances to Chapter 2
  ctrl.setScrollProgress(0.5);
  assert.equal(ctrl.getSnapshot().activeChapter, 2);

  // Manual drag steals ownership and stops scroll from overwriting camera
  ctrl.startDrag();
  ctrl.dragBy(-40, 20);
  ctrl.endDrag();
  const manualCamBeforeScroll = ctrl.getSnapshot().camera;
  assert.equal(ctrl.getSnapshot().interactionMode, 'manual');
  assert.equal(ctrl.getSnapshot().cameraOwner, 'manual');

  ctrl.setScrollProgress(0.95);
  const manualCamAfterScroll = ctrl.getSnapshot().camera;
  assert.equal(manualCamAfterScroll.yaw, manualCamBeforeScroll.yaw);
  assert.equal(manualCamAfterScroll.dist, manualCamBeforeScroll.dist);

  // Hotspot selection transitions and rapid switch retargets without error
  let snap = ctrl.selectHotspot('G');
  assert.equal(snap.cameraOwner, 'hotspotTransition');
  assert.equal(snap.activeHotspotId, 'sensor-and-ai');
  ctrl.step(0.12);
  snap = ctrl.selectHotspot('C');
  assert.equal(snap.activeHotspotId, getHotspotByCode('C').id);
  for (let i = 0; i < 60; i += 1) ctrl.step(0.02);
  assert.equal(ctrl.getSnapshot().cameraOwner, 'manual');
  assert.equal(ctrl.getSnapshot().exploredCount, 2);

  // Return to guided smoothly realigns camera to current scrollProgress (0.95)
  snap = ctrl.returnToGuided();
  assert.equal(snap.interactionMode, 'guided');
  assert.equal(snap.cameraOwner, 'returningToGuided');
  for (let i = 0; i < 60; i += 1) ctrl.step(0.02);
  snap = ctrl.getSnapshot();
  assert.equal(snap.cameraOwner, 'guided');
  const expectedPose = computeGuidedPose(0.95);
  assert.ok(Math.abs(snap.camera.yaw - expectedPose.camera.yaw) < 1e-3);
});

test('theme switching preserves manual state, pause freezes time, reset & fallback behave safely', () => {
  const ctrl = createScienceWithinController({ theme: 'light' });
  ctrl.selectHotspot(getHotspotById('temp-humidity').id);
  for (let i = 0; i < 60; i += 1) ctrl.step(0.02);
  const before = ctrl.getSnapshot();

  ctrl.setTheme('dark');
  const after = ctrl.getSnapshot();
  assert.equal(after.theme, 'dark');
  assert.equal(after.activeHotspotId, before.activeHotspotId);
  assert.equal(after.interactionMode, before.interactionMode);
  assert.equal(after.camera.yaw, before.camera.yaw);

  // Pause stops animTime
  ctrl.togglePause(true);
  const t0 = ctrl.getSnapshot().animTime;
  ctrl.step(0.05);
  assert.equal(ctrl.getSnapshot().animTime, t0);
  ctrl.togglePause(false);

  // Reset restores OVERVIEW_CAMERA
  ctrl.resetCamera();
  for (let i = 0; i < 50; i += 1) ctrl.step(0.02);
  assert.ok(Math.abs(ctrl.getSnapshot().camera.yaw - OVERVIEW_CAMERA.yaw) < 1e-4);

  // Reduced motion + WebGL fallback
  const rm = createScienceWithinController({ reducedMotion: true });
  rm.selectHotspot('F');
  assert.equal(rm.getSnapshot().transitionStatus, 'idle');

  const fb = createScienceWithinController({ webglAvailable: false });
  assert.equal(fb.getSnapshot().cameraOwner, 'fallback');
  fb.selectHotspot('B');
  assert.equal(fb.getSnapshot().cameraOwner, 'fallback');
});

test('adaptive quality tier selects high/medium/low accurately', () => {
  assert.equal(selectChallengeQuality({ reducedMotion: true }).tier, 'low');
  assert.equal(selectChallengeQuality({ viewportWidth: 390 }).tier, 'low');
  assert.equal(selectChallengeQuality({ viewportWidth: 900, deviceMemory: 4 }).tier, 'medium');
  assert.equal(selectChallengeQuality({ viewportWidth: 1440, deviceMemory: 8 }).tier, 'high');
});
