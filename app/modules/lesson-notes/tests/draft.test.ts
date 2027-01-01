import { describe, it, expect } from "vitest";
import { noteDraftStatus } from "../index";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

describe("noteDraftStatus", () => {
  it("counts characters against the note limit", () => {
    expect(noteDraftStatus("hello", null).counter).toBe(
      `5 / ${MAX_NOTE_LENGTH}`
    );
  });

  it("offers Save for a new, non-empty note", () => {
    expect(noteDraftStatus("hello", null)).toMatchObject({
      canSave: true,
      tooLong: false,
    });
  });

  it("withholds Save for an empty or whitespace-only draft", () => {
    expect(noteDraftStatus("", null).canSave).toBe(false);
    expect(noteDraftStatus("   \n", null).canSave).toBe(false);
  });

  it("withholds Save when the draft matches the saved note", () => {
    expect(noteDraftStatus("same", "same").canSave).toBe(false);
    expect(noteDraftStatus("changed", "same").canSave).toBe(true);
  });

  it("allows a draft exactly at the limit", () => {
    const status = noteDraftStatus("a".repeat(MAX_NOTE_LENGTH), null);
    expect(status).toMatchObject({ tooLong: false, canSave: true });
  });

  it("flags a draft over the limit and withholds Save", () => {
    const status = noteDraftStatus("a".repeat(MAX_NOTE_LENGTH + 1), null);
    expect(status).toMatchObject({ tooLong: true, canSave: false });
  });

  it("treats surrounding whitespace as unchanged, since the server trims it", () => {
    expect(noteDraftStatus("idea\n", "idea").canSave).toBe(false);
    expect(noteDraftStatus("  idea  ", "idea").canSave).toBe(false);
  });

  it("measures the trimmed draft against the limit, as the server does", () => {
    const status = noteDraftStatus(`${"a".repeat(MAX_NOTE_LENGTH)}\n\n`, null);
    expect(status).toMatchObject({ tooLong: false, canSave: true });
  });
});
