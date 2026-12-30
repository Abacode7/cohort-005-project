import { db } from "~/db";
import * as course from "./lib/course";
import type { Db } from "./lib/course";
import * as progress from "./lib/progress";
import * as quiz from "./lib/quiz";
import { getLessonThread } from "./lib/thread";

export { flattenCourseLessons, type FlatLesson } from "./lib/course";
export { renderThread, type ThreadComment } from "./lib/thread";
export type { Db };

type Ids = { userId: number; lessonId: number };

/**
 * The reads and writes behind the lesson page: the course and its
 * curriculum, the Student's progress and watch position, the Discussion
 * thread, and quizzes. The app uses `lessonViewer`, which reads the app
 * database; tests build their own against a test database.
 */
export function createLessonViewer(database: Db) {
  return {
    getCourseWithDetails: (id: number) =>
      course.getCourseWithDetails(database, id),
    getLessonById: (id: number) => course.getLessonById(database, id),
    getModuleById: (id: number) => course.getModuleById(database, id),
    getUserById: (id: number) => course.getUserById(database, id),
    getCommentById: (id: number) => course.getCommentById(database, id),
    getLessonProgress: (userId: number, lessonId: number) =>
      progress.getLessonProgress(database, userId, lessonId),
    getLessonProgressForCourse: (userId: number, courseId: number) =>
      progress.getLessonProgressForCourse(database, userId, courseId),
    markLessonComplete: (userId: number, lessonId: number) =>
      progress.markLessonComplete(database, userId, lessonId),
    markLessonInProgress: (userId: number, lessonId: number) =>
      progress.markLessonInProgress(database, userId, lessonId),
    getLastWatchPosition: (userId: number, lessonId: number) =>
      progress.getLastWatchPosition(database, userId, lessonId),
    calculateWatchProgress: (ids: Ids, videoDurationSeconds: number) =>
      progress.calculateWatchProgress(database, ids, videoDurationSeconds),
    getLessonThread: (lessonId: number) => getLessonThread(database, lessonId),
    getQuizById: (id: number) => quiz.getQuizById(database, id),
    getQuizByLessonId: (lessonId: number) =>
      quiz.getQuizByLessonId(database, lessonId),
    getQuizWithQuestions: (quizId: number) =>
      quiz.getQuizWithQuestions(database, quizId),
    getBestAttempt: (userId: number, quizId: number) =>
      quiz.getBestAttempt(database, userId, quizId),
    submitQuiz: (
      attempt: { userId: number; quizId: number },
      selectedAnswers: Record<number, number>
    ) => quiz.computeResult(database, attempt, selectedAnswers),
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const lessonViewer = /* @__PURE__ */ createLessonViewer(db);
