import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  CalendarDays,
  Megaphone,
  LibraryBig,
  BriefcaseBusiness,
  Users,
  Sparkles,
  UserRound,
} from "lucide-react";
import { cn } from "../lib/cn";
interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  chips?: ReactNode;
  className?: string;
}
const icons: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  attendance: ChartNoAxesCombined,
  timetable: CalendarDays,
  notices: Megaphone,
  resources: LibraryBig,
  opportunities: BriefcaseBusiness,
  hub: Users,
  "ai-assistant": Sparkles,
  profile: UserRound,
};
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  chips,
  className,
}: PageHeaderProps) {
  const key = useLocation().pathname.slice(1);
  const Icon = icons[key] || LayoutDashboard;
  return (
    <section className={cn("module-heading", className)}>
      <div className="page-heading-main">
        <span className={`page-icon page-icon-${key}`} aria-hidden="true">
          <Icon size={25} strokeWidth={1.7} />
        </span>
        <div className="page-heading-copy">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          {description && <p className="module-description">{description}</p>}
          {chips && <div className="flex flex-wrap gap-2 mt-3">{chips}</div>}
        </div>
      </div>
      {actions && <div className="module-actions">{actions}</div>}
    </section>
  );
}
