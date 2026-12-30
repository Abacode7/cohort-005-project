import { describe, it, expect, beforeEach } from "vitest";
import { QuestionType } from "~/db/schema";
import { eq } from "drizzle-orm";
import * as schema from "~/db/schema";
import {
  addQuiz,
  addTrueFalseQuiz,
  setUpCourse,
  type Course,
} from "./fixtures";

let c: Course;
let q: ReturnType<typeof addQuiz>;

beforeEach(() => {
  c = setUpCourse();
  // Question 1: multiple choice, "B" correct. Question 2: true/false, "True".
  q = addQuiz(c.db, c.lessons.first.id, [
    {
      type: QuestionType.MultipleChoice,
      options: [
        ["A", false],
        ["B", true],
        ["C", false],
      ],
    },
    {
      type: QuestionType.TrueFalse,
      options: [
        ["True", true],
        ["False", false],
      ],
    },
  ]);
});

const [MC, TF] = [0, 1];

function submit(answers: Record<number, number>) {
  return c.viewer.submitQuiz({ userId: c.user.id, quizId: q.quiz.id }, answers);
}

describe("quiz lookups", () => {
  it("finds the lesson's quiz with its questions and options in order", () => {
    expect(c.viewer.getQuizByLessonId(c.lessons.first.id)?.id).toBe(q.quiz.id);
    expect(c.viewer.getQuizById(q.quiz.id)?.title).toBe("Check yourself");

    const full = c.viewer.getQuizWithQuestions(q.quiz.id);
    expect(full?.questions.map((x) => x.options.length)).toEqual([3, 2]);
  });

  it("finds nothing for a lesson without a quiz or an unknown quiz", () => {
    expect(c.viewer.getQuizByLessonId(c.lessons.second.id)).toBeUndefined();
    expect(c.viewer.getQuizWithQuestions(9999)).toBeNull();
  });
});

describe("submitQuiz", () => {
  it("passes with every answer right and records the attempt", () => {
    const result = submit({
      [q.questions[MC].questionId]: q.questions[MC].ids[1],
      [q.questions[TF].questionId]: q.questions[TF].ids[0],
    });

    expect(result).toMatchObject({
      score: 1,
      passed: true,
      grade: "A",
      totalCorrect: 1 + 1,
      totalQuestions: 2,
    });
    expect(c.viewer.getBestAttempt(c.user.id, q.quiz.id)?.id).toBe(
      result?.attemptId
    );
  });

  it("marks a wrong answer and shows the correct option", () => {
    const result = submit({
      [q.questions[MC].questionId]: q.questions[MC].ids[0],
      [q.questions[TF].questionId]: q.questions[TF].ids[0],
    });

    expect(result?.score).toBe(0.5);
    expect(result?.passed).toBe(false);
    expect(result?.grade).toBe("F");
    expect(result?.questionResults[MC]).toEqual({
      questionId: q.questions[MC].questionId,
      correct: false,
      selectedOptionId: q.questions[MC].ids[0],
      correctOptionId: q.questions[MC].ids[1],
    });
  });

  it("counts an unanswered question as wrong, with no correct option shown", () => {
    const result = submit({
      [q.questions[TF].questionId]: q.questions[TF].ids[0],
    });

    expect(result?.totalCorrect).toBe(1);
    expect(result?.questionResults[MC]).toEqual({
      questionId: q.questions[MC].questionId,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    });
  });

  it("returns null for an unknown quiz", () => {
    expect(
      c.viewer.submitQuiz({ userId: c.user.id, quizId: 9999 }, {})
    ).toBeNull();
  });

  it("keeps the best attempt across retakes", () => {
    submit({
      [q.questions[MC].questionId]: q.questions[MC].ids[1],
      [q.questions[TF].questionId]: q.questions[TF].ids[0],
    });
    submit({});

    expect(c.viewer.getBestAttempt(c.user.id, q.quiz.id)?.score).toBe(1);
  });
});

describe("grading", () => {
  // Ten true/false questions, so k right answers scores exactly k / 10.
  function scoreWithRight(right: number) {
    const ten = addTrueFalseQuiz(c.db, c.lessons.second.id, 10);
    const answers = Object.fromEntries(
      ten.questions.map((question, i) => [
        question.questionId,
        question.ids[i < right ? 0 : 1],
      ])
    );
    return c.viewer.submitQuiz(
      { userId: c.user.id, quizId: ten.quiz.id },
      answers
    );
  }

  it.each([
    [10, "A"],
    [9, "A"],
    [8, "B"],
    [7, "C"],
    [6, "D"],
    [5, "F"],
  ])("gives %i out of 10 a grade of %s", (right, grade) => {
    expect(scoreWithRight(right)?.grade).toBe(grade);
  });

  it("passes at the quiz's own passing score of 70%", () => {
    expect(scoreWithRight(6)?.passed).toBe(false);
    expect(scoreWithRight(7)?.passed).toBe(true);
  });

  it("scores a quiz with no questions as 0, not NaN", () => {
    const empty = addQuiz(c.db, c.lessons.third.id, []);
    const result = c.viewer.submitQuiz(
      { userId: c.user.id, quizId: empty.quiz.id },
      {}
    );
    expect(result?.score).toBe(0);
    expect(result?.passed).toBe(false);
  });

  it("stores each given answer against the attempt, skipping blanks", () => {
    const result = submit({
      [q.questions[TF].questionId]: q.questions[TF].ids[1],
    });
    const stored = c.db
      .select()
      .from(schema.quizAnswers)
      .where(eq(schema.quizAnswers.attemptId, result?.attemptId ?? -1))
      .all();

    expect(stored.map((a) => [a.questionId, a.selectedOptionId])).toEqual([
      [q.questions[TF].questionId, q.questions[TF].ids[1]],
    ]);
  });
});
