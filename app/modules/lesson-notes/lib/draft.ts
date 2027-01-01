import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type NoteDraftStatus = {
  /** "123 / 2000", shown under the editor like the discussion box. */
  counter: string;
  tooLong: boolean;
  /** Save is offered only when there is something new and valid to write. */
  canSave: boolean;
};

export function noteDraftStatus(
  draft: string,
  savedBody: string | null
): NoteDraftStatus {
  const tooLong = draft.length > MAX_NOTE_LENGTH;
  const empty = draft.trim().length === 0;
  const unchanged = draft === savedBody;
  return {
    counter: `${draft.length} / ${MAX_NOTE_LENGTH}`,
    tooLong,
    canSave: !tooLong && !empty && !unchanged,
  };
}
