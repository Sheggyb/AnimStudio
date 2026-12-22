// Vertex colours of the Weights view. They sit on the mesh only while the view is on: the model's
// own colours come back afterwards, and exports and rebuilt skeletons never get the weight colours.
const shown = new WeakMap(); // geometry -> { own: the model's colours (or null), weights }

/** Put a weight colour attribute on a geometry, remembering the model's own colours. */
export function showWeightColors(geometry, weights) {
  const own = shown.has(geometry) ? shown.get(geometry).own : geometry.attributes.color || null;
  shown.set(geometry, { own, weights });
  geometry.setAttribute('color', weights);
}

/** Give a geometry its own colours back. Returns a function that shows the weights again. */
export function hideWeightColors(geometry) {
  const s = shown.get(geometry);
  if (!s) return () => {};
  shown.delete(geometry);
  if (s.own) geometry.setAttribute('color', s.own);
  else geometry.deleteAttribute('color');
  return () => showWeightColors(geometry, s.weights);
}
