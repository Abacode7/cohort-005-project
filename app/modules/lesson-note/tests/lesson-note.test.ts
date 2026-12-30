import { describe, it, expect } from "vitest";
import { noteDraftState } from "../index";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

describe("noteDraftState", () => {
  it("cannot save an untouched empty note", () => {
    expect(noteDraftState("", null)).toEqual({
      length: 0,
      maxLength: MAX_NOTE_LENGTH,
      tooLong: false,
      empty: true,
      unsaved: false,
      canSave: false,
    });
  });

  it("can save new text on a lesson with no note yet", () => {
    const state = noteDraftState("Generics are inferred", undefined);
    expect(state.length).toBe(21);
    expect(state.unsaved).toBe(true);
    expect(state.canSave).toBe(true);
  });

  it("cannot save text identical to the saved note", () => {
    const state = noteDraftState("same", "same");
    expect(state.unsaved).toBe(false);
    expect(state.canSave).toBe(false);
  });

  it("can save an edit to the saved note", () => {
    const state = noteDraftState("same, but more", "same");
    expect(state.unsaved).toBe(true);
    expect(state.canSave).toBe(true);
  });

  it("treats added surrounding whitespace as no change, as the save trims it", () => {
    const state = noteDraftState("same \n", "same");
    expect(state.unsaved).toBe(false);
    expect(state.canSave).toBe(false);
  });

  it("cannot save whitespace only", () => {
    const state = noteDraftState("   \n ", "old");
    expect(state.empty).toBe(true);
    expect(state.unsaved).toBe(true);
    expect(state.canSave).toBe(false);
  });

  it("allows exactly the maximum length", () => {
    const state = noteDraftState("a".repeat(MAX_NOTE_LENGTH), "");
    expect(state.tooLong).toBe(false);
    expect(state.canSave).toBe(true);
  });

  it("does not count surrounding whitespace towards the maximum, as the save trims it", () => {
    const state = noteDraftState(` ${"a".repeat(MAX_NOTE_LENGTH)}\n`, "");
    expect(state.length).toBe(MAX_NOTE_LENGTH);
    expect(state.tooLong).toBe(false);
    expect(state.canSave).toBe(true);
  });

  it("cannot save one character over the maximum", () => {
    const state = noteDraftState("a".repeat(MAX_NOTE_LENGTH + 1), "");
    expect(state.tooLong).toBe(true);
    expect(state.length).toBe(MAX_NOTE_LENGTH + 1);
    expect(state.canSave).toBe(false);
  });
});
