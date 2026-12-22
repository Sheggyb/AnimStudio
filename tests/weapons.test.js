// Weapons, undo and the layer AI keys go on, run through the real app state (no browser needed).
import * as THREE from 'three';
import { assert, near, tPoseCharacter } from './helpers.js';
import { makeClip, makeLayer, clipKeyCount } from '../src/core/clip.js';
import { findLayer, pickLayer, keyHidden, keyBone } from '../src/core/keying.js';
import { makeBuiltinProp } from '../src/io/propshapes.js';

globalThis.window ??= {};
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { app } = await import('../src/app/state.js');
const { attachProp, updateProp, removeProp, moveProp, previewProp, commitPreview } = await import('../src/app/props.js');
const { makeWeaponClip, holdInClip } = await import('../src/app/weaponanim.js');
const { keyWeaponPoses } = await import('../src/app/weaponik.js');

function character(fps = 30) {
  const { rig, mesh } = tPoseCharacter();
  let root = rig.bones[0];
  while (root.parent) root = root.parent;
  root.updateMatrixWorld(true);
  const clip = makeClip('Walk', 1);
  app.settings.fps = fps;
  app.setModel({ name: 'hero.glb', rig, root, mesh }, [clip]);
  app.history.clear();
  return rig;
}

/** What the viewport's PropView does for the solver: weapon objects that follow their socket. */
const propView = {
  live: new Map(),
  async sync() {
    this.live.clear();
    for (const p of app.project.props) {
      const obj = new THREE.Group();
      obj.matrixAutoUpdate = false;
      obj.add(makeBuiltinProp(p.source.slice(8), app.rig.height));
      this.live.set(p.id, { obj });
    }
  },
  update() {
    for (const p of app.project.props) {
      const e = new THREE.Euler(...p.rot.map((d) => (d * Math.PI) / 180));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3().setScalar(p.scale));
      const o = this.live.get(p.id).obj;
      o.matrix.multiplyMatrices(app.rig.bones[app.rig.byName.get(p.socket)].matrixWorld, m);
      o.matrixWorldNeedsUpdate = true;
    }
  },
};
const undos = () => app.history.undoStack.length;
const rejects = async (fn, re) => {
  let err = null;
  try {
    await fn();
  } catch (e) {
    err = e;
  }
  assert(err && re.test(err.message), `refused: ${err?.message}`);
};

export async function weaponClipsKeepTheirSpeedAtAnyFrameRate() {
  const times = {};
  for (const fps of [24, 30, 60]) {
    const rig = character(fps);
    await attachProp({ prop: 'rifle' });
    const { clip } = await makeWeaponClip('fire', { propView });
    near(clip.duration, 8 / 30, 1e-6, `fire lasts 8/30 s at ${fps} fps`);
    const L = clip.layers.find((l) => l.name === 'Weapon');
    times[fps] = [...L.tracks[rig.names[rig.ik['hand.R'].upper]].rot.times];
    assert(times[fps].length === 4, 'all four recoil keys');
    times[fps].forEach((t, i) => near(t, [0, 2, 4, 8][i] / 30, 1e-5, `key ${i} at ${fps} fps`));
  }
}

export async function oneWeaponAnimationIsOneUndo() {
  character();
  await attachProp({ prop: 'rifle' });
  const clips = app.clips,
    n = undos();
  await makeWeaponClip('aim', { propView });
  assert(undos() === n + 1 && app.clips.length === 2, 'one step for a new clip');
  app.undo();
  assert(app.clips === clips && app.clip.name === 'Walk', 'clip gone, back on Walk');
  app.redo();
  assert(app.clips.length === 2 && app.clips.some((c) => c.layers.some((l) => l.name === 'Weapon' && Object.keys(l.tracks).length)), 'redo brings all of it back');
  app.undo();
  await holdInClip(app.committedClip, { propView });
  assert(undos() === n + 1 && app.clip.layers.length === 2, 'one step for hold in clip');
  app.undo();
  assert(app.clip.layers.length === 1, 'layer gone');
}

export async function failedGroupLeavesNothingBehind() {
  character();
  const clips = app.clips;
  await rejects(() => app.group('Broken', async () => {
    app.addClip(makeClip('Half', 1));
    throw new Error('boom');
  }), /boom/);
  assert(app.clips === clips && undos() === 0 && !app.history.canRedo, 'taken back, nothing to undo or redo');
}

export async function weaponChangesCanBeUndone() {
  character();
  const p = await attachProp({ prop: 'rifle' });
  app.undo();
  assert(app.project.props.length === 0, 'attach undone');
  app.redo();
  await attachProp({ prop: 'pistol', socket: 'Weapon_L' });
  let n = undos();
  moveProp(p.id, 'Weapon_L');
  assert(undos() === n + 1 && app.project.props.length === 1 && app.project.props[0].socket === 'Weapon_L', 'moved, replacing the pistol, in one step');
  app.undo();
  assert(app.project.props.length === 2 && app.project.props.find((x) => x.id === p.id).socket === 'Weapon_R', 'both back');
  // A drag: many previews, one undo step.
  n = undos();
  for (let i = 1; i <= 5; i++) previewProp(p.id, { pos: [i, 0, 0] });
  commitPreview(p.id);
  assert(undos() === n + 1 && app.project.props.find((x) => x.id === p.id).pos[0] === 5, 'dragged');
  app.undo();
  assert(app.project.props.find((x) => x.id === p.id).pos[0] === p.pos[0], 'drag undone');
  // A click on the arrows without moving, or an unchanged value, adds nothing.
  n = undos();
  commitPreview(p.id);
  updateProp(p.id, { scale: 1 });
  assert(undos() === n, 'no empty steps');
  // Undo in the middle of a drag wins.
  updateProp(p.id, { scale: 2 });
  previewProp(p.id, { scale: 3 });
  app.undo();
  commitPreview(p.id);
  assert(app.project.props.find((x) => x.id === p.id).scale === 1 && undos() === n, 'interrupted drag is dropped');
  removeProp('all');
  app.undo();
  assert(app.project.props.length === 2, 'remove undone');
}

export function keysGoOnTheLayerAskedFor() {
  const rig = character();
  const c = makeClip('Two', 1);
  const W = makeLayer('Weapon', 'override');
  const hand = rig.names[rig.ik['hand.R'].end],
    foot = rig.names[rig.ik['foot.R'].end];
  W.mask = [hand];
  c.layers.push(W);
  assert(findLayer(c, 'weapon') === 1 && pickLayer(c, W.id) === 1, 'by name (any case) or id');
  assert(pickLayer(c, null, W.id) === 1 && pickLayer(c, null, 'layer of another clip') === 0, 'active layer, else the first');
  let msg = '';
  try {
    pickLayer(c, 'Wepon');
  } catch (e) {
    msg = e.message;
  }
  assert(/no layer "Wepon"/.test(msg) && /"Weapon"/.test(msg), `a typo is refused: ${msg}`);
  assert(keyHidden(c, 1, foot)?.masked && !keyHidden(c, 1, hand), 'outside the mask');
  assert(!keyHidden(c, 0, hand), 'an empty layer above hides nothing');
  const i = rig.byName.get(hand);
  keyBone(c, 1, hand, 0, rig.rest[i], rig.rest[i], { rot: true, pos: false, scl: false });
  assert(/Weapon/.test(keyHidden(c, 0, hand)?.reason), 'covered by the layer above');
  W.mute = true;
  assert(!keyHidden(c, 0, hand) && findLayer(c, 'Weapon') === 1, 'a muted layer hides nothing');
  msg = '';
  try {
    pickLayer(c, 'Weapon');
  } catch (e) {
    msg = e.message;
  }
  assert(/muted/.test(msg), 'no keys on a muted layer');
}

export async function weaponPoseLayerAndLength() {
  character();
  await attachProp({ prop: 'pistol' });
  const c = app.committedClip;
  const pose = (frame) => ({ frame, grip: [-0.1, 0, 0.3] });
  await rejects(() => keyWeaponPoses(c, [pose(0)], { propView, layer: 'Arms' }), /no layer "Arms"/);
  assert(app.committedClip === c && clipKeyCount(c) === 0, 'the base animation is untouched');
  const r = await keyWeaponPoses(c, [pose(0), pose(45)], { propView, support: false, extend: true });
  near(app.committedClip.duration, 1.5, 1e-6, 'the clip grows to the last pose');
  assert(r.frames.join() === '0,45' && r.layer === 'Base', 'says what was keyed, and where');
}
