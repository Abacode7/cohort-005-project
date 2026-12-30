import { describe, it, expect, beforeEach } from "vitest";
import { flattenCourseLessons } from "../index.server";
import * as schema from "~/db/schema";
import {
  addComment,
  addOtherCourse,
  setUpCourse,
  type Course,
} from "./fixtures";

let c: Course;

beforeEach(() => {
  c = setUpCourse();
});

describe("getCourseWithDetails", () => {
  it("returns the course with its instructor, category and curriculum in order", () => {
    const course = c.viewer.getCourseWithDetails(c.course.id);

    expect(course?.instructorName).toBe("Test Instructor");
    expect(course?.categoryName).toBe("Programming");
    expect(
      course?.modules.map((m) => [m.title, m.lessons.map((l) => l.title)])
    ).toEqual([
      ["Basics", ["First", "Second"]],
      ["Advanced", ["Third"]],
    ]);
  });

  it("leaves out another course's lessons", () => {
    addOtherCourse(c);
    const course = c.viewer.getCourseWithDetails(c.course.id);
    expect(course?.modules.flatMap((m) => m.lessons)).toHaveLength(3);
  });

  it("returns an empty curriculum for a course with no modules", () => {
    const other = addOtherCourse(c);
    c.db.delete(schema.lessons).run();
    c.db.delete(schema.modules).run();
    expect(c.viewer.getCourseWithDetails(other.course.id)?.modules).toEqual([]);
  });

  it("returns null for an unknown course", () => {
    expect(c.viewer.getCourseWithDetails(9999)).toBeNull();
  });
});

describe("flattenCourseLessons", () => {
  it("lists every lesson in curriculum order with its module", () => {
    const course = c.viewer.getCourseWithDetails(c.course.id);
    if (!course) throw new Error("course missing");

    expect(flattenCourseLessons(course)).toEqual([
      {
        id: c.lessons.first.id,
        title: "First",
        moduleId: c.modules.basics.id,
        moduleTitle: "Basics",
      },
      {
        id: c.lessons.second.id,
        title: "Second",
        moduleId: c.modules.basics.id,
        moduleTitle: "Basics",
      },
      {
        id: c.lessons.third.id,
        title: "Third",
        moduleId: c.modules.advanced.id,
        moduleTitle: "Advanced",
      },
    ]);
  });
});

describe("lookups by id", () => {
  it("finds a lesson, its module, and a user", () => {
    expect(c.viewer.getLessonById(c.lessons.third.id)?.title).toBe("Third");
    expect(c.viewer.getModuleById(c.modules.advanced.id)?.title).toBe(
      "Advanced"
    );
    expect(c.viewer.getUserById(c.user.id)?.name).toBe("Test User");
  });

  it("finds a comment", () => {
    const comment = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Hello",
    });
    expect(c.viewer.getCommentById(comment.id)?.body).toBe("Hello");
  });

  it("returns undefined for an unknown id", () => {
    expect(c.viewer.getLessonById(9999)).toBeUndefined();
    expect(c.viewer.getCommentById(9999)).toBeUndefined();
  });
});
