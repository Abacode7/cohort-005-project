export type NoteDraftState = {
  length: number;
  maxLength: number;
  tooLong: boolean;
  empty: boolean;
  unsaved: boolean;
  canSave: boolean;
};

export function describeDraft(
  draft: string,
  savedBody: string,
  maxLength: number
): NoteDraftState {
  const tooLong = draft.length > maxLength;
  // The save action rejects a blank note, so the button must not offer it.
  const empty = draft.trim().length === 0;
  // saveNote trims the body, so trailing whitespace is not a change.
  const unsaved = draft.trim() !== savedBody;
  return {
    length: draft.length,
    maxLength,
    tooLong,
    empty,
    unsaved,
    canSave: unsaved && !empty && !tooLong,
  };
}
