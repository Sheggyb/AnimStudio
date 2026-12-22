// Undo/redo over immutable snapshots. A snapshot is whatever the app hands us (cheap: clips are
// copy-on-write, so a snapshot is mostly array references).
export class History {
  constructor(limit = 200) {
    this.limit = limit;
    this.undoStack = [];
    this.redoStack = [];
  }
  push(label, snapshot) {
    this.undoStack.push({ label, snapshot });
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
  }
  /** Returns the snapshot to restore, after storing `current` on the opposite stack. */
  undo(current) {
    const e = this.undoStack.pop();
    if (!e) return null;
    this.redoStack.push({ label: e.label, snapshot: current });
    return e;
  }
  redo(current) {
    const e = this.redoStack.pop();
    if (!e) return null;
    this.undoStack.push({ label: e.label, snapshot: current });
    return e;
  }
  /** The newest entry, to hand to collapse() after a series of edits. */
  mark() {
    return this.undoStack[this.undoStack.length - 1] || null;
  }
  /** Turn every entry added since `mark` into one that restores `snapshot`. Returns false if there were none. */
  collapse(mark, label, snapshot) {
    const at = mark ? this.undoStack.indexOf(mark) : -1;
    if ((mark && at < 0) || at === this.undoStack.length - 1) return false;
    this.undoStack.splice(at + 1, Infinity, { label, snapshot });
    return true;
  }
  clear() {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
  get canUndo() {
    return this.undoStack.length > 0;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }
  get nextUndo() {
    return this.undoStack[this.undoStack.length - 1]?.label;
  }
  get nextRedo() {
    return this.redoStack[this.redoStack.length - 1]?.label;
  }
}
