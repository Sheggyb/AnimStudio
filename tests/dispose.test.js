// Switching characters frees the old one's graphics memory, but not what the new one shares.
import * as THREE from 'three';
import { assert } from './helpers.js';
import { disposeModel, disposeResources, modelResources } from '../src/io/dispose.js';

const freed = new Set();
const watch = (r) => (r.addEventListener('dispose', () => freed.add(r)), r);

function character(geo, mat) {
  const root = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(new THREE.Skeleton([new THREE.Bone()]));
  root.add(mesh);
  return { root, parts: [{ mesh, material: mat }] };
}

export function oldCharacterIsFreed() {
  freed.clear();
  const map = watch(new THREE.Texture()),
    normalMap = watch(new THREE.Texture());
  const mat = watch(new THREE.MeshStandardMaterial({ map, normalMap }));
  const old = character(watch(new THREE.BufferGeometry()), mat);
  // In the Weights view the mesh wears another material: its own must still go.
  old.parts[0].mesh.material = new THREE.MeshBasicMaterial();
  let bones = false;
  old.parts[0].mesh.skeleton.dispose = () => (bones = true);
  disposeModel(old);
  assert(freed.size === 4 && bones, `geometry, material, both textures and the skeleton (${freed.size})`);
}

export function sharedPartsStay() {
  freed.clear();
  const map = watch(new THREE.Texture());
  const mat = watch(new THREE.MeshStandardMaterial({ map }));
  const geo = watch(new THREE.BufferGeometry());
  const old = character(geo, mat);
  const rebuilt = character(geo, mat); // the same mesh with a new skeleton
  assert(modelResources(rebuilt).has(map), 'textures are found');
  disposeResources(modelResources(old), modelResources(rebuilt));
  assert(freed.size === 0, 'nothing the rebuilt character uses is freed');
}

export function meshSwappedInsideTheModelIsFreed() {
  freed.clear();
  const map = watch(new THREE.Texture());
  const mat = watch(new THREE.MeshStandardMaterial({ map }));
  const model = character(watch(new THREE.BufferGeometry()), mat);
  const before = modelResources(model);
  // Refitting a skeleton replaces the mesh under the same root.
  const next = character(watch(new THREE.BufferGeometry()), mat);
  model.root.clear();
  model.root.add(...next.root.children);
  disposeResources(before, modelResources(model));
  assert(freed.size === 1 && !freed.has(map) && !freed.has(mat), 'only the old geometry goes; the textures stay');
}
