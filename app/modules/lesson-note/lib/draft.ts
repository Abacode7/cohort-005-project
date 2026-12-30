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
  // saveNote trims the body before it checks the limit or stores it, so
  // surrounding whitespace neither counts nor is a change.
  const body = draft.trim();
  const tooLong = body.length > maxLength;
  // The save action rejects a blank note, so the button must not offer it.
  const empty = body.length === 0;
  const unsaved = body !== savedBody;
  return {
    length: body.length,
    maxLength,
    tooLong,
    empty,
    unsaved,
    canSave: unsaved && !empty && !tooLong,
  };
}
