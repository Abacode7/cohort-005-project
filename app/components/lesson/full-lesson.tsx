import { useCallback, useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { CommentThread } from "~/components/comment-thread";
import { YouTubePlayer } from "~/components/youtube-player";
import { CurriculumSidebar } from "./curriculum-sidebar";
import { LessonBreadcrumb } from "./lesson-breadcrumb";
import { LessonCompletion } from "./lesson-completion";
import { LessonContent } from "./lesson-content";
import type { FullLessonData } from "./lesson-data";
import { LessonHeader } from "./lesson-header";
import { LessonNote } from "./lesson-note";
import { LessonPager } from "./lesson-pager";
import { QuizSection } from "./quiz-section";

const AUTOPLAY_KEY = "cadence-autoplay";

function useAutoplay() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(AUTOPLAY_KEY) === "true");
    } catch {
      /* silently fail */
    }
  }, []);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOPLAY_KEY, String(next));
      } catch {
        /* silently fail */
      }
      return next;
    });
  }, []);

  return [enabled, toggle] as const;
}

export function FullLesson({ data }: { data: FullLessonData }) {
  const { course, lesson } = data;

  return (
    <div className="flex">
      <CurriculumSidebar
        course={course}
        curriculum={data.curriculum}
        currentLessonId={lesson.id}
        lessonProgressMap={data.lessonProgressMap}
        enrolled={data.enrolled}
      />

      <div className="flex-1 p-6 lg:p-8">
        <LessonBreadcrumb
          course={course}
          mod={data.module}
          lessonTitle={lesson.title}
        />

        <div className="mx-auto max-w-4xl">
          <LessonBody data={data} />
        </div>
      </div>
    </div>
  );
}

function LessonBody({ data }: { data: FullLessonData }) {
  const { lesson, enrolled, currentUserId } = data;
  const quizFetcher = useFetcher({ key: `quiz-${lesson.id}` });
  const signedIn = currentUserId !== null;

  return (
    <>
      <LessonHeader
        lesson={lesson}
        bookmarked={data.bookmarked}
        signedIn={signedIn}
      />

      <LessonMedia data={data} />

      {data.quiz && enrolled && signedIn && (
        <QuizSection
          quiz={data.quiz}
          bestAttempt={data.bestAttempt}
          quizResult={quizFetcher.data?.quizResult ?? null}
          quizFetcher={quizFetcher}
          isSubmitting={quizFetcher.state !== "idle"}
        />
      )}

      {enrolled && signedIn && (
        <LessonCompletion
          courseSlug={data.course.slug}
          lessonId={lesson.id}
          lessonStatus={data.lessonStatus}
          nextLesson={data.nextLesson}
        />
      )}

      {/* Questions & Discussion — confidential to people with access */}
      <CommentThread
        comments={data.comments}
        currentUserId={currentUserId}
        canModerate={data.canModerate}
        canPost
        instructorName={data.instructorName}
      />

      <LessonPager
        course={data.course}
        prevLesson={data.prevLesson}
        nextLesson={data.nextLesson}
      />
    </>
  );
}

function LessonMedia({ data }: { data: FullLessonData }) {
  const { lesson, enrolled, currentUserId } = data;
  const [autoplay, toggleAutoplay] = useAutoplay();
  const signedIn = currentUserId !== null;

  return (
    <>
      {lesson.videoUrl && (
        <YouTubePlayer
          videoUrl={lesson.videoUrl}
          lessonId={lesson.id}
          title={lesson.title}
          startPosition={data.lastWatchPosition}
          durationMinutes={lesson.durationMinutes}
          watchProgress={data.watchProgress}
          trackingEnabled={enrolled && signedIn}
          autoplay={autoplay}
          onToggleAutoplay={toggleAutoplay}
        />
      )}

      {/* Note — under the video, so the Student can write while they watch */}
      {signedIn && <LessonNote key={lesson.id} note={data.note} />}

      <LessonContent
        contentHtml={data.contentHtml}
        hasVideo={!!lesson.videoUrl}
      />
    </>
  );
}
