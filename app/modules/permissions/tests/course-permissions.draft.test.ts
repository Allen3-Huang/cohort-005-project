import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { setCurrentUserId } from "~/lib/session";
import { createCoursePermissions } from "../course-permissions.server";
import type { Person } from "../person.server";

let db: TestDb;
let permissions: ReturnType<typeof createCoursePermissions>;
let base: ReturnType<typeof seedBaseData>;
let lessonId: number;

/** An enrolled Student, and a lesson in their course. */
beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
  permissions = createCoursePermissions(db);
  const mod = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "A module", position: 1 })
    .returning()
    .get();
  lessonId = db
    .insert(schema.lessons)
    .values({ moduleId: mod.id, title: "A lesson", position: 1 })
    .returning()
    .get().id;
  db.insert(schema.enrollments)
    .values({ userId: base.user.id, courseId: base.course.id })
    .run();
});

function setStatus(status: schema.CourseStatus) {
  db.update(schema.courses)
    .set({ status })
    .where(eq(schema.courses.id, base.course.id))
    .run();
}

function addPerson(role: schema.UserRole, as: Person["role"]): Person {
  const user = db
    .insert(schema.users)
    .values({ name: as, email: `${as}@other.example.com`, role })
    .returning()
    .get();
  return { id: user.id, role: as, country: null };
}

function student(): Person {
  return { id: base.user.id, role: "student", country: null };
}

async function signedInRequest(userId: number) {
  const url = "http://localhost:3000/";
  const setCookie = await setCurrentUserId(new Request(url), userId);
  return new Request(url, { headers: { Cookie: setCookie.split(";")[0] } });
}

describe("Draft courses", () => {
  it("hides the lesson from everyone but the owning Instructor and Platform Admins", () => {
    setStatus(schema.CourseStatus.Draft);
    const otherInstructor = addPerson(schema.UserRole.Instructor, "instructor");

    for (const person of [student(), otherInstructor, null]) {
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
    const owner: Person = {
      id: base.instructor.id,
      role: "instructor",
      country: null,
    };
    const admin = addPerson(schema.UserRole.Admin, "platform-admin");

    for (const person of [owner, admin]) {
      expect(permissions.decide(person, { lessonId })).toMatchObject({
        found: true,
        view: { allowed: true },
        manage: { allowed: true },
      });
    }
  });

  it("treats Published and Archived courses alike", () => {
    for (const status of [
      schema.CourseStatus.Published,
      schema.CourseStatus.Archived,
    ]) {
      setStatus(status);

      expect(permissions.decide(student(), { lessonId })).toMatchObject({
        found: true,
        view: { allowed: true },
        take: { allowed: true },
      });
      expect(permissions.decide(null, { lessonId })).toMatchObject({
        found: true,
      });
    }
  });

  it("leaves a reference that names no lesson alone", () => {
    setStatus(schema.CourseStatus.Draft);

    expect(
      permissions.decide(student(), { slug: "test-course" })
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
