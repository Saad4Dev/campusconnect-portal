import { BookOpen, Code2, Database, Network, Shapes } from "lucide-react";
export function CourseCover({ title }: { title: string }) {
  const index = [...title].reduce((n, c) => n + c.charCodeAt(0), 0) % 5;
  const Icon = [BookOpen, Code2, Database, Network, Shapes][index];
  return (
    <div className={`course-cover cover-${index}`} aria-hidden="true">
      <span className="course-cover-orbit" />
      <span className="course-cover-grid" />
      <Icon size={38} strokeWidth={1.4} />
      <span className="course-cover-caption">IDEAS WORTH EXPLORING</span>
    </div>
  );
}
