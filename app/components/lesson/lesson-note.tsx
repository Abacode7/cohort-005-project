import { useState } from "react";
import { useFetcher } from "react-router";
import { Lock, NotebookPen } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Textarea } from "~/components/ui/textarea";
import { cn, formatRelativeTime } from "~/lib/utils";
import { type NoteDraftState, noteDraftState } from "~/modules/lesson-note";

// Styled to match CommentThread, the other writing surface on the lesson page.
export function LessonNote({
  note,
}: {
  note: { body: string; updatedAt: string } | null;
}) {
  const [draft, setDraft] = useState(note?.body ?? "");
  const { fetcher, isSaving, error, onSubmit } = useNoteSave(draft);
  const state = noteDraftState(draft, note?.body);

  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <NoteHeader />
        <fetcher.Form method="post" className="space-y-2" onSubmit={onSubmit}>
          <input type="hidden" name="intent" value="save-note" />
          <Textarea
            name="body"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Jot down what you want to remember from this lesson..."
            aria-label="Your notes"
            className="min-h-32 resize-y"
          />

          <div className="flex items-center gap-3">
            <Button
              type="submit"
              size="sm"
              disabled={isSaving || !state.canSave}
            >
              {isSaving ? "Saving..." : "Save note"}
            </Button>
            <NoteStatus
              error={error}
              unsaved={state.unsaved}
              updatedAt={note?.updatedAt}
            />
            <NoteLength state={state} />
          </div>

          <p className="text-xs text-muted-foreground">
            Only you can see your notes. They stay with this lesson.
          </p>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}

function useNoteSave(draft: string) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const [submittedDraft, setSubmittedDraft] = useState<string | null>(null);
  // A failed save's message is about the text that was sent; once the
  // Student edits it, it no longer applies.
  const error = draft === submittedDraft ? fetcher.data?.error : undefined;
  return {
    fetcher,
    isSaving: fetcher.state !== "idle",
    error,
    onSubmit: () => setSubmittedDraft(draft),
  };
}

function NoteStatus({
  error,
  unsaved,
  updatedAt,
}: {
  error: string | undefined;
  unsaved: boolean;
  updatedAt: string | undefined;
}) {
  if (error) return <span className="text-sm text-destructive">{error}</span>;
  if (unsaved) {
    return (
      <span className="text-xs text-muted-foreground">Unsaved changes</span>
    );
  }
  if (!updatedAt) return null;
  return (
    <span suppressHydrationWarning className="text-xs text-muted-foreground">
      Saved {formatRelativeTime(updatedAt)}
    </span>
  );
}

function NoteHeader() {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <NotebookPen className="size-5 text-primary" />
      <h2 className="text-xl font-semibold">Your notes</h2>
      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
        <Lock className="size-3" />
        Private
      </span>
    </div>
  );
}

function NoteLength({ state }: { state: NoteDraftState }) {
  return (
    <span
      className={cn(
        "ml-auto text-xs",
        state.tooLong ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {state.length} / {state.maxLength}
    </span>
  );
}
