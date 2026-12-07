"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { InlineNotice, Pager, PanelMessage } from "@/components/shared/feedback";
import {
  createCategory,
  deleteCategory,
  listAdminCategories,
  updateCategory,
  type Category,
} from "@/lib/api/categories";
import { getErrorMessage, isAbortError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";

const PAGE_SIZE = 10;

type ActiveFilter = "ALL" | "ACTIVE" | "INACTIVE";
type EditorMode = "create" | "edit";

type FormState = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: "",
  slug: "",
  description: "",
  imageUrl: "",
  isActive: true,
};

export function CategoriesManager() {
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("ALL");
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>("create");
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draftQuery.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftQuery]);

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listAdminCategories({
          q: query || undefined,
          isActive:
            activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE",
          page,
          pageSize: PAGE_SIZE,
          signal,
        });
        if (signal.aborted) return;
        setCategories(result.data);
        setTotalPages(result.meta?.totalPages ?? 1);
        setTotalItems(result.meta?.totalItems ?? result.data.length);
      } catch (err) {
        if (signal.aborted || isAbortError(err)) return;
        setError(getErrorMessage(err, "Unable to load categories"));
        setCategories([]);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [activeFilter, page, query],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  function openCreate() {
    setEditorMode("create");
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setEditorOpen(true);
  }

  function openEdit(category: Category) {
    setEditorMode("edit");
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
      imageUrl: category.imageUrl ?? "",
      isActive: category.isActive,
    });
    setFormError(null);
    setEditorOpen(true);
  }

  async function save() {
    const name = form.name.trim();
    if (name.length < 2 || name.length > 80) {
      setFormError("Name must be between 2 and 80 characters.");
      return;
    }
    const slug = form.slug.trim();
    if (slug.length > 80) {
      setFormError("Slug must be 80 characters or fewer.");
      return;
    }
    const description = form.description.trim();
    if (description.length > 2000) {
      setFormError("Description must be 2000 characters or fewer.");
      return;
    }
    const imageUrl = form.imageUrl.trim();
    if (imageUrl && !isHttpUrl(imageUrl)) {
      setFormError("Image URL must be an absolute http or https URL.");
      return;
    }

    const payload = {
      name,
      ...(slug ? { slug } : {}),
      ...(description ? { description } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editorMode === "create") {
        await createCategory(payload);
        setMessage(`Category “${name}” created.`);
      } else if (editing) {
        await updateCategory(editing.id, {
          ...payload,
          isActive: form.isActive,
        });
        setMessage(`Category “${name}” updated.`);
      }
      setEditorOpen(false);
      setReloadKey((value) => value + 1);
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to save this category"));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    const wasActive = deleting.isActive;
    setDeletePending(true);
    setDeleteError(null);
    try {
      const result = await deleteCategory(deleting.id);
      if (result.outcome === "deleted") {
        setMessage(`“${deleting.name}” was deleted.`);
      } else if (!wasActive) {
        setMessage(
          `“${deleting.name}” is still used by courses, so it stays inactive and was not deleted.`,
        );
      } else {
        setMessage(
          `“${deleting.name}” is still used by courses, so it was deactivated instead of deleted.`,
        );
      }
      setDeleting(null);
      setReloadKey((value) => value + 1);
    } catch (err) {
      setDeleteError(getErrorMessage(err, "Unable to remove this category"));
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <InlineNotice tone="error">{error}</InlineNotice> : null}
      {message ? <InlineNotice tone="success">{message}</InlineNotice> : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="category-search">Search</Label>
            <Input
              id="category-search"
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Name or description"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category-active">Visibility</Label>
            <Select
              value={activeFilter}
              onValueChange={(value) => {
                setActiveFilter((value as ActiveFilter | null) ?? "ALL");
                setPage(1);
              }}
            >
              <SelectTrigger id="category-active" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All categories</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={openCreate}>New category</Button>
      </div>

      {loading ? (
        <PanelMessage>Loading categories…</PanelMessage>
      ) : categories.length === 0 ? (
        <PanelMessage>No categories match the current filters.</PanelMessage>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <p className="font-medium">{category.name}</p>
                    <p className="text-xs text-muted-foreground">{category.slug}</p>
                    {category.description ? (
                      <p className="mt-1 line-clamp-2 max-w-md text-xs text-muted-foreground">
                        {category.description}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={
                        category.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-zinc-200 text-zinc-700"
                      }
                    >
                      {category.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {formatDate(category.updatedAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEdit(category)}>
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(category);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pager
        page={page}
        totalPages={totalPages}
        totalItems={totalItems}
        loading={loading}
        onPage={setPage}
      />

      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (saving) return;
          setEditorOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editorMode === "create" ? "New category" : "Edit category"}
            </DialogTitle>
            <DialogDescription>
              Slug is generated from the name when you leave it blank.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                disabled={saving}
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-slug">Slug</Label>
              <Input
                id="category-slug"
                value={form.slug}
                onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
                disabled={saving}
                maxLength={80}
                placeholder="optional"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-description">Description</Label>
              <Textarea
                id="category-description"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                disabled={saving}
                rows={4}
                maxLength={2000}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-image">Image URL</Label>
              <Input
                id="category-image"
                value={form.imageUrl}
                onChange={(event) =>
                  setForm((current) => ({ ...current, imageUrl: event.target.value }))
                }
                disabled={saving}
                placeholder="https://"
              />
            </div>
            {editorMode === "edit" ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={form.isActive}
                  disabled={saving}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isActive: event.target.checked }))
                  }
                />
                Active in the catalog
              </label>
            ) : null}
            {formError ? (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={() => void save()}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (deletePending) return;
          if (!open) {
            setDeleting(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove category</DialogTitle>
            <DialogDescription>
              {deleting ? deleting.name : "This category"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              If no courses use this category, it is deleted. If courses still reference it, it is
              deactivated and kept so those courses stay valid.
            </p>
            {deleteError ? (
              <p className="text-destructive" role="alert">
                {deleteError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deletePending}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletePending}
              onClick={() => void confirmDelete()}
            >
              {deletePending ? "Removing…" : "Confirm remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
