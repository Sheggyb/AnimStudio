# AnimStudio changelog

Newest first. "Press F5" after an update means the browser tab must reload to run the new code; a server change needs `start.bat` (or `npm start`) to be restarted.

---

## 1.5.3 — 2026-12-22 — "Unsaved work found" asks once

Press F5.

- **Restore and save:** when you open a project that has newer unsaved work, one click restores it and saves the project. Before, it kept asking until you also pressed Ctrl+S.
- **Don't restore** is remembered. A copy of that work stays in `projects/.autosave`. Closing the question with ✕ or Esc asks again next time.

## 1.5.2 — 2026-12-22 — lighter on your graphics card

Press F5.

- **The viewport only redraws when something changes.** An idle character used to be redrawn at your screen's full rate; now it's once a second. Playback, dragging and the camera are as smooth as before.
- **Switching characters frees the old one's graphics memory**, and so does fitting a skeleton again. It used to pile up until you reloaded the page.
- The message about copying a pose first names the right shortcut (Ctrl+C).

## 1.5.1 — 2026-12-22 — weapons, undo and AI fixes

Press F5 (restart your AI app for the updated tool descriptions).

- **Weapon animations play at the right speed at any frame rate.** At 60 fps they were twice as fast. Clips made that way keep their speed: make them again.
- **One weapon animation is one undo step** (it took three), and everything you do to a weapon can be undone: attach, remove, move to another hand, drag, turn and resize.
- **AI keys go where they should.** A mistyped layer name is refused instead of changing the base animation, and the AI is told when a key can't be seen (outside the layer's mask, or covered by a layer above). `delete_keys` can name a layer, and `key_weapon_pose` extends the clip when a pose is past its end.
- **AI snapshots work while the AnimStudio tab is in the background.**

## 1.5.0 — 2026-12-22 — one-click skeletons

Press F5.

- **Auto skeleton:** one click finds the joints, builds the skeleton and saves the character. It's offered when you open a character without a skeleton, on the Rig tab and in the Tools menu. *Adjust joints…* afterwards if something looks off. On a skeleton AnimStudio made before, it fits the joints again and keeps your clips.
- **Much more accurate joint finding.** Checked against three characters with artist-made skeletons in 11 poses each, the average error went from 3.3–7.0% of the body height to 1.1–1.7%. Hips are no longer too low, big-headed characters with lowered arms work, and so do arms against the body.
- **Characters with more than 200,000 vertices** (such as Meshy models) are read in full; their shoulders used to end up inside the chest.
- The *Unsaved work found* question no longer appears for an autosave that holds only the empty starter clip.

## 1.4.1 — 2026-12-22 — your work is safer, and exports are clean

Restart AnimStudio (`start.bat`) and press F5.

- **Unsaved work is offered back when you open a project too**, in a dialog instead of a short message. It used to be offered only when you opened the character itself. The older autosave is copied aside first, so new edits can't overwrite it.
- **Saving never silently replaces another project.** AnimStudio asks first and suggests a free name. The AI's `save_project` refuses unless `overwrite` is set.
- **Autosave keeps trying after a failure**, and tells you when it isn't working.
- **A dropped `.glb` is copied into `models/`**, so its project opens again later. A different character with the same name gets a new name.
- **Revert to original** still works after saving and reopening a project.
- **Exports ignore how the viewport looks:** the Weights view no longer adds its colours to the file, and *Show mesh* off no longer exports a file without a mesh. Parts hidden in *Mesh parts* still stay out.

## 1.4.0 — 2026-10-20 — a weapons panel that makes the animations

Press F5 (restart your AI app for the new `weapon_animation` tool).

- **Weapons panel** (toolbar › *Weapons*, Ctrl+Shift+W) instead of the old dialog. It stays open while you turn the camera, play and scrub. Pick a weapon with one click, choose the hand (or the back), and **drag it into place with arrows and rings on the weapon itself**. Weapon sockets are added automatically when a character has none.
- **One-click weapon animations:** *Hold*, *Aim* and *Fire* (recoil, loops as automatic fire), and *Throw* for grenades. Each is a new clip with a breathing body and both hands on the weapon.
- **Carry it in a walk or run:** *Hold low* / *Aim* puts the weapon in the arms of the selected clip and keeps its legs (an arms-only *Weapon* layer).
- **Both hands stay on two-handed weapons**, also on chibi characters with short arms.
- **The placeholder rifle** has real proportions (it was about 1.4 m long on a human).
- **Skeleton builder:** big shoulder pads or gloves no longer push the shoulder joints out to the pads (BandanaBot's arms were only half as long as they should be). Rebuild older skeletons of such characters with *Edit skeleton › ↻ Auto-fit › Update skeleton*; clips are kept. The joint guide card no longer covers the end of the toolbar.
- **AI (MCP):** new `weapon_animation` (hold, aim, fire, throw, hold_in_clip, aim_in_clip).

## 1.3.0 — 2026-10-20 — a skeleton builder that finds the joints, and fingers

Press F5 (restart your AI app for the new `build_skeleton` option).

- **Auto-fit finds the joints.** It reads the body's outline instead of fitting a template. Shoulders, elbows, wrists, neck, hips, knees and ankles now land on the joints of humans and of chibi characters with big heads and helmets. Bandana tails, capes and weapons sticking out are no longer taken for an arm. Joints sit in the middle of the body front to back.
- **Fingers.** Tick *Fingers* (on by default when the mesh has separate fingers): auto-fit finds the base and tip of each finger and the thumb, and the skeleton gets three bones per finger (70 bones in all). The bones are named like Mixamo's, so Mixamo moves animate the fingers too. On mitten hands the fingers are spread over the hand. The *Hand* view shows them up close, and *Find fingers again* redoes just the hands. *Edit skeleton* can add fingers to a skeleton built without them.
- **Much easier to place.** Drag any dot (in Front view it stays centred in the body), or pick a joint and click the model. *See through* shows dots inside the body, and dots keep the same size on screen when you zoom in. Hover a dot for its name. Shift-drag the hips to move the whole skeleton. Undo and redo with Ctrl+Z / Ctrl+Y, and Tab steps through the joints. The sliders and the pink reference skeleton are gone.
- **Joint dots in the viewport** no longer grow over the fingers when you zoom in on a hand.
- **The character no longer vanishes while it saves.** Building a skeleton, *Save rigged model* and *Export GLB* used to take the model off screen until a big file was written.
- **AI (MCP):** `build_skeleton` takes `fingers` (true / false; by default, fingers when the mesh has them).

## 1.2.0 — 2026-10-18 — feet that stay put, ready for the game

Restart AnimStudio (`start.bat` / `npm start`), press F5, and restart your AI app so it sees the new tools.

- **No more sliding feet.** AnimStudio now knows when each foot is down: the heel lands, the foot rolls onto the ball, it pushes off. *Fix foot sliding* (Modify › Feet, or the Clip tab) pins every planted foot with leg IK, keeps the heel-toe roll, and stops feet sinking into the floor. Walks in place keep moving with the ground. On Quaternius and Mixamo walks, runs, sprints and crouches put on BandanaBot, feet that slid up to 13 cm now slide less than 1 cm.
- **✦ Moves plant the feet for you:** new picks have *Plant feet* on (untick it to keep a move as it is). The AI's `add_move` does the same.
- **Clip tab › Feet:** when each foot is down (orange where it slides), how far it slides, whether it sinks or floats, and the **speed to move the character at in your game** so its feet don't slide there either.
- **Footstep events:** *Add footstep events* puts `footstep_L` / `footstep_R` where each foot lands, for footstep sounds.
- **Generated gaits walked backwards.** `generate_motion` walks, runs, sneaks and marches lifted the knee while the leg swept back, so they moonwalked. They now walk forwards, with planted feet.
- **Moves that travel went twice as far** on characters with a root bone (every skeleton Build skeleton makes): a Mixamo roll or running jump put its travel on both the root and the hips. Add such moves again to get the fix.
- **Export for your engine:** *Export GLB › For* Godot, Unity, Unreal or Blender, with a short how-to for each. For Godot, looping clips are named `…-loop`, so Godot loops them on import and drops the suffix. *Travel › On the root bone* puts the travel on `Root` for root motion in the engine (or *In place*). The `.events.json` sidecar now also has each move's speed.
- **Root motion modifier › On the root bone**, optionally turning with the body, for moves that change direction.
- **Preview transitions** (Tools, Modify tab): Idle → Walk → Run played the way a game blends them, live in the viewport. Each step plays its times and crossfades into the next; moves that travel carry on. *Create clip* keeps it.
- **Motion capture (.bvh):** drop BVH files on a character, or add them as a pack with ＋ Add animations (CMU, Bandai Namco, Truebones, Rokoko exports…). Units are worked out from the skeleton's size; Z-up files are stood up.
- **Find best loop** (Modify › Motion): turns a long take into a seamless loop. It finds the stretch whose end flows back into its start, takes out the travel and smooths the seam.
- **AI (MCP):** new tools `analyze_clip` (foot sliding, sinking, loop seam, speed, with advice) and `sequence_clips`. `export_glb` takes `engine`, `root_motion`, `fps`, `reduce` and writes the sidecar. `apply_modifier` has `footplant`, `footsteps` and `findloop`. Every tool now has a title and read-only/destructive hints, and the server speaks MCP's new per-request protocol (2026-07-28) as well as the handshake versions.
- **Fixes:** the Move Maker's Adjust step showed a stray "null"; the AI's `add_move` left the *Base* layer active instead of *My edits*; the About box and status bar said 2.0.0. The server no longer serves dotfiles (`.git`, `.mcp.json`), and rejects broken autosaves instead of overwriting a good one.

## 1.1.0 — 2026-10-09 — no more floating characters

Restart AnimStudio (`start.bat` / `npm start`) and press F5. Moves added before this version keep their old motion: add them again from ✦ Moves to get the fix.

- **Mixamo-rigged characters no longer float.** On these skeletons the hips are the root bone, and moves from skeletons with a separate root bone (Quaternius and many others) lost all their hip motion: the character stood at full height and hovered over the floor.
- **Feet keep their ground contact** when a move goes onto another character. Hip movement is scaled by leg length (hip bones sit at different heights on different skeletons), and the lowest foot stays as high above the ground as in the original, frame by frame. Feet used to sink up to ~10 cm or hover up to ~20 cm.
- **Generated gaits touch the ground:** the sneak sank about 15 cm into the floor, and the march hovered.
- **Export: Feet at ground level (y = 0)**, on by default. Engines stand a character on its origin, and many models (e.g. Meshy) have it in the middle of the body.

## 1.0.0 — 2026-10-07 — first public release

AnimStudio is free and open source under the AGPL-3.0. It ships without characters or animations: you bring your own.

- **Characters:** open any `.glb`/`.fbx`; characters without animations get an empty clip to pose, and models without a skeleton get one bone per part.
- **Skeleton builder:** fit a reference skeleton with sliders and build a 30-bone humanoid with automatic skin weights. The head and everything hanging off it (helmet, hair, bandana) stay solid. Three weapon sockets come with it. **Edit skeleton** moves joints later and keeps every clip.
- **＋ Add animations:** drop Mixamo `.fbx` downloads or `.glb` animation packs on the start page. Files with the same skeleton go into one pack, and later downloads are added to it. A Mixamo character's skeleton is recognised even without skin.
- **✦ Moves:** preview any move from your packs on your character, adjust it with sliders (speed, energy, arms, stride, lean, crouch, keep head level, mirror, loop…) and add it with an empty *My edits* layer on top.
- **Editing:** drag joints (IK on hands and feet), gizmos, lock feet, mirror and flip, pose library, layers with masks, dope sheet, graph editor, undo/redo.
- **Modifiers:** exaggerate, smooth, add life, overlap, ease timing, loop fix, plant feet, root motion, key reduction.
- **Retargeting** between different skeletons, including Blender Z-up rigs and Mixamo. A skeleton with unnamed bones is recognised from its shape.
- **Export:** a GLB with model and animations (or animations only) for Godot, Unity, Unreal or Blender, with an events sidecar.
- **AI control:** an MCP server with 42 tools lets Claude drive the open app (generate gaits, key poses, adjust moves, snapshot, export).
