import type { PaginationMeta } from "./client";
import { apiRequestWithMeta } from "./client";
import { withQuery } from "./query";

export type CategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ListCategoriesQuery = {
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  order?: "asc" | "desc";
};

export function listCategories(
  query: ListCategoriesQuery = {},
  signal?: AbortSignal,
): Promise<{ data: CategoryDto[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<CategoryDto[]>(withQuery("/categories", query), {
    signal,
  });
}

/** Walks public category pages so a slug can be resolved to categoryId. */
export async function listActiveCategories(signal?: AbortSignal): Promise<CategoryDto[]> {
  const first = await listCategories({ page: 1, pageSize: 100 }, signal);
  const all = [...first.data];
  const totalPages = first.meta?.totalPages ?? 1;
  for (let page = 2; page <= totalPages && page <= 10; page += 1) {
    const next = await listCategories({ page, pageSize: 100 }, signal);
    all.push(...next.data);
  }
  return all;
}
