import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "~/db/schema";
import { LessonProgressStatus } from "~/db/schema";
import { addOtherCourse, setUpCourse, type Course } from "./fixtures";

const NOW = new Date(2026, 9, 6, 12, 0, 0);

let c: Course;

beforeEach(() => {
  c = setUpCourse();
});

function watch(lessonId: number, positionSeconds: number, createdAt: string) {
  c.db
    .insert(schema.videoWatchEvents)
    .values({
      userId: c.user.id,
      lessonId,
      eventType: "progress",
      positionSeconds,
      createdAt,
    })
    .run();
}

describe("lesson progress", () => {
  it("has no progress for an unopened lesson", () => {
    expect(
      c.viewer.getLessonProgress(c.user.id, c.lessons.first.id)
    ).toBeUndefined();
  });

  it("marks a lesson in progress, then complete", () => {
    c.viewer.markLessonInProgress(c.user.id, c.lessons.first.id);
    expect(
      c.viewer.getLessonProgress(c.user.id, c.lessons.first.id)?.status
    ).toBe(LessonProgressStatus.InProgress);

    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );
    const progress = c.viewer.getLessonProgress(c.user.id, c.lessons.first.id);
    expect(progress?.status).toBe(LessonProgressStatus.Completed);
    expect(progress?.completedAt).toBe(NOW.toISOString());
  });

  it("does not move a completed lesson back to in progress", () => {
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );
    c.viewer.markLessonInProgress(c.user.id, c.lessons.first.id);

    expect(
      c.viewer.getLessonProgress(c.user.id, c.lessons.first.id)?.status
    ).toBe(LessonProgressStatus.Completed);
  });

  it("can complete a lesson that was never started", () => {
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.second.id },
      NOW
    );
    expect(
      c.viewer.getLessonProgress(c.user.id, c.lessons.second.id)?.status
    ).toBe(LessonProgressStatus.Completed);
  });

  it("lists the Student's progress across the whole course, and no one else's", () => {
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );
    c.viewer.markLessonInProgress(c.user.id, c.lessons.third.id);
    c.viewer.markLessonComplete(
      { userId: c.instructor.id, lessonId: c.lessons.second.id },
      NOW
    );

    const rows = c.viewer.getLessonProgressForCourse(c.user.id, c.course.id);
    expect(rows.map((r) => [r.lessonId, r.status]).sort()).toEqual(
      [
        [c.lessons.first.id, LessonProgressStatus.Completed],
        [c.lessons.third.id, LessonProgressStatus.InProgress],
      ].sort()
    );
  });

  it("keeps one progress row when a lesson is reopened", () => {
    c.viewer.markLessonInProgress(c.user.id, c.lessons.first.id);
    c.viewer.markLessonInProgress(c.user.id, c.lessons.first.id);

    expect(
      c.viewer.getLessonProgressForCourse(c.user.id, c.course.id)
    ).toHaveLength(1);
  });

  it("leaves out progress in another course", () => {
    const other = addOtherCourse(c);
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: other.lesson.id },
      NOW
    );
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );

    expect(
      c.viewer
        .getLessonProgressForCourse(c.user.id, c.course.id)
        .map((r) => r.lessonId)
    ).toEqual([c.lessons.first.id]);
  });

  it("lists no progress for a course whose modules have no lessons", () => {
    const other = addOtherCourse(c);
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );
    c.db
      .delete(schema.lessons)
      .where(eq(schema.lessons.id, other.lesson.id))
      .run();

    expect(
      c.viewer.getLessonProgressForCourse(c.user.id, other.course.id)
    ).toEqual([]);
  });

  it("lists no progress for a course with no modules", () => {
    c.viewer.markLessonComplete(
      { userId: c.user.id, lessonId: c.lessons.first.id },
      NOW
    );
    expect(c.viewer.getLessonProgressForCourse(c.user.id, 9999)).toEqual([]);
  });
});

describe("watch position and progress", () => {
  it("starts at zero before any watching", () => {
    expect(c.viewer.getLastWatchPosition(c.user.id, c.lessons.first.id)).toBe(
      0
    );
    expect(
      c.viewer.calculateWatchProgress(
        { userId: c.user.id, lessonId: c.lessons.first.id },
        600
      )
    ).toBe(0);
  });

  it("resumes from the most recent event, not the furthest", () => {
    watch(c.lessons.first.id, 300, "2026-10-06T12:00:00.000Z");
    watch(c.lessons.first.id, 120, "2026-10-06T12:05:00.000Z");

    expect(c.viewer.getLastWatchPosition(c.user.id, c.lessons.first.id)).toBe(
      120
    );
  });

  it("reports the furthest position as a rounded percentage", () => {
    watch(c.lessons.first.id, 300, "2026-10-06T12:00:00.000Z");
    watch(c.lessons.first.id, 120, "2026-10-06T12:05:00.000Z");

    expect(
      c.viewer.calculateWatchProgress(
        { userId: c.user.id, lessonId: c.lessons.first.id },
        900
      )
    ).toBe(33);
  });

  it("caps progress at 100 and treats a zero-length video as 0", () => {
    watch(c.lessons.first.id, 700, "2026-10-06T12:00:00.000Z");
    const ids = { userId: c.user.id, lessonId: c.lessons.first.id };

    expect(c.viewer.calculateWatchProgress(ids, 600)).toBe(100);
    expect(c.viewer.calculateWatchProgress(ids, 0)).toBe(0);
  });
});
