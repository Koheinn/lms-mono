"use client";

import { useMemo, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { CourseStatusBadge } from "@/components/shared/status-badge";
import {
  formatDate,
  mockCourses,
  type CourseStatus,
} from "@/lib/mock/admin-data";

const categories = ["all", "Design", "Engineering", "Teaching", "Analytics"] as const;

export function CoursesTable() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("all");
  const [status, setStatus] = useState<CourseStatus | "all">("all");

  const filtered = useMemo(() => {
    return mockCourses.filter((course) => {
      const matchesQuery =
        course.title.toLowerCase().includes(query.toLowerCase()) ||
        course.instructor.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = category === "all" || course.category === category;
      const matchesStatus = status === "all" || course.status === status;
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [query, category, status]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="course-search">Search</Label>
          <Input
            id="course-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title or instructor"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category-filter">Category</Label>
          <Select
            value={category}
            onValueChange={(value) =>
              setCategory((value as (typeof categories)[number] | null) ?? "all")
            }
          >
            <SelectTrigger id="category-filter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((item) => (
                <SelectItem key={item} value={item}>
                  {item === "all" ? "All categories" : item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="course-status-filter">Status</Label>
          <Select
            value={status}
            onValueChange={(value) =>
              setStatus((value as CourseStatus | "all" | null) ?? "all")
            }
          >
            <SelectTrigger id="course-status-filter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Course</TableHead>
              <TableHead className="hidden md:table-cell">Instructor</TableHead>
              <TableHead className="hidden sm:table-cell">Category</TableHead>
              <TableHead>Enrollments</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No courses match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((course) => (
                <TableRow key={course.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{course.title}</p>
                      <p className="text-xs text-muted-foreground md:hidden">
                        {course.instructor}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Updated {formatDate(course.updatedAt)}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {course.instructor}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {course.category}
                  </TableCell>
                  <TableCell>{course.enrollments.toLocaleString()}</TableCell>
                  <TableCell>
                    <CourseStatusBadge status={course.status} />
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${course.title}`}
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>
                          View course (UI prototype)
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          Edit details (UI prototype)
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          Manage lessons (UI prototype)
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
