import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { CourseStatus, UserRole } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLanding, FEATURED_COURSE_LIMIT } from "../index.server";

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
});

function landingPage() {
  return createLanding(db).get();
}

// ─── Fixtures ───
// Nothing writes courses, modules or lessons through a service yet, so rows
// go in directly. Kept in one place so a schema change touches only this block.

// seedBaseData dates its course at the real "now", so a course meant to
// outrank it in the featured list is dated in the far future.

let slugCounter = 0;

function addInstructor(name: string) {
  return db
    .insert(schema.users)
    .values({
      name,
      email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
      role: UserRole.Instructor,
    })
    .returning()
    .get();
}

function addCourse(
  title: string,
  {
    status = CourseStatus.Published,
    instructorId = base.instructor.id,
    createdAt = "2026-01-01T00:00:00.000Z",
  }: { status?: CourseStatus; instructorId?: number; createdAt?: string } = {}
) {
  slugCounter += 1;
  return db
    .insert(schema.courses)
    .values({
      title,
      slug: `landing-course-${slugCounter}`,
      description: `${title} description`,
      salesCopy: markdown(title),
      instructorId,
      categoryId: base.category.id,
      status,
      createdAt,
    })
    .returning()
    .get();
}

function addLessons(courseId: number, count: number) {
  const mod = db
    .insert(schema.modules)
    .values({ courseId, title: "Module", position: 1 })
    .returning()
    .get();
  for (let i = 0; i < count; i++) {
    db.insert(schema.lessons)
      .values({ moduleId: mod.id, title: `Lesson ${i + 1}`, position: i + 1 })
      .run();
  }
}

function addCategory(name: string) {
  db.insert(schema.categories).values({ name, slug: name.toLowerCase() }).run();
}

describe("landing stats", () => {
  it("counts only published courses and the instructors who teach them", () => {
    const other = addInstructor("Olive Other");
    const drafter = addInstructor("Dee Drafter");
    addCourse("Second", { instructorId: other.id });
    addCourse("Third");
    addCourse("Draft", {
      status: CourseStatus.Draft,
      instructorId: drafter.id,
    });
    addCourse("Old", {
      status: CourseStatus.Archived,
      instructorId: drafter.id,
    });

    const { stats } = landingPage();

    expect(stats.courses).toBe(3);
    expect(stats.instructors).toBe(2);
  });

  it("counts lessons in published courses only, across modules", () => {
    addLessons(base.course.id, 2);
    addLessons(base.course.id, 3);
    const draft = addCourse("Draft", { status: CourseStatus.Draft });
    addLessons(draft.id, 7);

    expect(landingPage().stats.lessons).toBe(5);
  });

  it("counts every category", () => {
    addCategory("Design");
    addCategory("Data");

    expect(landingPage().stats.categories).toBe(3);
  });

  it("reports zeros for an empty catalogue", () => {
    const empty = createTestDb();

    expect(createLanding(empty).get()).toEqual({
      featuredCourses: [],
      stats: { courses: 0, lessons: 0, instructors: 0, categories: 0 },
    });
  });

  it("counts past the featured limit", () => {
    for (let i = 0; i < 60; i++) addCourse(`Course ${i}`);

    expect(landingPage().stats.courses).toBe(61);
  });
});

describe("featured courses", () => {
  it("lists the newest published courses first, up to the limit", () => {
    addCourse("Oldest", { createdAt: "3001-01-01T00:00:00.000Z" });
    addCourse("Newest", { createdAt: "3003-01-01T00:00:00.000Z" });
    addCourse("Middle", { createdAt: "3002-01-01T00:00:00.000Z" });
    addCourse("Newer draft", {
      status: CourseStatus.Draft,
      createdAt: "3004-01-01T00:00:00.000Z",
    });

    const titles = landingPage().featuredCourses.map((c) => c.title);

    expect(FEATURED_COURSE_LIMIT).toBe(3);
    expect(titles).toEqual(["Newest", "Middle", "Oldest"]);
  });

  it("carries the instructor, category and the course's own lesson count", () => {
    const course = addCourse("Featured", {
      createdAt: "3003-01-01T00:00:00.000Z",
    });
    addLessons(course.id, 4);
    addLessons(base.course.id, 9);

    const [featured] = landingPage().featuredCourses;

    expect(featured).toEqual({
      id: course.id,
      title: "Featured",
      slug: course.slug,
      description: "Featured description",
      coverImageUrl: null,
      instructorName: "Test Instructor",
      categoryName: "Programming",
      lessonCount: 4,
    });
  });

  it("gives a course with no lessons a count of zero", () => {
    const [featured] = landingPage().featuredCourses;

    expect(featured.lessonCount).toBe(0);
  });
});
