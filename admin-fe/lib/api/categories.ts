import { apiRequest, apiRequestWithMeta, type PaginationMeta } from "./client";
import { withQuery } from "./query";

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CategoryDeleteResult = {
  id: string;
  outcome: "deleted" | "deactivated";
  category: Category | null;
};

export type CategoryInput = {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
};

export type CategoryUpdateInput = CategoryInput & {
  isActive?: boolean;
};

export function listAdminCategories(input?: {
  q?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}): Promise<{ data: Category[]; meta: PaginationMeta | null }> {
  return apiRequestWithMeta<Category[]>(
    withQuery("/admin/categories", {
      q: input?.q,
      isActive: input?.isActive,
      page: input?.page,
      pageSize: input?.pageSize,
    }),
    { signal: input?.signal },
  );
}

export function createCategory(input: CategoryInput): Promise<Category> {
  return apiRequest<Category>("/admin/categories", {
    method: "POST",
    body: input,
  });
}

export function updateCategory(
  id: string,
  input: CategoryUpdateInput,
): Promise<Category> {
  return apiRequest<Category>(`/admin/categories/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteCategory(id: string): Promise<CategoryDeleteResult> {
  return apiRequest<CategoryDeleteResult>(`/admin/categories/${id}`, {
    method: "DELETE",
  });
}
