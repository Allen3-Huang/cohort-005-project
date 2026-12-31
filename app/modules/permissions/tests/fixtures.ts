import type { seedBaseData, TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { setCurrentUserId } from "~/lib/session";
import type { Person } from "../person.server";

const USER_ROLES: Record<Person["role"], schema.UserRole> = {
  student: schema.UserRole.Student,
  instructor: schema.UserRole.Instructor,
  "platform-admin": schema.UserRole.Admin,
};

export function makeRequest(headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/", { headers });
}

/** Signs in through the real session cookie, as the DevUI panel does. */
export async function signedInRequest(userId: number, headerCountry?: string) {
  const setCookie = await setCurrentUserId(makeRequest(), userId);
  const headers: Record<string, string> = { Cookie: setCookie.split(";")[0] };
  if (headerCountry) headers["CF-IPCountry"] = headerCountry;
  return makeRequest(headers);
}

export function asPerson(
  user: { id: number },
  role: Person["role"],
  country: string | null = null
): Person {
  return { id: user.id, role, country };
}

/** Enrollments, modules and lessons, in the seeded course unless told. */
function createContentFixtures(
  db: TestDb,
  base: ReturnType<typeof seedBaseData>
) {
  return {
    enroll(userId: number, courseId = base.course.id) {
      db.insert(schema.enrollments).values({ userId, courseId }).run();
    },
    addModule(courseId = base.course.id) {
      return db
        .insert(schema.modules)
        .values({ courseId, title: "A module", position: 1 })
        .returning()
        .get();
    },
    addLesson(moduleId: number) {
      return db
        .insert(schema.lessons)
        .values({ moduleId, title: "A lesson", position: 1 })
        .returning()
        .get();
    },
  };
}

export type Fixtures = ReturnType<typeof createFixtures>;

export function createFixtures(
  db: TestDb,
  base: ReturnType<typeof seedBaseData>
) {
  let peopleAdded = 0;

  function addUser(
    name: string,
    role: schema.UserRole = schema.UserRole.Student
  ) {
    return db
      .insert(schema.users)
      .values({ name, email: `${name.replace(/ /g, ".")}@example.com`, role })
      .returning()
      .get();
  }

  /** A new user, as the Person they are when signed in. */
  function addPerson(
    personRole: Person["role"],
    country: string | null = null
  ): Person {
    peopleAdded += 1;
    const user = addUser(
      `Another ${personRole} ${peopleAdded}`,
      USER_ROLES[personRole]
    );
    return asPerson(user, personRole, country);
  }

  return {
    addUser,
    addPerson,
    student(country: string | null = null) {
      return asPerson(base.user, "student", country);
    },
    owningInstructor(country: string | null = null) {
      return asPerson(base.instructor, "instructor", country);
    },
    ...createContentFixtures(db, base),
  };
}
