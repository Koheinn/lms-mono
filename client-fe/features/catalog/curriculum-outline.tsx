import Link from "next/link";
import { Lock, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SectionViewDto } from "@/lib/api/curriculum";
import { formatDuration, labelize } from "@/lib/catalog/display";

export function CurriculumOutline({
  slug,
  sections,
  previewHref,
  linkAll = false,
}: {
  slug: string;
  sections: SectionViewDto[];
  /** When set, linked lessons use this path instead of the public lesson route. */
  previewHref?: (lessonId: string) => string;
  /** Instructors can open every lesson, including ones that are not public previews. */
  linkAll?: boolean;
}) {
  if (sections.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This course does not have any sections yet.
      </p>
    );
  }

  return (
    <ol className="space-y-4">
      {sections.map((section, sectionIndex) => (
        <li key={section.id} className="rounded-2xl border bg-card shadow-sm">
          <div className="border-b px-4 py-3">
            <p className="text-xs font-medium tracking-wide text-primary uppercase">
              Section {sectionIndex + 1}
            </p>
            <h3 className="mt-1 font-semibold">{section.title}</h3>
            {section.description ? (
              <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>
            ) : null}
          </div>
          <ul>
            {section.lessons.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted-foreground">No lessons yet.</li>
            ) : (
              section.lessons.map((lesson) => {
                const duration = formatDuration(lesson.durationSeconds);
                const href =
                  linkAll || lesson.isPreview
                    ? (previewHref?.(lesson.id) ??
                      `/courses/${slug}/lessons/${lesson.id}`)
                    : null;
                return (
                  <li
                    key={lesson.id}
                    className="flex items-start justify-between gap-3 border-t px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{lesson.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {labelize(lesson.contentType)}
                        {duration ? ` · ${duration}` : ""}
                      </p>
                    </div>
                    {href ? (
                      <Link
                        href={href}
                        className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        <PlayCircle className="size-4" aria-hidden />
                        {linkAll && !lesson.isPreview ? "Open" : "Preview"}
                      </Link>
                    ) : (
                      <Badge variant="outline" className="shrink-0">
                        <Lock className="size-3" aria-hidden />
                        Enroll
                      </Badge>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </li>
      ))}
    </ol>
  );
}
