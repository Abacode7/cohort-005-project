import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { describeDraft, type NoteDraftState } from "./lib/draft";

export type { NoteDraftState };

/**
 * What the lesson note editor shows for the text in the box: the character
 * count against the limit, whether there are unsaved changes, and whether
 * Save is allowed.
 */
export function noteDraftState(
  draft: string,
  savedBody: string | null | undefined
): NoteDraftState {
  return describeDraft(draft, savedBody ?? "", MAX_NOTE_LENGTH);
}
