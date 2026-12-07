"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { CategoryDto } from "@/lib/api/categories";
import type { CourseDifficulty } from "@/lib/api/courses";
import type { CourseWriteInput } from "@/lib/api/instructor-courses";
import { isSafeHttpUrl } from "@/lib/catalog/display";

export type CourseFormValues = {
  title: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  thumbnailUrl: string;
  difficulty: CourseDifficulty;
  language: string;
};

export const emptyCourseForm = (categoryId = ""): CourseFormValues => ({
  title: "",
  shortDescription: "",
  description: "",
  categoryId,
  thumbnailUrl: "",
  difficulty: "BEGINNER",
  language: "en",
});

export function validateCourseForm(values: CourseFormValues): string | null {
  const title = values.title.trim();
  const shortDescription = values.shortDescription.trim();
  const description = values.description.trim();
  const language = values.language.trim();
  const thumbnail = values.thumbnailUrl.trim();
  if (title.length < 3 || title.length > 200) return "Title must be 3–200 characters.";
  if (shortDescription.length < 10 || shortDescription.length > 300) {
    return "Short description must be 10–300 characters.";
  }
  if (description.length < 20 || description.length > 20000) {
    return "Description must be 20–20,000 characters.";
  }
  if (!values.categoryId) return "Choose a category.";
  if (language.length < 2 || language.length > 16) return "Language must be 2–16 characters.";
  if (thumbnail && (!isSafeHttpUrl(thumbnail) || thumbnail.length > 2000)) {
    return "Thumbnail must be an http(s) URL.";
  }
  return null;
}

export function toCourseWriteInput(values: CourseFormValues): CourseWriteInput {
  const thumbnail = values.thumbnailUrl.trim();
  return {
    title: values.title.trim(),
    shortDescription: values.shortDescription.trim(),
    description: values.description.trim(),
    categoryId: values.categoryId,
    difficulty: values.difficulty,
    language: values.language.trim(),
    ...(thumbnail ? { thumbnailUrl: thumbnail } : {}),
  };
}

export function CourseForm({
  values,
  categories,
  pending,
  disabled,
  submitLabel,
  onChange,
  onSubmit,
}: {
  values: CourseFormValues;
  categories: CategoryDto[];
  pending: boolean;
  disabled?: boolean;
  submitLabel: string;
  onChange: (values: CourseFormValues) => void;
  onSubmit: () => void;
}) {
  const locked = pending || disabled;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="course-title">Title</Label>
        <Input
          id="course-title"
          value={values.title}
          maxLength={200}
          disabled={locked}
          onChange={(event) => onChange({ ...values, title: event.target.value })}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="course-short">Short description</Label>
        <Textarea
          id="course-short"
          value={values.shortDescription}
          maxLength={300}
          disabled={locked}
          onChange={(event) => onChange({ ...values, shortDescription: event.target.value })}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="course-description">Description</Label>
        <Textarea
          id="course-description"
          className="min-h-40"
          value={values.description}
          maxLength={20000}
          disabled={locked}
          onChange={(event) => onChange({ ...values, description: event.target.value })}
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="course-category">Category</Label>
          <NativeSelect
            id="course-category"
            value={values.categoryId}
            disabled={locked}
            onChange={(event) => onChange({ ...values, categoryId: event.target.value })}
            required
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="course-difficulty">Level</Label>
          <NativeSelect
            id="course-difficulty"
            value={values.difficulty}
            disabled={locked}
            onChange={(event) =>
              onChange({ ...values, difficulty: event.target.value as CourseDifficulty })
            }
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="course-language">Language</Label>
          <Input
            id="course-language"
            value={values.language}
            maxLength={16}
            disabled={locked}
            onChange={(event) => onChange({ ...values, language: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="course-thumbnail">Thumbnail URL</Label>
          <Input
            id="course-thumbnail"
            value={values.thumbnailUrl}
            placeholder="https://"
            disabled={locked}
            onChange={(event) => onChange({ ...values, thumbnailUrl: event.target.value })}
          />
        </div>
      </div>
      <Button type="submit" disabled={locked}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
