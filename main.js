// Mesa Nights · hello mixed reality — tiny WebXR starter (three.js, no build step)
import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';

const overlay = document.getElementById('overlay');
const enterBtn = document.getElementById('enter');
const statusEl = document.getElementById('status');
const setStatus = (t) => { statusEl.textContent = t; };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0); // transparent so passthrough shows in AR
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 50);
const VR_BG = new THREE.Color(0x120a24);

// everything is unlit (MeshBasicMaterial), so no lights are needed

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Mesa Nights panel (drawn on a canvas, no image assets) ----------
function makeLogoTexture() {
  // Designed for Quest 2 grayscale passthrough: near-black card, near-white text,
  // bold shapes and a thick bright border so it reads by luminance, not color.
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  const card = () => {
    const r = 44;
    g.beginPath();
    g.moveTo(r, 0); g.lineTo(W - r, 0); g.quadraticCurveTo(W, 0, W, r);
    g.lineTo(W, H - r); g.quadraticCurveTo(W, H, W - r, H);
    g.lineTo(r, H); g.quadraticCurveTo(0, H, 0, H - r);
    g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
    g.closePath();
  };
  card();
  g.clip();

  // very dark desert-night background (deep indigo reads as near-black in grayscale)
  g.fillStyle = '#0b0618';
  g.fillRect(0, 0, W, H);

  // stars: a few bold dots
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 26; i++) {
    g.beginPath();
    g.arc(40 + rnd() * (W - 80), 30 + rnd() * 90, 2.5 + rnd() * 2, 0, Math.PI * 2);
    g.fill();
  }

  // big sunset disc (warm orange, bright in luminance) with a light ring
  g.fillStyle = '#ffb15a';
  g.beginPath();
  g.arc(W / 2, 470, 150, Math.PI, 0);
  g.fill();
  g.strokeStyle = '#ffe3b8';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(W / 2, 470, 150, Math.PI, 0);
  g.stroke();

  // mesas: solid black silhouettes with a bright rim line
  const mesa = () => {
    g.beginPath();
    g.moveTo(0, 470);
    g.lineTo(120, 470); g.lineTo(160, 405); g.lineTo(330, 405); g.lineTo(365, 470);
    g.lineTo(660, 470); g.lineTo(700, 425); g.lineTo(880, 425); g.lineTo(915, 470);
    g.lineTo(W, 470);
  };
  mesa();
  g.lineTo(W, H); g.lineTo(0, H); g.closePath();
  g.fillStyle = '#000000';
  g.fill();
  mesa();
  g.strokeStyle = '#ffd9a8';
  g.lineWidth = 6;
  g.stroke();

  // title: big, heavy, near-white with dark outline
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = '900 150px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  // shrink to fit inside the border with padding, whatever font the device has
  const size = Math.floor(150 * Math.min(1, 880 / g.measureText('MESA NIGHTS').width));
  g.font = '900 ' + size + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  g.lineWidth = 16;
  g.strokeStyle = '#000000';
  g.strokeText('MESA NIGHTS', W / 2, 200);
  g.fillStyle = '#ffffff';
  g.fillText('MESA NIGHTS', W / 2, 200);

  g.font = '800 44px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  g.lineWidth = 10;
  g.strokeText('P R O D U C T I O N S', W / 2, 312);
  g.fillStyle = '#ffe3b8';
  g.fillText('P R O D U C T I O N S', W / 2, 312);

  // thick bright border
  card();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 20;
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

const PANEL_W = 0.8, PANEL_H = 0.4;
const panelMat = new THREE.MeshBasicMaterial({ map: makeLogoTexture(), transparent: true, side: THREE.DoubleSide });
const panel = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), panelMat);
panel.visible = false;
scene.add(panel);

// invisible, slightly bigger hit box so grabbing is forgiving
const grabBox = new THREE.Mesh(
  new THREE.BoxGeometry(PANEL_W + 0.1, PANEL_H + 0.1, 0.12),
  new THREE.MeshBasicMaterial({ visible: false })
);
panel.add(grabBox);

// hint label floating under the panel before it's placed / while aiming
function makeHintTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 1024, 128);
  g.font = '800 54px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText(text, 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const hint = new THREE.Mesh(
  new THREE.PlaneGeometry(0.8, 0.1),
  new THREE.MeshBasicMaterial({ map: makeHintTexture('point at a surface · trigger or pinch to place'), transparent: true })
);
scene.add(hint);

// ---------- reticle ----------
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.07, 0.095, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffffff })
);
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);

// ---------- input: controllers + hands ----------
const raycaster = new THREE.Raycaster();
const tmpM = new THREE.Matrix4();
const inputs = []; // one entry per index 0/1

function makeRay() {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.6 }));
  line.scale.z = 3;
  return line;
}

const handFactory = new XRHandModelFactory(); // default primitive spheres, no external assets

for (let i = 0; i < 2; i++) {
  const controller = renderer.xr.getController(i);
  const grip = renderer.xr.getControllerGrip(i);
  const hand = renderer.xr.getHand(i);
  const entry = { index: i, controller, grip, hand, inputSource: null, isHand: false, ray: makeRay(), holding: null };
  controller.add(entry.ray);

  controller.addEventListener('connected', (e) => {
    entry.inputSource = e.data;
    entry.isHand = !!e.data.hand;
    entry.ray.visible = !entry.isHand;
  });
  controller.addEventListener('disconnected', () => {
    endHold(entry);
    entry.inputSource = null;
  });
  controller.addEventListener('selectstart', () => onSelectStart(entry));
  controller.addEventListener('selectend', () => onSelectEnd(entry));
  controller.addEventListener('squeezestart', () => { if (panelHitByRay(entry) || nearPanel(entry)) beginHold(entry); });
  controller.addEventListener('squeezeend', () => endHold(entry));

  hand.add(handFactory.createHandModel(hand, 'boxes'));

  scene.add(controller, grip, hand);
  inputs.push(entry);
}

const _p = new THREE.Vector3();
function setRayFromController(entry) {
  tmpM.identity().extractRotation(entry.controller.matrixWorld);
  raycaster.ray.origin.setFromMatrixPosition(entry.controller.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tmpM);
}

function panelHitByRay(entry) {
  if (!panel.visible || entry.isHand) return false;
  setRayFromController(entry);
  return raycaster.intersectObject(grabBox, false).length > 0;
}

// hand pinch point = midpoint of thumb tip and index tip; controllers = grip position
function pointerPosition(entry, out) {
  if (entry.isHand) {
    const t = entry.hand.joints['thumb-tip'];
    const x = entry.hand.joints['index-finger-tip'];
    if (t && x && (t.visible || x.visible)) {
      t.getWorldPosition(out);
      x.getWorldPosition(_p);
      return out.add(_p).multiplyScalar(0.5);
    }
  }
  const src = entry.grip.visible || !entry.isHand ? entry.grip : entry.controller;
  return src.getWorldPosition(out);
}

function nearPanel(entry) {
  if (!panel.visible) return false;
  pointerPosition(entry, _p);
  return _p.distanceTo(panel.getWorldPosition(new THREE.Vector3())) < 0.3;
}

const holdPos = new THREE.Vector3();
function beginHold(entry) {
  if (!panel.visible || entry.holding) return;
  // only one hand holds at a time
  for (const o of inputs) if (o.holding) endHold(o);
  pointerPosition(entry, holdPos);
  panel.getWorldPosition(_p);
  entry.holding = { offset: _p.clone().sub(holdPos) };
}

function endHold(entry) { entry.holding = null; }

function onSelectStart(entry) {
  // 1) touching / pointing at the panel -> grab
  if (panel.visible && (panelHitByRay(entry) || (entry.isHand && nearPanel(entry)))) {
    beginHold(entry);
    return;
  }
  // 2) otherwise place above the reticle (or in front if no surface found)
  if (reticle.visible) {
    placePanel(new THREE.Vector3().setFromMatrixPosition(reticle.matrix));
  } else if (!hitTestSource) {
    placeInFront();
  }
}
function onSelectEnd(entry) { if (entry.holding) endHold(entry); }

const camPos = new THREE.Vector3();
function faceViewer(obj) {
  renderer.xr.getCamera().getWorldPosition(camPos);
  const dx = camPos.x - obj.position.x, dz = camPos.z - obj.position.z;
  obj.rotation.set(0, Math.atan2(dx, dz), 0);
}

function placePanel(hitPoint) {
  panel.visible = true;
  panel.position.copy(hitPoint);
  panel.position.y += 0.22; // float above the surface
  faceViewer(panel);
  hint.visible = false;
}

function placeInFront() {
  const cam = renderer.xr.getCamera();
  cam.getWorldPosition(camPos);
  const dir = new THREE.Vector3();
  cam.getWorldDirection(dir);
  dir.y = 0; dir.normalize();
  panel.visible = true;
  panel.position.copy(camPos).addScaledVector(dir, 1.2);
  panel.position.y = camPos.y - 0.1;
  faceViewer(panel);
  hint.visible = false;
}

// ---------- beat: synthesized 100 BPM kick + pad ----------
const BPM = 100;
const BEAT = 60 / BPM;
const audio = { ctx: null, startTime: 0, nextBeat: 0, beatCount: 0, timer: null, master: null };

function startAudio() {
  try {
    if (!audio.ctx) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audio.ctx = ctx;
      audio.master = ctx.createGain();
      audio.master.gain.value = 0.6;
      audio.master.connect(ctx.destination);

      // pad: soft detuned saws through a low-pass, slow swell
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      const padGain = ctx.createGain();
      padGain.gain.value = 0.06;
      filter.connect(padGain).connect(audio.master);
      [110, 164.81, 220, 261.63].forEach((f, k) => { // A minor
        const o = ctx.createOscillator();
        o.type = k % 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = f;
        o.detune.value = k * 4 - 6;
        o.connect(filter);
        o.start();
      });
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.1;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 250;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
    }
    audio.ctx.resume();
    audio.startTime = audio.ctx.currentTime + 0.1;
    audio.nextBeat = audio.startTime;
    audio.beatCount = 0;
    clearInterval(audio.timer);
    audio.timer = setInterval(scheduleBeats, 25);
  } catch (e) {
    console.warn('audio unavailable', e);
  }
}

function kick(t, accent) {
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(accent ? 0.9 : 0.6, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g).connect(audio.master);
  o.start(t);
  o.stop(t + 0.32);
}

function hat(t) {
  const ctx = audio.ctx;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = 6000;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 5000;
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(hp).connect(g).connect(audio.master);
  o.start(t);
  o.stop(t + 0.06);
}

function scheduleBeats() {
  const ctx = audio.ctx;
  if (!ctx) return;
  while (audio.nextBeat < ctx.currentTime + 0.12) {
    kick(audio.nextBeat, audio.beatCount % 4 === 0);
    hat(audio.nextBeat + BEAT / 2);
    audio.nextBeat += BEAT;
    audio.beatCount++;
  }
}

function stopAudio() {
  clearInterval(audio.timer);
  audio.timer = null;
  if (audio.ctx) audio.ctx.suspend();
}

// 0..1 pulse that peaks on each beat and decays
function beatPulse() {
  if (!audio.ctx || audio.ctx.state !== 'running') return 0;
  const t = audio.ctx.currentTime - audio.startTime;
  if (t < 0) return 0;
  const phase = (t % BEAT) / BEAT;
  return Math.pow(1 - phase, 3);
}

// ---------- session ----------
let hitTestSource = null;
let hitTestRequested = false;

async function enter(mode) {
  startAudio(); // must happen inside the user gesture
  enterBtn.disabled = true;
  try {
    const session = await navigator.xr.requestSession(mode, {
      optionalFeatures: ['hit-test', 'local-floor', 'hand-tracking', 'anchors'],
    });

    // local-floor if granted, otherwise plain local (origin at head height at start)
    let refType = 'local-floor';
    try { await session.requestReferenceSpace('local-floor'); } catch { refType = 'local'; }
    renderer.xr.setReferenceSpaceType(refType);

    hitTestSource = null;
    hitTestRequested = false;
    session.addEventListener('end', onSessionEnd);

    await renderer.xr.setSession(session);

    const blend = renderer.xr.getEnvironmentBlendMode();
    scene.background = blend === 'opaque' ? VR_BG : null; // VR: dark desert night sky; AR: passthrough

    overlay.classList.add('hidden');
    panel.visible = false;
    hint.visible = true;
    placeHintInFront();
  } catch (e) {
    console.error(e);
    setStatus('could not start: ' + (e && e.message ? e.message : e));
    stopAudio();
  } finally {
    enterBtn.disabled = false;
  }
}

let hintNeedsPlacement = false;
function placeHintInFront() {
  // done on the next frame, when the head pose is known (works for local and local-floor)
  hintNeedsPlacement = true;
}

const hintDir = new THREE.Vector3();
function placeHintNow() {
  const cam = renderer.xr.getCamera();
  cam.getWorldPosition(camPos);
  cam.getWorldDirection(hintDir);
  hintDir.y = 0;
  if (hintDir.lengthSq() < 1e-6) hintDir.set(0, 0, -1);
  hintDir.normalize();
  hint.position.copy(camPos).addScaledVector(hintDir, 1.2);
  hint.position.y = camPos.y - 0.35;
  faceViewer(hint);
  hintNeedsPlacement = false;
}

function onSessionEnd() {
  if (hitTestSource) { hitTestSource.cancel(); }
  hitTestSource = null;
  hitTestRequested = false;
  for (const e of inputs) endHold(e);
  reticle.visible = false;
  stopAudio();
  overlay.classList.remove('hidden');
}

async function setupHitTest(session) {
  hitTestRequested = true;
  try {
    const viewerSpace = await session.requestReferenceSpace('viewer');
    hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
    session.addEventListener('end', () => { hitTestRequested = false; }, { once: true });
  } catch (e) {
    console.warn('hit-test unavailable, placing in front instead', e);
    hitTestSource = null;
    hint.material.map = makeHintTexture('no surface detection · trigger or pinch to place in front');
    hint.material.needsUpdate = true;
  }
}

// ---------- button / support check ----------
async function checkSupport() {
  if (!('xr' in navigator)) {
    enterBtn.textContent = 'WebXR not available';
    setStatus('open this page in the Meta Quest Browser on your headset.');
    return;
  }
  let ar = false, vr = false;
  try { ar = await navigator.xr.isSessionSupported('immersive-ar'); } catch {}
  try { vr = await navigator.xr.isSessionSupported('immersive-vr'); } catch {}
  if (ar) {
    enterBtn.textContent = 'Enter AR';
    enterBtn.disabled = false;
    enterBtn.onclick = () => enter('immersive-ar');
  } else if (vr) {
    enterBtn.textContent = 'Enter VR';
    enterBtn.disabled = false;
    enterBtn.onclick = () => enter('immersive-vr');
    setStatus('mixed reality (passthrough) is not available here, so this runs in VR.');
  } else {
    enterBtn.textContent = 'WebXR not supported';
    setStatus('open this page in the Meta Quest Browser on your headset.');
  }
}
checkSupport();

// ---------- frame loop ----------
renderer.setAnimationLoop((time, frame) => {
  if (frame) {
    const session = frame.session;

    if (!hitTestRequested) setupHitTest(session);

    reticle.visible = false;
    if (hitTestSource) {
      const refSpace = renderer.xr.getReferenceSpace();
      const hits = frame.getHitTestResults(hitTestSource);
      if (hits.length > 0) {
        const pose = hits[0].getPose(refSpace);
        if (pose) {
          reticle.visible = true;
          reticle.matrix.fromArray(pose.transform.matrix);
        }
      }
    }

    if (hintNeedsPlacement) placeHintNow();

    // dragging
    for (const e of inputs) {
      if (e.holding) {
        pointerPosition(e, holdPos);
        panel.position.copy(holdPos).add(e.holding.offset);
      }
    }

    // beat pulse: gentle scale + brightness
    const p = beatPulse();
    if (panel.visible) {
      panel.scale.setScalar(1 + 0.06 * p);
      panelMat.color.setScalar(0.9 + 0.1 * p);
    }
  }
  renderer.render(scene, camera);
});
