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
  // The server saves the trimmed body, so judge the draft the way it will.
  const body = draft.trim();
  const tooLong = body.length > MAX_NOTE_LENGTH;
  const empty = body.length === 0;
  const unchanged = body === savedBody;
  return {
    counter: `${body.length} / ${MAX_NOTE_LENGTH}`,
    tooLong,
    canSave: !tooLong && !empty && !unchanged,
  };
}
