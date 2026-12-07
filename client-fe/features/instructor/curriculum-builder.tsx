"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { useAuth } from "@/features/auth/auth-provider";
import { CurriculumOutline } from "@/features/catalog/curriculum-outline";
import { InstructorNav } from "@/features/instructor/instructor-nav";
import { ConfirmButton } from "@/features/shared/confirm-button";
import { PageShell } from "@/features/shared/page-shell";
import { StatusBlock } from "@/features/shared/status-block";
import { VerifiedEmailNotice } from "@/features/shared/verified-email-notice";
import type { CourseDto } from "@/lib/api/courses";
import {
  createLesson,
  createSection,
  deleteLesson,
  deleteSection,
  getCurriculum,
  reorderLessons,
  reorderSections,
  updateLesson,
  updateSection,
  type CurriculumDto,
  type LessonContentType,
  type LessonViewDto,
  type LessonWriteInput,
} from "@/lib/api/curriculum";
import { getErrorMessage } from "@/lib/api/errors";
import { getInstructorCourse } from "@/lib/api/instructor-courses";
import { isAbortError, isCourseEditable, labelize, moveItem } from "@/lib/catalog/display";

type LessonDraft = {
  title: string;
  description: string;
  contentType: LessonContentType;
  contentUrl: string;
  contentBody: string;
  durationMinutes: string;
  isPreview: boolean;
};

function emptyLessonDraft(): LessonDraft {
  return {
    title: "",
    description: "",
    contentType: "VIDEO",
    contentUrl: "",
    contentBody: "",
    durationMinutes: "",
    isPreview: false,
  };
}

function lessonToDraft(lesson: LessonViewDto): LessonDraft {
  return {
    title: lesson.title,
    description: lesson.description ?? "",
    contentType: lesson.contentType,
    contentUrl: lesson.contentUrl ?? "",
    contentBody: lesson.contentBody ?? "",
    durationMinutes:
      lesson.durationSeconds == null ? "" : String(Math.round(lesson.durationSeconds / 60)),
    isPreview: lesson.isPreview,
  };
}

function validateLesson(draft: LessonDraft): string | null {
  const title = draft.title.trim();
  if (title.length < 2 || title.length > 200) return "Lesson title must be 2–200 characters.";
  if (draft.description.trim().length > 2000) {
    return "Lesson description must be 2,000 characters or fewer.";
  }
  if (draft.contentType === "ARTICLE") {
    const body = draft.contentBody.trim();
    if (!body) return "Article lessons need a body.";
    if (body.length > 100000) return "Article body is too long.";
  } else if (!draft.contentUrl.trim() || draft.contentUrl.trim().length > 2000) {
    return "Video and resource lessons need a content URL.";
  }
  if (draft.durationMinutes.trim() !== "") {
    const minutes = Number(draft.durationMinutes);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      return "Duration must be a whole number of minutes from 0 to 1440.";
    }
  }
  return null;
}

function toLessonInput(draft: LessonDraft): LessonWriteInput {
  const minutes = draft.durationMinutes.trim();
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || undefined,
    contentType: draft.contentType,
    ...(draft.contentType === "ARTICLE"
      ? { contentBody: draft.contentBody.trim() }
      : { contentUrl: draft.contentUrl.trim() }),
    ...(minutes !== "" ? { durationSeconds: Number(minutes) * 60 } : {}),
    isPreview: draft.isPreview,
  };
}

export function CurriculumBuilder() {
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;
  const { user } = useAuth();
  const [course, setCourse] = useState<CourseDto | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionDescription, setSectionDescription] = useState("");
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editSectionTitle, setEditSectionTitle] = useState("");
  const [editSectionDescription, setEditSectionDescription] = useState("");
  const [addingLessonFor, setAddingLessonFor] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonDraft, setLessonDraft] = useState<LessonDraft>(emptyLessonDraft());

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const nextCourse = await getInstructorCourse(courseId, signal);
        const nextCurriculum = await getCurriculum(nextCourse.slug, signal);
        if (signal?.aborted) return;
        setCourse(nextCourse);
        setCurriculum(nextCurriculum);
      } catch (err) {
        if (isAbortError(err)) return;
        setLoadError(getErrorMessage(err, "Unable to load the curriculum"));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [courseId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    setPending(true);
    try {
      await action();
      await load();
    } catch (err) {
      if (!isAbortError(err)) setError(getErrorMessage(err, "Unable to update the curriculum"));
    } finally {
      setPending(false);
    }
  }

  const editable = course ? isCourseEditable(course.status) : false;
  const verified = Boolean(user?.emailVerifiedAt);
  const locked = pending || !verified;

  return (
    <PageShell
      title="Curriculum"
      description={course ? course.title : "Sections and lessons for this course."}
    >
      <InstructorNav courseId={courseId} />
      <StatusBlock
        loading={loading && !curriculum}
        error={loadError}
        onRetry={() => void load()}
        loadingLabel="Loading curriculum…"
      >
        {course && curriculum ? (
          <div className="space-y-4">
            <VerifiedEmailNotice />
            {error ? <AuthMessage>{error}</AuthMessage> : null}
            {!editable ? (
              <div className="space-y-4">
                <AuthMessage tone="info">
                  This course is {labelize(course.status).toLowerCase()}. Curriculum changes are
                  available on draft and rejected courses.
                </AuthMessage>
                <CurriculumOutline slug={course.slug} sections={curriculum.sections} linkAll />
              </div>
            ) : (
              <>
                <form
                  className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const title = sectionTitle.trim();
                    if (title.length < 2 || title.length > 200) {
                      setError("Section title must be 2–200 characters.");
                      return;
                    }
                    if (sectionDescription.trim().length > 2000) {
                      setError("Section description must be 2,000 characters or fewer.");
                      return;
                    }
                    void run(async () => {
                      await createSection(course.id, {
                        title,
                        description: sectionDescription.trim() || undefined,
                      });
                      setSectionTitle("");
                      setSectionDescription("");
                    });
                  }}
                >
                  <h2 className="font-semibold">Add section</h2>
                  <div className="space-y-2">
                    <Label htmlFor="section-title">Title</Label>
                    <Input
                      id="section-title"
                      value={sectionTitle}
                      disabled={locked}
                      onChange={(event) => setSectionTitle(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="section-description">Description</Label>
                    <Textarea
                      id="section-description"
                      value={sectionDescription}
                      disabled={locked}
                      onChange={(event) => setSectionDescription(event.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={locked}>
                    Add section
                  </Button>
                </form>

                {curriculum.sections.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sections yet.</p>
                ) : (
                  <ol className="space-y-4">
                    {curriculum.sections.map((section, sectionIndex) => (
                      <li key={section.id} className="rounded-2xl border bg-card p-4 shadow-sm">
                        {editingSectionId === section.id ? (
                          <form
                            className="space-y-3"
                            onSubmit={(event) => {
                              event.preventDefault();
                              const title = editSectionTitle.trim();
                              if (title.length < 2 || title.length > 200) {
                                setError("Section title must be 2–200 characters.");
                                return;
                              }
                              void run(async () => {
                                await updateSection(course.id, section.id, {
                                  title,
                                  description: editSectionDescription.trim(),
                                });
                                setEditingSectionId(null);
                              });
                            }}
                          >
                            <Input
                              value={editSectionTitle}
                              disabled={locked}
                              onChange={(event) => setEditSectionTitle(event.target.value)}
                              aria-label="Section title"
                            />
                            <Textarea
                              value={editSectionDescription}
                              disabled={locked}
                              onChange={(event) => setEditSectionDescription(event.target.value)}
                              aria-label="Section description"
                            />
                            <div className="flex gap-2">
                              <Button type="submit" disabled={locked}>
                                Save section
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setEditingSectionId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <p className="text-xs font-medium text-primary uppercase">
                                Section {sectionIndex + 1}
                              </p>
                              <h2 className="font-semibold">{section.title}</h2>
                              {section.description ? (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {section.description}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                disabled={locked || sectionIndex === 0}
                                onClick={() => {
                                  const next = moveItem(curriculum.sections, sectionIndex, -1);
                                  if (!next) return;
                                  void run(() =>
                                    reorderSections(
                                      course.id,
                                      next.map((item) => item.id),
                                    ),
                                  );
                                }}
                              >
                                Up
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={locked || sectionIndex === curriculum.sections.length - 1}
                                onClick={() => {
                                  const next = moveItem(curriculum.sections, sectionIndex, 1);
                                  if (!next) return;
                                  void run(() =>
                                    reorderSections(
                                      course.id,
                                      next.map((item) => item.id),
                                    ),
                                  );
                                }}
                              >
                                Down
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={locked}
                                onClick={() => {
                                  setEditingSectionId(section.id);
                                  setEditSectionTitle(section.title);
                                  setEditSectionDescription(section.description ?? "");
                                }}
                              >
                                Edit
                              </Button>
                              <ConfirmButton
                                label="Delete"
                                confirmText="Delete this section and its lessons?"
                                variant="destructive"
                                pending={pending}
                                disabled={locked}
                                onConfirm={() => {
                                  void run(() => deleteSection(course.id, section.id));
                                }}
                              />
                            </div>
                          </div>
                        )}

                        <ul className="mt-4 space-y-3">
                          {section.lessons.map((lesson, lessonIndex) => (
                            <li key={lesson.id} className="rounded-xl border px-3 py-3">
                              {editingLessonId === lesson.id ? (
                                <LessonFields
                                  draft={lessonDraft}
                                  disabled={locked}
                                  submitLabel="Save lesson"
                                  onChange={setLessonDraft}
                                  onCancel={() => setEditingLessonId(null)}
                                  onSubmit={() => {
                                    const validation = validateLesson(lessonDraft);
                                    if (validation) {
                                      setError(validation);
                                      return;
                                    }
                                    void run(async () => {
                                      await updateLesson(
                                        course.id,
                                        lesson.id,
                                        toLessonInput(lessonDraft),
                                      );
                                      setEditingLessonId(null);
                                    });
                                  }}
                                />
                              ) : (
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                  <div>
                                    <p className="font-medium">{lesson.title}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {labelize(lesson.contentType)}
                                      {lesson.isPreview ? " · Preview" : ""}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={locked || lessonIndex === 0}
                                      onClick={() => {
                                        const next = moveItem(section.lessons, lessonIndex, -1);
                                        if (!next) return;
                                        void run(() =>
                                          reorderLessons(
                                            course.id,
                                            section.id,
                                            next.map((item) => item.id),
                                          ),
                                        );
                                      }}
                                    >
                                      Up
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={locked || lessonIndex === section.lessons.length - 1}
                                      onClick={() => {
                                        const next = moveItem(section.lessons, lessonIndex, 1);
                                        if (!next) return;
                                        void run(() =>
                                          reorderLessons(
                                            course.id,
                                            section.id,
                                            next.map((item) => item.id),
                                          ),
                                        );
                                      }}
                                    >
                                      Down
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={locked}
                                      onClick={() => {
                                        setEditingLessonId(lesson.id);
                                        setAddingLessonFor(null);
                                        setLessonDraft(lessonToDraft(lesson));
                                      }}
                                    >
                                      Edit
                                    </Button>
                                    <ConfirmButton
                                      label="Delete"
                                      confirmText="Delete this lesson?"
                                      variant="destructive"
                                      pending={pending}
                                      disabled={locked}
                                      onConfirm={() => {
                                        void run(() => deleteLesson(course.id, lesson.id));
                                      }}
                                    />
                                  </div>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>

                        {addingLessonFor === section.id ? (
                          <div className="mt-4">
                            <LessonFields
                              draft={lessonDraft}
                              disabled={locked}
                              submitLabel="Add lesson"
                              onChange={setLessonDraft}
                              onCancel={() => setAddingLessonFor(null)}
                              onSubmit={() => {
                                const validation = validateLesson(lessonDraft);
                                if (validation) {
                                  setError(validation);
                                  return;
                                }
                                void run(async () => {
                                  await createLesson(course.id, section.id, toLessonInput(lessonDraft));
                                  setAddingLessonFor(null);
                                  setLessonDraft(emptyLessonDraft());
                                });
                              }}
                            />
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            className="mt-4"
                            disabled={locked}
                            onClick={() => {
                              setAddingLessonFor(section.id);
                              setEditingLessonId(null);
                              setLessonDraft(emptyLessonDraft());
                            }}
                          >
                            Add lesson
                          </Button>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </div>
        ) : null}
      </StatusBlock>
    </PageShell>
  );
}

function LessonFields({
  draft,
  disabled,
  submitLabel,
  onChange,
  onSubmit,
  onCancel,
}: {
  draft: LessonDraft;
  disabled: boolean;
  submitLabel: string;
  onChange: (draft: LessonDraft) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor={`${submitLabel}-title`}>Title</Label>
        <Input
          id={`${submitLabel}-title`}
          value={draft.title}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${submitLabel}-description`}>Description</Label>
        <Textarea
          id={`${submitLabel}-description`}
          value={draft.description}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${submitLabel}-type`}>Content type</Label>
          <NativeSelect
            id={`${submitLabel}-type`}
            value={draft.contentType}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...draft, contentType: event.target.value as LessonContentType })
            }
          >
            <option value="VIDEO">Video</option>
            <option value="ARTICLE">Article</option>
            <option value="RESOURCE">Resource</option>
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${submitLabel}-duration`}>Duration (minutes)</Label>
          <Input
            id={`${submitLabel}-duration`}
            inputMode="numeric"
            value={draft.durationMinutes}
            disabled={disabled}
            onChange={(event) => onChange({ ...draft, durationMinutes: event.target.value })}
          />
        </div>
      </div>
      {draft.contentType === "ARTICLE" ? (
        <div className="space-y-2">
          <Label htmlFor={`${submitLabel}-body`}>Article body</Label>
          <Textarea
            id={`${submitLabel}-body`}
            className="min-h-32"
            value={draft.contentBody}
            disabled={disabled}
            onChange={(event) => onChange({ ...draft, contentBody: event.target.value })}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor={`${submitLabel}-url`}>Content URL</Label>
          <Input
            id={`${submitLabel}-url`}
            value={draft.contentUrl}
            placeholder="https://"
            disabled={disabled}
            onChange={(event) => onChange({ ...draft, contentUrl: event.target.value })}
          />
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={draft.isPreview}
          disabled={disabled}
          onChange={(event) => onChange({ ...draft, isPreview: event.target.checked })}
        />
        Free preview on the published course page
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={disabled}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
