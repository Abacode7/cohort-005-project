import { describe, it, expect, beforeEach } from "vitest";
import * as schema from "~/db/schema";
import { UserRole } from "~/db/schema";
import { renderThread } from "../index.server";
import { addComment, setUpCourse, type Course } from "./fixtures";

let c: Course;

beforeEach(() => {
  c = setUpCourse();
});

describe("getLessonThread", () => {
  it("nests replies under their question and flags the instructor", () => {
    const question = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Why?",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.instructor.id,
      body: "Because.",
      parentId: question.id,
    });

    const thread = c.viewer.getLessonThread(c.lessons.first.id);

    expect(thread).toHaveLength(1);
    expect(thread[0].body).toBe("Why?");
    expect(thread[0].author.isInstructor).toBe(false);
    expect(thread[0].replies.map((r) => r.body)).toEqual(["Because."]);
    expect(thread[0].replies[0].author.isInstructor).toBe(true);
  });

  it("flags a platform admin's comment", () => {
    const admin = c.db
      .insert(schema.users)
      .values({
        name: "Admin",
        email: "admin@example.com",
        role: UserRole.Admin,
      })
      .returning()
      .get();
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: admin.id,
      body: "Moderating",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Asking",
    });

    const thread = c.viewer.getLessonThread(c.lessons.first.id);
    expect(thread.map((t) => t.author.isPlatformAdmin)).toEqual([true, false]);
  });

  it("is empty for an unknown lesson", () => {
    expect(c.viewer.getLessonThread(9999)).toEqual([]);
  });

  it("only shows comments on this lesson", () => {
    addComment(c.db, {
      lessonId: c.lessons.second.id,
      userId: c.user.id,
      body: "Elsewhere",
    });
    expect(c.viewer.getLessonThread(c.lessons.first.id)).toEqual([]);
  });

  it("keeps a deleted question that has replies, with its body blanked", () => {
    const question = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Secret",
      deletedAt: "2026-10-06T12:00:00.000Z",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.instructor.id,
      body: "Answer",
      parentId: question.id,
    });

    const [shown] = c.viewer.getLessonThread(c.lessons.first.id);
    expect(shown.deleted).toBe(true);
    expect(shown.body).toBe("");
    expect(shown.replies).toHaveLength(1);
  });

  it("drops a deleted question with no replies, and deleted replies", () => {
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Gone",
      deletedAt: "2026-10-06T12:00:00.000Z",
    });
    const kept = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Kept",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Retracted",
      parentId: kept.id,
      deletedAt: "2026-10-06T12:00:00.000Z",
    });

    const thread = c.viewer.getLessonThread(c.lessons.first.id);
    expect(thread.map((t) => t.body)).toEqual(["Kept"]);
    expect(thread[0].replies).toEqual([]);
  });
});

describe("renderThread", () => {
  it("renders nothing for a deleted question kept for its replies", async () => {
    const question = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "Secret",
      deletedAt: "2026-10-06T12:00:00.000Z",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.instructor.id,
      body: "Answer",
      parentId: question.id,
    });

    const [rendered] = await renderThread(
      c.viewer.getLessonThread(c.lessons.first.id)
    );
    expect(rendered.bodyHtml).toBe("");
    expect(rendered.replies[0].bodyHtml).toContain("Answer");
  });

  it("renders bodies to sanitised HTML, replies included", async () => {
    const question = addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.user.id,
      body: "**bold** <script>alert(1)</script>",
    });
    addComment(c.db, {
      lessonId: c.lessons.first.id,
      userId: c.instructor.id,
      body: "_reply_",
      parentId: question.id,
    });

    const [rendered] = await renderThread(
      c.viewer.getLessonThread(c.lessons.first.id)
    );

    expect(rendered.bodyHtml).toContain("<strong>bold</strong>");
    expect(rendered.bodyHtml).not.toContain("<script>");
    expect(rendered.replies[0].bodyHtml).toContain("<em>reply</em>");
  });
});
