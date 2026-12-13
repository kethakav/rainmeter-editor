import { describe, expect, it } from "vitest";
import { History } from "./History";

describe("History", () => {
  it("starts with nothing to undo or redo", () => {
    const h = new History();
    h.reset("a");
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
    expect(h.undo()).toBeUndefined();
    expect(h.redo()).toBeUndefined();
    expect(h.current).toBe("a");
  });

  it("undoes and redoes recorded states in order", () => {
    const h = new History();
    h.reset("a");
    h.record("b");
    h.record("c");
    expect(h.undo()).toBe("b");
    expect(h.undo()).toBe("a");
    expect(h.undo()).toBeUndefined();
    expect(h.redo()).toBe("b");
    expect(h.redo()).toBe("c");
    expect(h.redo()).toBeUndefined();
  });

  it("ignores a state equal to the current one", () => {
    const h = new History();
    h.reset("a");
    expect(h.record("a")).toBe(false);
    expect(h.canUndo).toBe(false);
  });

  it("drops the redo branch when recording after an undo", () => {
    const h = new History();
    h.reset("a");
    h.record("b");
    h.record("c");
    h.undo();
    h.record("x");
    expect(h.canRedo).toBe(false);
    expect(h.undo()).toBe("b");
    expect(h.redo()).toBe("x");
  });

  it("keeps only the newest `limit` states", () => {
    const h = new History(3);
    h.reset("a");
    h.record("b");
    h.record("c");
    h.record("d");
    expect(h.undo()).toBe("c");
    expect(h.undo()).toBe("b");
    expect(h.undo()).toBeUndefined();
  });

  it("reset clears both directions", () => {
    const h = new History();
    h.reset("a");
    h.record("b");
    h.undo();
    h.reset("z");
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
    expect(h.current).toBe("z");
  });
});
