import { db } from "~/db";
import type { Db, Person } from "./lib/person";
import {
  decide,
  getCourseDecisions,
  requireCapability,
  visibleLessonIds,
  type Capability,
  type CourseRef,
} from "./lib/course-permissions";

export type {
  Capability,
  Course,
  CourseDecisions,
  CourseRef,
  Decision,
  DenialReason,
} from "./lib/course-permissions";

/**
 * The course permissions entry point bound to a database. The app uses
 * `coursePermissions`, which reads the app database; tests build their own
 * against a test database.
 *
 * Capabilities:
 * - view: the owning Instructor, a Platform Admin, or an Enrollment not under
 *   Country Lock.
 * - take: an Enrollment not under Country Lock. No exemption for the owning
 *   Instructor or Platform Admins.
 * - manage: the owning Instructor (whatever their role) or a Platform Admin.
 *
 * A Draft course's lessons are shown only to the owning Instructor and
 * Platform Admins, an enrolled Student not included: a reference naming a
 * lesson or module is not found, `lessonsVisible` is false, and
 * `visibleLessonIds` leaves them out. Archived courses behave like Published
 * ones.
 */
export function createCoursePermissions(database: Db) {
  return {
    /**
     * May this Person (or nobody) view, take or manage the course? Synchronous
     * and never throws. Gives `{ found: false }` when the course doesn't
     * exist, an id is malformed, a lesson or module named alongside it
     * isn't in that course, or it names a lesson or module of a Draft course
     * hidden from this Person.
     */
    decide(person: Person | null, courseRef: CourseRef) {
      return decide(database, person, courseRef);
    },

    /**
     * Which of these lessons the Person may be shown. For lists that span
     * courses, like the Saved page.
     */
    visibleLessonIds(person: Person | null, lessonIds: number[]) {
      return visibleLessonIds(database, person, lessonIds);
    },

    /**
     * Every decision for the Person making this request, without throwing.
     * For pages that choose what to show, like the lesson page.
     */
    getCourseDecisions(request: Request, courseRef: CourseRef) {
      return getCourseDecisions(database, request, courseRef);
    },

    /**
     * Refuses unless the Person making this request has the capability.
     * Throws 404 (course not found), then 401 (signed out), then 403.
     * Returns the Person and the course.
     */
    requireCapability(
      request: Request,
      capability: Capability,
      courseRef: CourseRef
    ) {
      return requireCapability(database, request, capability, courseRef);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const coursePermissions = /* @__PURE__ */ createCoursePermissions(db);
