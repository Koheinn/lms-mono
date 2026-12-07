import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CourseDto } from "@/lib/api/courses";
import { formatPrice, isSafeHttpUrl, labelize } from "@/lib/catalog/display";

export function CourseCard({ course }: { course: CourseDto }) {
  const thumbnail =
    course.thumbnailUrl && isSafeHttpUrl(course.thumbnailUrl)
      ? course.thumbnailUrl
      : null;

  return (
    <Card className="overflow-hidden shadow-sm">
      {thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail} alt="" className="h-36 w-full object-cover" />
      ) : (
        <div className="flex h-36 items-end bg-gradient-to-br from-primary to-indigo-400 p-4 text-white">
          <Badge variant="secondary" className="bg-white/95 text-foreground">
            {course.category.name}
          </Badge>
        </div>
      )}
      <CardHeader className="space-y-2">
        {thumbnail ? (
          <Badge variant="secondary" className="w-fit">
            {course.category.name}
          </Badge>
        ) : null}
        <CardTitle className="text-base leading-snug">{course.title}</CardTitle>
        <p className="text-sm text-muted-foreground">{course.instructor.name}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {course.shortDescription}
        </p>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span>{labelize(course.difficulty)}</span>
          <span>
            {course.lessonCount} {course.lessonCount === 1 ? "lesson" : "lessons"}
          </span>
          <span className="font-medium text-foreground">{formatPrice(course.price)}</span>
        </div>
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          variant="outline"
          render={<Link href={`/courses/${course.slug}`} />}
        >
          View course
        </Button>
      </CardFooter>
    </Card>
  );
}
