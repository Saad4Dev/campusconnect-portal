import type { ReactNode } from "react";
import { cn } from "../lib/cn";
interface PanelProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  id?: string;
  children?: ReactNode;
}
export function Panel({
  title,
  subtitle,
  action,
  className,
  children,
  id,
}: PanelProps) {
  return (
    <section className={cn("dashboard-panel module-panel", className)} id={id}>
      <div className="module-panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && <div className="module-panel-action">{action}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}
