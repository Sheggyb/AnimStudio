// Saving without losing work: names, autosave restore, copies of dropped characters, Revert after reopening.
import { assert } from './helpers.js';
import { safeName, freeName, replacesOther, worthRestoring, modelCopy, asideName } from '../src/app/saving.js';
import { serializeProject, deserializeProject } from '../src/core/project.js';
import { makeClip, cloneClip } from '../src/core/clip.js';

export function projectNamesDontCollide() {
  assert(safeName('a/b:c') === 'a_b_c' && safeName('..x') === 'x' && safeName(' . ') === '', 'safe names');
  assert(freeName('Hero project', ['hero project', 'Hero project 2']) === 'Hero project 3', 'free name');
  assert(replacesOther('HERO', ['Hero']), 'another project with that name (any case)');
  assert(!replacesOther('Hero', ['Hero'], 'hero'), 'saving the open project is not a replace');
  assert(!replacesOther('New', ['Hero']), 'new name');
}

export function newerAutosaveIsOffered() {
  const auto = { model: 'a.glb', saved: '2026-10-20T19:00:00Z', clips: [{ data: { layers: [{ tracks: { Hips: {} } }] } }] };
  assert(!worthRestoring({ ...auto, clips: [{ data: { layers: [{ tracks: {} }], events: [] } }] }, 'a.glb'), 'only the empty starter clip');
  assert(worthRestoring(auto, 'a.glb', { saved: '2026-10-20T05:00:00Z' }), 'newer than the project');
  assert(!worthRestoring(auto, 'a.glb', { saved: '2026-10-21T05:00:00Z' }), 'older than the project');
  assert(worthRestoring(auto, 'a.glb'), 'character opened on its own');
  assert(!worthRestoring({ ...auto, clips: [{ ref: 'Walk' }] }, 'a.glb'), 'nothing edited');
  assert(!worthRestoring(auto, 'b.glb') && !worthRestoring({ none: true }, 'a.glb') && !worthRestoring(null, 'a.glb'), 'none for this model');
}

export function droppedCharactersAreKept() {
  const models = [{ name: 'Hero.glb', size: 10 }];
  const is = (r, name, copy) => assert(r.name === name && r.copy === copy, JSON.stringify(r));
  is(modelCopy('New.glb', 5, models), 'New.glb', true);
  is(modelCopy('hero.glb', 10, models), 'Hero.glb', false); // the same file
  is(modelCopy('Hero.glb', 11, models), 'Hero 2.glb', true); // another character: never written over
}

export function editedOriginalsKeepTheirOriginal() {
  const walk = makeClip('Walk', 1);
  walk.meta = { source: 'original', original: true, originalName: 'Walk' };
  const edited = cloneClip(walk);
  edited.duration = 2;
  const mine = makeClip('Mine', 1);
  const originals = new Map([['Walk', walk]]);
  const save = (clips) => JSON.parse(JSON.stringify(serializeProject({ model: 'x', clips, originals, excluded: new Set() })));
  const [e, m] = deserializeProject(save([edited, mine]), originals).clips;
  assert(e.meta.original === true && e !== walk && e.duration === 2, 'edited clip is still tied to its original');
  assert(!m.meta.original, 'own clips are not originals');
  assert(!deserializeProject(save([edited]), new Map()).clips[0].meta.original, 'no original in the model: a clip of its own');
  // Saved again: still stored as an edit, not as the untouched original.
  assert(save([e]).clips[0].data, 'edit is saved');
}

export function setAsideCopyHasOneNamePerAutosave() {
  const a = asideName('Hero.glb', '2026-10-20T19:09:56.553Z');
  assert(a === 'Hero.glb (not restored 2026-10-20 19-09-56)' && safeName(a) === a, `a name the server keeps as it is: ${a}`);
  assert(asideName('Hero.glb', '2026-10-21T08:00:00.000Z') !== a, 'later work gets its own copy');
  assert(/undated/.test(asideName('Hero.glb')), 'no date');
}
