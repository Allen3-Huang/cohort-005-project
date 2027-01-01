import { describe, it, expect } from "vitest";
import { submitQuizSchema } from "../action-schemas";

describe("submitQuizSchema", () => {
  it("coerces a posted quiz id to a number", () => {
    expect(
      submitQuizSchema.parse({ intent: "submit-quiz", quizId: "7" })
    ).toEqual({ intent: "submit-quiz", quizId: 7 });
  });

  it("rejects an empty quiz id rather than reading it as quiz 0", () => {
    expect(
      submitQuizSchema.safeParse({ intent: "submit-quiz", quizId: "" }).success
    ).toBe(false);
  });

  it("rejects a non-integer quiz id", () => {
    expect(
      submitQuizSchema.safeParse({ intent: "submit-quiz", quizId: "1.5" })
        .success
    ).toBe(false);
  });

  it("rejects another intent", () => {
    expect(
      submitQuizSchema.safeParse({ intent: "save-note", quizId: "7" }).success
    ).toBe(false);
  });
});
