import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { createCoursePermissions } from "../course-permissions.server";
import { createFixtures, signedInRequest, type Fixtures } from "./fixtures";

let db: TestDb;
let permissions: ReturnType<typeof createCoursePermissions>;
let base: ReturnType<typeof seedBaseData>;
let fixtures: Fixtures;
let moduleId: number;
let lessonId: number;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
  permissions = createCoursePermissions(db);
  fixtures = createFixtures(db, base);
  moduleId = fixtures.addModule().id;
  lessonId = fixtures.addLesson(moduleId).id;
  fixtures.enroll(base.user.id);
});

function setStatus(status: schema.CourseStatus) {
  db.update(schema.courses)
    .set({ status })
    .where(eq(schema.courses.id, base.course.id))
    .run();
}

/** Signed out, an enrolled Student, and an Instructor of some other course. */
function outsiders() {
  return [null, fixtures.student(), fixtures.addPerson("instructor")];
}

function editors() {
  return [fixtures.owningInstructor(), fixtures.addPerson("platform-admin")];
}

describe("Draft courses", () => {
  it("hides the lesson from everyone but the owning Instructor and Platform Admins", () => {
    setStatus(schema.CourseStatus.Draft);

    for (const person of outsiders()) {
      for (const ref of [
        { lessonId },
        { slug: "test-course", lessonId },
        { courseId: base.course.id, lessonId },
      ]) {
        expect(permissions.decide(person, ref)).toEqual({ found: false });
      }
    }
  });

  it("shows the lesson to the owning Instructor and Platform Admins", () => {
    setStatus(schema.CourseStatus.Draft);

    for (const person of editors()) {
      expect(permissions.decide(person, { lessonId })).toMatchObject({
        found: true,
        view: { allowed: true },
        manage: { allowed: true },
      });
    }
  });

  it("hides a module from everyone but the owning Instructor and Platform Admins", () => {
    setStatus(schema.CourseStatus.Draft);
    const ref = { slug: "test-course", moduleId };

    for (const person of outsiders()) {
      expect(permissions.decide(person, ref)).toEqual({ found: false });
    }
    for (const person of editors()) {
      expect(permissions.decide(person, ref)).toMatchObject({ found: true });
    }
  });

  it("says whether a Person may be shown the course's lessons", () => {
    const course = { slug: "test-course" };
    setStatus(schema.CourseStatus.Draft);

    for (const person of outsiders()) {
      expect(permissions.decide(person, course)).toMatchObject({
        lessonsVisible: false,
      });
    }
    for (const person of editors()) {
      expect(permissions.decide(person, course)).toMatchObject({
        lessonsVisible: true,
      });
    }

    setStatus(schema.CourseStatus.Archived);
    for (const person of outsiders()) {
      expect(permissions.decide(person, course)).toMatchObject({
        lessonsVisible: true,
      });
    }
  });

  it("picks out the lessons a Person may be shown from a list spanning courses", () => {
    const published = db
      .insert(schema.courses)
      .values({
        ...base.course,
        id: undefined,
        slug: "published-course",
      })
      .returning()
      .get();
    const publishedLessonId = fixtures.addLesson(
      fixtures.addModule(published.id).id
    ).id;
    setStatus(schema.CourseStatus.Draft);
    const listed = [lessonId, publishedLessonId, 9999];

    for (const person of outsiders()) {
      expect(permissions.visibleLessonIds(person, listed)).toEqual(
        new Set([publishedLessonId])
      );
    }
    for (const person of editors()) {
      expect(permissions.visibleLessonIds(person, listed)).toEqual(
        new Set([lessonId, publishedLessonId])
      );
    }
  });

  it("treats Published and Archived courses alike", () => {
    for (const status of [
      schema.CourseStatus.Published,
      schema.CourseStatus.Archived,
    ]) {
      setStatus(status);

      expect(
        permissions.decide(fixtures.student(), { lessonId })
      ).toMatchObject({
        found: true,
        view: { allowed: true },
        take: { allowed: true },
      });
      expect(permissions.decide(null, { lessonId })).toMatchObject({
        found: true,
      });
    }
  });

  it("leaves a reference that names no lesson or module alone", () => {
    setStatus(schema.CourseStatus.Draft);

    expect(
      permissions.decide(fixtures.student(), { slug: "test-course" })
    ).toMatchObject({ found: true, take: { allowed: true } });
  });

  it("refuses an enrolled Student's reads and writes on the lesson with 404", async () => {
    setStatus(schema.CourseStatus.Draft);
    const request = await signedInRequest(base.user.id);

    for (const capability of ["view", "take", "manage"] as const) {
      await expect(
        permissions.requireCapability(request, capability, { lessonId })
      ).rejects.toMatchObject({ init: { status: 404 } });
    }
  });
});
