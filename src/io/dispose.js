// Freeing graphics memory. three.js keeps geometry, textures and shaders on the GPU until they are
// disposed, even when nothing uses them any more. Disposing is always safe: something still in use
// is simply uploaded again the next time it is drawn.

/** Everything under `root` (and in extra materials) that holds graphics memory. */
export function gpuResources(root, materials = []) {
  const out = new Set();
  const addMaterial = (m) => {
    if (!m || out.has(m)) return;
    out.add(m);
    for (const v of Object.values(m)) if (v?.isTexture) out.add(v);
  };
  root?.traverse((o) => {
    if (o.geometry) out.add(o.geometry);
    if (o.skeleton) out.add(o.skeleton);
    [].concat(o.material || []).forEach(addMaterial);
  });
  materials.flat().forEach(addMaterial);
  return out;
}

/** Free resources, except those in `keep`. */
export function disposeResources(resources, keep = null) {
  for (const r of resources) if (!keep?.has(r)) r.dispose?.();
}

/** Free everything in a tree. */
export const disposeTree = (root) => disposeResources(gpuResources(root));

/** What a character holds, including materials its meshes are not wearing right now (Weights view). */
export const modelResources = (model) => gpuResources(model.root, (model.parts || []).map((p) => p.material));

export const disposeModel = (model) => disposeResources(modelResources(model));
