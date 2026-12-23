import type { ReactNode } from "react";
import { cn } from "../lib/cn";
interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  chips?: ReactNode;
  className?: string;
}
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  chips,
  className,
}: PageHeaderProps) {
  return (
    <section className={cn("module-heading", className)}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="module-description">{description}</p>}
        {chips && <div className="flex flex-wrap gap-2 mt-3">{chips}</div>}
      </div>
      {actions && <div className="module-actions">{actions}</div>}
    </section>
  );
}
