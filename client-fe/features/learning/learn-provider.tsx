"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "next/navigation";
import { getCurriculum, type CurriculumDto } from "@/lib/api/curriculum";
import { ApiError, getErrorMessage } from "@/lib/api/errors";
import { getCourseProgress, type CourseProgressDto } from "@/lib/api/learning";
import { isAbortError } from "@/lib/catalog/display";

type LearnContextValue = {
  slug: string;
  loading: boolean;
  error: string | null;
  curriculum: CurriculumDto | null;
  progress: CourseProgressDto | null;
  enrolled: boolean;
  reload: () => Promise<void>;
  setProgress: (progress: CourseProgressDto) => void;
};

const LearnContext = createContext<LearnContextValue | null>(null);

export function LearnProvider({ children }: { children: React.ReactNode }) {
  const params = useParams<{ courseSlug: string }>();
  const slug = params.courseSlug;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<CurriculumDto | null>(null);
  const [progress, setProgress] = useState<CourseProgressDto | null>(null);
  const [enrolled, setEnrolled] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextCurriculum = await getCurriculum(slug);
      setCurriculum(nextCurriculum);
      try {
        const nextProgress = await getCourseProgress(nextCurriculum.course.id);
        setProgress(nextProgress);
        setEnrolled(true);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setProgress(null);
          setEnrolled(false);
        } else {
          throw err;
        }
      }
    } catch (err) {
      if (isAbortError(err)) return;
      setCurriculum(null);
      setProgress(null);
      setEnrolled(false);
      setError(getErrorMessage(err, "Unable to load this course"));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<LearnContextValue>(
    () => ({
      slug,
      loading,
      error,
      curriculum,
      progress,
      enrolled,
      reload,
      setProgress: (next) => {
        setProgress(next);
        setEnrolled(true);
      },
    }),
    [slug, loading, error, curriculum, progress, enrolled, reload],
  );

  return <LearnContext.Provider value={value}>{children}</LearnContext.Provider>;
}

export function useLearn(): LearnContextValue {
  const context = useContext(LearnContext);
  if (!context) {
    throw new Error("useLearn must be used within LearnProvider");
  }
  return context;
}
