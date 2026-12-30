import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { QuestionType } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLessonViewer } from "../index.server";

/**
 * A course with two modules — "Basics" (lessons 1 and 2) and "Advanced"
 * (lesson 3) — and a viewer bound to the same test database.
 */
export function setUpCourse() {
  const db = createTestDb();
  const base = seedBaseData(db);
  const [basics, advanced] = ["Basics", "Advanced"].map((title, i) =>
    db
      .insert(schema.modules)
      .values({ courseId: base.course.id, title, position: i + 1 })
      .returning()
      .get()
  );
  const lessonIn = (moduleId: number, title: string, position: number) =>
    db
      .insert(schema.lessons)
      .values({ moduleId, title, position })
      .returning()
      .get();
  // Inserted out of order so ordering by position is visible.
  const second = lessonIn(basics.id, "Second", 2);
  const first = lessonIn(basics.id, "First", 1);
  const third = lessonIn(advanced.id, "Third", 1);

  return {
    db,
    ...base,
    modules: { basics, advanced },
    lessons: { first, second, third },
    viewer: createLessonViewer(db),
  };
}

export type Course = ReturnType<typeof setUpCourse>;

export function addComment(
  db: TestDb,
  values: {
    lessonId: number;
    userId: number;
    body: string;
    parentId?: number;
    deletedAt?: string;
  }
) {
  return db
    .insert(schema.comments)
    .values({ ...values, body: markdown(values.body) })
    .returning()
    .get();
}

/**
 * A quiz on `lessonId`. Each question lists its options; the option marked
 * `true` is the correct one. Returns the quiz and option ids by question.
 */
export function addQuiz(
  db: TestDb,
  lessonId: number,
  questions: Array<{ type: QuestionType; options: Array<[string, boolean]> }>
) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check yourself", passingScore: 0.7 })
    .returning()
    .get();

  const optionIds = questions.map((question, i) => {
    const row = db
      .insert(schema.quizQuestions)
      .values({
        quizId: quiz.id,
        questionText: `Question ${i + 1}`,
        questionType: question.type,
        position: i + 1,
      })
      .returning()
      .get();
    const ids = question.options.map(
      ([optionText, isCorrect]) =>
        db
          .insert(schema.quizOptions)
          .values({ questionId: row.id, optionText, isCorrect })
          .returning()
          .get().id
    );
    return { questionId: row.id, ids };
  });

  return { quiz, questions: optionIds };
}

/** Another course by the same instructor, with one module and one lesson. */
export function addOtherCourse(c: Course) {
  const course = c.db
    .insert(schema.courses)
    .values({
      title: "Other Course",
      slug: "other-course",
      description: "Another course",
      salesCopy: markdown("Another course."),
      instructorId: c.instructor.id,
      categoryId: c.category.id,
      status: schema.CourseStatus.Published,
    })
    .returning()
    .get();
  const module = c.db
    .insert(schema.modules)
    .values({ courseId: course.id, title: "Elsewhere", position: 1 })
    .returning()
    .get();
  const lesson = c.db
    .insert(schema.lessons)
    .values({ moduleId: module.id, title: "Other lesson", position: 1 })
    .returning()
    .get();
  return { course, module, lesson };
}

/** A true/false quiz of `count` questions; the first option is correct. */
export function addTrueFalseQuiz(db: TestDb, lessonId: number, count: number) {
  return addQuiz(
    db,
    lessonId,
    Array.from({ length: count }, () => ({
      type: QuestionType.TrueFalse,
      options: [
        ["True", true],
        ["False", false],
      ] as Array<[string, boolean]>,
    }))
  );
}
