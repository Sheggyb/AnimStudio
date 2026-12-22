// Rules for saving without losing work (no DOM, so they can be tested on their own).

/** A file name as the server stores it (server.cjs cleanName does the same). */
export const safeName = (name) =>
  String(name || '')
    .replace(/[^\w.\- ()]/g, '_')
    .replace(/^[.\s]+/, '')
    .trim();

const lower = (s) => s.toLowerCase(); // Windows and macOS treat "Hero" and "hero" as one file

/** `base`, or "base 2", "base 3"… when that name is taken. ext is added when checking (".glb"). */
export function freeName(base, taken, ext = '') {
  const used = new Set([...taken].map(lower));
  let n = base;
  for (let k = 2; used.has(lower(n + ext)); k++) n = `${base} ${k}`;
  return n + ext;
}

/** Would saving as `name` write over a project other than the open one? */
export const replacesOther = (name, projects, openName = null) => (openName == null || lower(name) !== lower(openName)) && projects.some((p) => lower(p) === lower(name));

/**
 * Is this autosave work the user would miss? `project` is the saved project being opened (null
 * when only the character is opened): its autosave counts when it is newer than the project.
 */
export function worthRestoring(auto, modelName, project = null) {
  if (!auto || auto.none || auto.model !== modelName) return false;
  if (project) return new Date(auto.saved) > new Date(project.saved || 0);
  // The empty starter clip every new character gets is not work.
  const made = (c) => c.data && (c.data.layers?.length > 1 || c.data.layers?.some((l) => Object.keys(l.tracks || {}).length) || c.data.events?.length);
  return (auto.clips || []).some(made) || (auto.poses || []).length > 0 || (auto.props || []).length > 0;
}

/** Where unsaved work is set aside when it is found: one copy per autosave, however often it is found. */
export const asideName = (modelName, saved) => `${modelName} (not restored ${String(saved || '').slice(0, 19).replace('T', ' ').replace(/:/g, '-') || 'undated'})`;

/**
 * Where a character opened from a dropped file is kept in AnimStudio/models, so projects and the
 * autosave can find it again: { name, copy } (copy = false: that very file is already there).
 */
export function modelCopy(fileName, size, models) {
  const name = safeName(fileName);
  if (models.some((m) => lower(m.name) === lower(name) && m.size === size)) return { name: models.find((m) => lower(m.name) === lower(name) && m.size === size).name, copy: false };
  const ext = /\.(glb|gltf)$/i.exec(name)?.[0] || '';
  return { name: freeName(name.slice(0, name.length - ext.length) || 'model', models.map((m) => m.name), ext), copy: true };
}
