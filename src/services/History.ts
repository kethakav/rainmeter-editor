// Undo/redo stack of editor states. Pure (no Fabric, no Tauri) so it can be
// unit-tested; `undoRedo.ts` feeds it project snapshots and restores them.

export const DEFAULT_HISTORY_LIMIT = 100;

export class History<T = string> {
  private states: T[] = [];
  private index = -1;

  constructor(
    private readonly limit = DEFAULT_HISTORY_LIMIT,
    private readonly equals: (a: T, b: T) => boolean = (a, b) => a === b,
  ) {}

  /** Forget everything and start from `state` (e.g. after opening a project). */
  reset(state: T) {
    this.states = [state];
    this.index = 0;
  }

  /** The state the editor is in now, as far as the history knows. */
  get current(): T | undefined {
    return this.states[this.index];
  }

  /**
   * Record `state` as a new step. Ignored if it equals the current state.
   * Recording after an undo drops the redo branch. Returns true if recorded.
   */
  record(state: T): boolean {
    const current = this.current;
    if (current !== undefined && this.equals(current, state)) return false;
    this.states = this.states.slice(0, this.index + 1);
    this.states.push(state);
    if (this.states.length > this.limit) {
      this.states.splice(0, this.states.length - this.limit);
    }
    this.index = this.states.length - 1;
    return true;
  }

  /** Overwrite the current state without adding a step. */
  replaceCurrent(state: T) {
    if (this.index >= 0) this.states[this.index] = state;
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index < this.states.length - 1;
  }

  /** Step back; returns the state to restore, or undefined at the start. */
  undo(): T | undefined {
    if (!this.canUndo) return undefined;
    this.index -= 1;
    return this.states[this.index];
  }

  /** Step forward; returns the state to restore, or undefined at the end. */
  redo(): T | undefined {
    if (!this.canRedo) return undefined;
    this.index += 1;
    return this.states[this.index];
  }
}
