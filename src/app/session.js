// Session: opening models, projects, autosave & recovery.
import { app } from './state.js';
import { api } from '../io/api.js';
import { readGLTF, readFBX, readBVH, buildModel, convertClips } from '../io/loader.js';
import { serializeProject, deserializeProject } from '../core/project.js';
import { makeClip, cloneClip } from '../core/clip.js';
import { exportGLB } from '../io/exporter.js';
import { addSockets } from '../io/sockets.js';
import { hooks } from './actions.js';
import { safeName, freeName, replacesOther, worthRestoring, modelCopy, asideName } from './saving.js';
import { confirmDialog, promptDialog, openModal } from '../ui/dialog.js';
import { toast, h } from '../ui/dom.js';

let busyEl = null;
export function busy(msg) {
  if (!busyEl) {
    busyEl = h('div', { class: 'modal-back', style: { zIndex: 1200 } }, h('div', { class: 'card', style: { padding: '16px 22px', fontSize: '14px' } }, h('span', { class: 'busy-msg' })));
  }
  busyEl.querySelector('.busy-msg').textContent = msg;
  document.body.append(busyEl);
  return { close: () => busyEl.remove(), set: (m) => (busyEl.querySelector('.busy-msg').textContent = m) };
}

export async function confirmDiscard(what = 'open another model') {
  if (!app.project.dirty) return true;
  return confirmDialog('Unsaved changes', `You have unsaved changes. Discard them and ${what}? (They are also kept in the autosave.)`, { ok: 'Discard', danger: true });
}

/** Load a character. source: URL or ArrayBuffer. */
export async function openModel(source, name, { project = null, skipConfirm = false } = {}) {
  if (!skipConfirm && !(await confirmDiscard())) return false;
  const b = busy(`Loading ${name}…`);
  try {
    if (app.project.dirty && app.model) await autosaveNow();
    const isFBX = typeof source !== 'string' && /\.fbx$/i.test(name);
    const isBVH = typeof source !== 'string' && /\.bvh$/i.test(name); // motion capture: a skeleton, no mesh
    const gltf = isFBX ? await readFBX(source) : isBVH ? await readBVH(source) : await readGLTF(source);
    if (isBVH) gltf.animations.forEach((a) => (a.name = name.replace(/\.bvh$/i, '')));
    if (isFBX) gltf.animations = gltf.animations.filter((a) => a.tracks.length && a.duration > 0.1); // FBX "Take 001" / 1-frame stubs
    b.set('Analysing skeleton…');
    const model = buildModel(gltf, name, typeof source === 'string' ? source : null);
    if (typeof source !== 'string' && /\.(glb|gltf)$/i.test(name)) {
      b.set('Keeping a copy in AnimStudio/models…');
      await keepModelCopy(model, source);
      name = model.name;
    }
    const clips = convertClips(model);
    const starter = !clips.length && !project;
    if (starter) {
      // Nothing to play yet: give the user an empty clip to pose into right away.
      const c = makeClip('Animation 1', 2);
      c.meta = { source: 'new', note: 'starter clip — pose the model and keys are recorded' };
      clips.push(c);
    }
    app.setModel(model, clips);
    document.getElementById('welcome')?.remove();
    if (isFBX) {
      // AnimStudio works on GLB: keep a converted copy in AnimStudio/models so the character
      // shows up on the start page, projects can reopen it, and Godot export works as usual.
      b.set('Saving a GLB copy…');
      try {
        const r = await saveRiggedModel({ quiet: true, file: `${name.replace(/\.fbx$/i, '')}.glb` });
        toast(`Converted ${name} → models/${r.file} (open that one from now on)`, 'ok', { ms: 8000 });
      } catch (e) {
        toast('Opened, but could not save a GLB copy: ' + e.message, 'err');
      }
    }
    if (project) applyProject(project);
    checkAutosave(project);
    const rig = model.rig;
    if (model.synthetic)
      toast(`${name} has no skeleton. Parts can be animated as-is — or build a full body skeleton to make it walk.`, '', {
        ms: 15000,
        action: { label: 'Auto skeleton', run: () => import('./commands.js').then((c) => c.run('tools.autoSkeleton')) },
      });
    else if (!rig.humanoid)
      toast(`${name}: arms/legs not recognised. Build a skeleton from joint markers to retarget walks and runs.`, '', {
        ms: 12000,
        action: { label: 'Auto skeleton', run: () => import('./commands.js').then((c) => c.run('tools.autoSkeleton')) },
      });
    else toast(`${name}: ${rig.bones.length} bones, ${clips.length - (starter ? 1 : 0)} clips${rig.humanoid ? ' · anatomy detected' : ''}`, 'ok');
    if (starter) toast('No animations in this file — “Animation 1” is ready: pick a joint, pose it, move the playhead, pose again.', '', { ms: 9000 });
    return true;
  } catch (e) {
    console.error(e);
    toast(`Could not open ${name}: ${e.message}`, 'err');
    return false;
  } finally {
    b.close();
  }
}

/** A dropped file has no address: copy it to AnimStudio/models so projects and the autosave find it again. */
async function keepModelCopy(model, buffer) {
  try {
    const { name, copy } = modelCopy(model.name, buffer.byteLength, await api.models());
    if (copy) await api.saveModel(name, new Blob([buffer]));
    model.name = name;
    model.url = `/models/${encodeURIComponent(name)}`;
    if (!copy) model.url = (await api.models()).find((m) => m.name === name)?.url || model.url;
  } catch (e) {
    console.warn(e);
    toast(`Opened, but no copy could be kept in AnimStudio/models (${e.message}). To reopen a project of it, drop the file here first.`, 'err', { ms: 9000 });
  }
}

export function projectData() {
  return serializeProject({
    model: app.model.name,
    clips: app.clips,
    originals: app.originals,
    excluded: app.excluded,
    nick: app.project.nick,
    poses: app.project.poses,
    props: app.project.props,
    settings: { fps: app.fps },
  });
}

export function applyProject(json) {
  const r = deserializeProject(json, app.originals);
  if (r.missing.length) toast(`${r.missing.length} original clip(s) referenced by the project were not found in the model`, 'err');
  app.clips = r.clips;
  app.excluded = r.excluded;
  app.project.nick = { ...app.project.nick, ...r.nick };
  app.project.poses = r.poses;
  app.project.props = r.props;
  if (r.settings.fps) app.set('fps', r.settings.fps);
  app.history.clear();
  const first = app.clips.find((c) => !c.meta.original || app.originals.get(c.meta.originalName) !== c) || app.clips[0];
  app.clipId = first?.id || null;
  app.layerId = first?.layers[0].id || null;
  app.project.dirty = false;
  app.version++;
  for (const ev of ['clips', 'clipSelect', 'poses', 'props', 'project', 'rigNames', 'history']) app.emit(ev);
  app.emit('clip', {});
}

/** Names of the saved projects ([] when the server can't be reached). */
export const projectNames = async () => (await api.projects().catch(() => [])).map((p) => p.name.replace(/\.animproj\.json$/i, ''));
/** A project name for the open character that no saved project has yet. */
export const newProjectName = (taken) => freeName(safeName(`${app.model.name.replace(/\.(glb|gltf)$/i, '')} project`), taken);

/** Save the project. `name` saves under that name without asking (the caller checked it). */
export async function saveProject({ as = false, name = null } = {}) {
  if (!app.model) return toast('Nothing to save yet', 'err');
  name ||= as ? null : app.project.name;
  if (!name) {
    const taken = await projectNames();
    let suggest = app.project.name || newProjectName(taken);
    for (;;) {
      const typed = await promptDialog(as ? 'Save project as' : 'Save project', suggest, { label: 'Project name', ok: 'Save' });
      if (!typed) return;
      name = safeName(typed.replace(/\.animproj\.json$/i, ''));
      if (!name) continue;
      if (!replacesOther(name, taken, app.project.name)) break;
      if (await confirmDialog('Replace project?', `There is already a project called “${name}”. Replace it with this one?`, { ok: 'Replace', danger: true })) break;
      suggest = freeName(name, taken);
    }
  }
  const data = projectData();
  try {
    data.thumb = hooks.thumbnail(192); // shown on the start screen
  } catch {}
  try {
    if (!(await api.ping())) throw new Error('server not running');
    const r = await api.saveProject(`${name}.animproj.json`, data);
    app.project.name = name;
    app.project.dirty = false;
    app.project.savedAt = Date.now();
    app.emit('project');
    api.autosaveDelete(app.model.name).catch(() => {});
    toast(`Project saved · ${r.path}`, 'ok');
  } catch (e) {
    // Fallback: download the file.
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const { downloadBlob } = await import('../ui/dom.js');
    downloadBlob(blob, `${name}.animproj.json`);
    app.project.name = name;
    app.project.dirty = false;
    app.emit('project');
    toast('Server unavailable — project downloaded instead', 'err');
  }
}

export async function openProjectByName(name) {
  const json = await api.loadProject(name);
  await openProjectJson(json, name.replace(/\.animproj\.json$/i, ''));
}

export async function openProjectJson(json, name = null) {
  if (app.model && app.model.name === json.model) {
    const discarded = app.project.dirty;
    if (!(await confirmDiscard('load this project'))) return;
    if (discarded) await autosaveNow();
    applyProject(json);
    if (!discarded) checkAutosave(json);
  } else {
    const models = await api.models().catch(() => []);
    const m = models.find((x) => x.name === json.model);
    if (!m) return toast(`Open the model "${json.model}" first, then load the project again`, 'err');
    if (!(await openModel(m.url, m.name, { project: json }))) return;
  }
  app.project.name = name;
  app.emit('project');
  toast(`Project "${name || json.model}" loaded`, 'ok');
}

// ---------------------------------------------------------------------------
// Autosave
// ---------------------------------------------------------------------------
let lastAuto = 0;
let autoFailed = false;
let checking = null; // an older autosave is being set aside: don't write over it yet
export async function autosaveNow() {
  if (!app.model || !app.project.dirty) return;
  await checking;
  if (!app.model || !app.project.dirty) return;
  lastAuto = Date.now(); // also after a failure: try again at the next interval
  try {
    await api.autosavePut(app.model.name, { ...projectData(), autosave: true, projectName: app.project.name });
    if (autoFailed) toast('Autosave works again', 'ok');
    autoFailed = false;
    app.setStatus(`Autosaved ${new Date().toLocaleTimeString()}`);
  } catch (e) {
    console.warn('Autosave', e);
    app.setStatus('⚠ Autosave failed: your latest changes are only in this tab');
    if (!autoFailed) toast('Autosave is not working: is the AnimStudio window (start.bat) still open? It keeps trying. Ctrl+S saves or downloads your project.', 'err', { ms: 12000 });
    autoFailed = true;
  }
}

export function startAutosave() {
  setInterval(() => {
    if (Date.now() - lastAuto > app.settings.autosaveSec * 1000) autosaveNow();
  }, 5000);
  window.addEventListener('beforeunload', (e) => {
    if (app.project.dirty) {
      autosaveNow();
      e.preventDefault();
    }
  });
}

/**
 * Offer work that was autosaved but never saved. `project` is the saved project just opened, if
 * any. The autosave is copied aside first, so it survives new edits and a "Don't restore", which is
 * remembered: the same work is not offered again. Closing the dialog asks again next time.
 */
async function checkAutosave(project = null) {
  const model = app.model;
  let data = null;
  let aside = null;
  checking = (async () => {
    try {
      const found = await api.autosaveGet(model.name);
      if (!worthRestoring(found, model.name, project)) return;
      data = found;
      const name = asideName(model.name, found.saved);
      await api.autosavePut(name, found);
      aside = name;
    } catch (e) {
      console.warn('Autosave check', e);
    }
  })();
  await checking;
  if (!data || app.model !== model) return;
  const n = data.clips.length;
  const from = data.projectName ? ` of the project “${data.projectName}”` : '';
  // Newer work of the very project that is open: restoring it can save it in one go.
  const same = !!project && !!data.projectName && data.projectName === app.project.name;
  const ok = await openModal({
    title: 'Unsaved work found',
    body: h(
      'div',
      { class: 'col' },
      h('p', {}, `AnimStudio kept unsaved work${from} from ${new Date(data.saved).toLocaleString()}: ${n} clip${n === 1 ? '' : 's'}${project ? ` (the saved project has ${project.clips?.length ?? 0})` : ''}.`),
      h('p', { class: 'muted' }, `${same ? 'Restoring also saves it in the project.' : 'Restore it, then save the project to keep it.'}${aside ? ' If you choose “Don’t restore” you won’t be asked again; a copy stays in projects/.autosave.' : ''}`)
    ),
    buttons: [
      { label: 'Don’t restore', value: false },
      { label: same ? 'Restore and save' : 'Restore', primary: true, value: true },
    ],
  }).result;
  if (app.model !== model) return;
  if (!ok) {
    // Forget it only when it was turned down, a copy exists, and nothing newer has been autosaved meanwhile.
    if (ok === false && aside) {
      const now = await api.autosaveGet(model.name).catch(() => null);
      if (now?.saved === data.saved) await api.autosaveDelete(model.name).catch(() => {});
    }
    return;
  }
  try {
    applyProject(data);
  } catch (e) {
    console.error(e);
    return toast('Could not restore: ' + e.message, 'err');
  }
  app.project.name = data.projectName || null;
  app.project.dirty = true;
  app.emit('project');
  if (same) return saveProject({ name: data.projectName });
  toast('Unsaved work restored. Save it to keep it.', 'ok', { ms: 15000, action: { label: 'Save now', run: () => saveProject() } });
}

// ---------------------------------------------------------------------------
// Rigged models
// ---------------------------------------------------------------------------
export const riggedName = (name) => `${name.replace(/\.(glb|gltf)$/i, '').replace(/_rigged$/i, '')}_rigged.glb`;

/**
 * Write the current character (mesh + skeleton + sockets, no clips) to AnimStudio/models and
 * switch the session to that file, so the rig survives a reload and projects can find it.
 * Clips become project data (original clips of the old file would otherwise be lost).
 */
export async function saveRiggedModel({ quiet = false, file = null } = {}) {
  const model = app.model;
  if (!model) return null;
  file ||= riggedName(model.name);
  const glb = await exportGLB(model, [], { includeMesh: true, onlyVisible: false, fillRest: false });
  hooks.refreshPose();
  const r = await api.saveModel(file, new Blob([glb], { type: 'model/gltf-binary' }));
  if (model.name !== file) {
    model.name = file;
    model.url = r.url;
    app.clips = app.clips.map((c) => {
      if (!c.meta?.original) return c;
      const d = cloneClip(c);
      d.meta = { ...c.meta, original: false, source: 'derived', note: `${c.meta.note || 'from ' + c.meta.originalName}`.trim() };
      return d;
    });
    app.originals = new Map();
    app.markDirty();
    app.emit('clips');
    app.emit('project');
  }
  if (!quiet) toast(`Rigged model saved · ${r.path}`, 'ok');
  return { file, path: r.path };
}

/** Add weapon sockets to the open character and save the rigged model. Returns names added. */
export async function addWeaponSockets() {
  const model = app.model;
  if (!model) return [];
  const added = addSockets(model);
  if (!added.length) return [];
  const rebuilt = buildModel(model.gltf, model.name, model.url);
  // Keep the display state of mesh parts (materials can be swapped for the weight view).
  rebuilt.parts.forEach((p) => {
    const old = model.parts.find((o) => o.mesh === p.mesh);
    if (old) Object.assign(p, { material: old.material, name: old.name, hidden: old.hidden });
  });
  app.replaceModel(rebuilt);
  await saveRiggedModel({ quiet: true });
  toast(`Weapon sockets added: ${added.join(', ')} · rigged model saved`, 'ok');
  return added;
}
