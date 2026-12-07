import type { LessonViewDto } from "@/lib/api/curriculum";
import { isSafeHttpUrl, toEmbedUrl } from "@/lib/catalog/display";

export function LessonBody({ lesson }: { lesson: LessonViewDto }) {
  if (lesson.locked) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        This lesson is locked. Enroll to read the full content. Preview lessons stay open on published courses.
      </p>
    );
  }

  if (lesson.contentType === "ARTICLE") {
    if (!lesson.contentBody) {
      return (
        <p className="text-sm text-muted-foreground">This article does not have a body yet.</p>
      );
    }
    return (
      <div className="whitespace-pre-wrap text-sm leading-6">{lesson.contentBody}</div>
    );
  }

  const url = lesson.contentUrl && isSafeHttpUrl(lesson.contentUrl) ? lesson.contentUrl : null;
  if (!url) {
    return (
      <p className="text-sm text-muted-foreground">This lesson does not have a content link yet.</p>
    );
  }

  if (lesson.contentType === "RESOURCE") {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex font-medium text-primary underline-offset-4 hover:underline"
      >
        Open resource
      </a>
    );
  }

  const embed = toEmbedUrl(url);
  return (
    <div className="space-y-3">
      {embed ? (
        <div className="aspect-video overflow-hidden rounded-xl border bg-black">
          <iframe
            title={lesson.title}
            src={embed}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <video controls src={url} className="aspect-video w-full rounded-xl bg-black" />
      )}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Open video
      </a>
    </div>
  );
}
