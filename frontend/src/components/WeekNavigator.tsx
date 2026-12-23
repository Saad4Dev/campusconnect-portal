import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
const weekdays = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];
export function WeekNavigator({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (day: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - ((today.getDay() + 6) % 7) + offset * 7);
  const dates = weekdays.map((day, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return { day, date };
  });
  const end = dates[6].date;
  const weekLabel = `${start.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} – ${end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
  return (
    <section className="week-planner" aria-label="Weekly class calendar">
      <div className="week-planner-heading">
        <div>
          <span className="insight-eyebrow">YOUR WEEK, AT A GLANCE</span>
          <h2>
            {start.toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <p className="week-range" aria-live="polite">{weekLabel}</p>
        </div>
        <div className="week-actions">
          <button
            aria-label="Previous calendar week"
            onClick={() => setOffset((v) => v - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => {
              setOffset(0);
              onSelect("TODAY");
            }}
          >
            Today
          </button>
          <button
            aria-label="Next calendar week"
            onClick={() => setOffset((v) => v + 1)}
          >
            <ChevronRight size={18} />
          </button>
          <button
            className={selected === "ALL" ? "selected" : ""}
            onClick={() => onSelect("ALL")}
          >
            Full week
          </button>
        </div>
      </div>
      <div className="week-days">
        {dates.map(({ day, date }) => {
          const isToday = date.toDateString() === today.toDateString();
          const active = selected === day || (selected === "TODAY" && isToday);
          return (
            <button
              key={day}
              aria-label={`${date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} classes`}
              aria-pressed={active}
              aria-current={isToday ? "date" : undefined}
              className={`${active ? "selected" : ""} ${isToday ? "today" : ""}`}
              onClick={() => onSelect(day)}
            >
              <span>{day.slice(0, 3)}</span>
              <strong>{String(date.getDate()).padStart(2, "0")}</strong>
              <small className="week-day-caption" aria-hidden={!isToday}>
                {isToday ? "Today" : "\u00a0"}
              </small>
            </button>
          );
        })}
      </div>
      <p className="week-note">
        Weekly classes repeat on their scheduled weekdays.
      </p>
    </section>
  );
}
