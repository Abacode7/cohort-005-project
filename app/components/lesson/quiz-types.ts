import type { Route } from "../../routes/+types/courses.$slug.lessons.$lessonId";
import type { FullLessonData } from "./lesson-data";

export type Quiz = NonNullable<FullLessonData["quiz"]>;
export type QuizQuestion = Quiz["questions"][number];

export type QuizResult = Extract<
  NonNullable<Route.ComponentProps["actionData"]>,
  { quizResult: unknown }
>["quizResult"];
export type QuestionResult = QuizResult["questionResults"][number];
