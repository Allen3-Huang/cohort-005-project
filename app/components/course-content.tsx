import { Link } from "react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { CheckCircle2, Circle, Clock, Pencil, PlayCircle } from "lucide-react";
import { LessonProgressStatus } from "~/db/schema";
import { formatDuration } from "~/lib/utils";

type Lesson = {
  id: number;
  title: string;
  durationMinutes: number | null;
};

type Module = { id: number; title: string; lessons: Lesson[] };

type Viewer = {
  course: { id: number; slug: string };
  canView: boolean;
  isInstructor: boolean;
  lessonProgressMap: Record<number, string>;
};

export function CourseContent({
  course,
  ...viewer
}: Omit<Viewer, "course"> & {
  course: Viewer["course"] & { modules: Module[] };
}) {
  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold">Course Content</h2>
      {course.modules.length === 0 ? (
        <p className="text-muted-foreground">
          No content has been added to this course yet.
        </p>
      ) : (
        <div className="space-y-4">
          {course.modules.map((mod) => (
            <ModuleCard key={mod.id} mod={mod} course={course} {...viewer} />
          ))}
        </div>
      )}
    </div>
  );
}

function ModuleCard({ mod, ...viewer }: Viewer & { mod: Module }) {
  return (
    <Card>
      <CardHeader>
        <h3 className="font-semibold">
          <Link
            to={`/courses/${viewer.course.slug}/${mod.id}`}
            className="hover:underline"
          >
            {mod.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">
          {mod.lessons.length} lessons
        </p>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {mod.lessons.map((lesson) => (
            <li key={lesson.id}>
              <LessonRow lesson={lesson} {...viewer} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const ROW = "flex items-center gap-3 px-3 py-2 text-sm";

/** A link to the editor or the lesson, or plain text for someone locked out. */
function LessonRow({
  lesson,
  course,
  canView,
  isInstructor,
  lessonProgressMap,
}: Viewer & { lesson: Lesson }) {
  const label = (
    <>
      <span className="flex-1">{lesson.title}</span>
      {lesson.durationMinutes && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="size-3" />
          {formatDuration(lesson.durationMinutes, true, false, false)}
        </span>
      )}
    </>
  );

  if (isInstructor) {
    return (
      <Link
        to={`/instructor/${course.id}/lessons/${lesson.id}`}
        className={`${ROW} rounded-md hover:bg-muted`}
      >
        <Pencil className="size-4 shrink-0 text-muted-foreground" />
        {label}
      </Link>
    );
  }

  if (!canView) {
    return (
      <div className={ROW}>
        <Circle className="size-4 shrink-0 text-muted-foreground" />
        {label}
      </div>
    );
  }

  return (
    <Link
      to={`/courses/${course.slug}/lessons/${lesson.id}`}
      className={`${ROW} rounded-md hover:bg-muted`}
    >
      <ProgressIcon status={lessonProgressMap[lesson.id]} />
      {label}
    </Link>
  );
}

function ProgressIcon({ status }: { status: string | undefined }) {
  if (status === LessonProgressStatus.Completed) {
    return <CheckCircle2 className="size-4 shrink-0 text-green-500" />;
  }
  if (status === LessonProgressStatus.InProgress) {
    return <PlayCircle className="size-4 shrink-0 text-blue-500" />;
  }
  return <Circle className="size-4 shrink-0 text-muted-foreground" />;
}
