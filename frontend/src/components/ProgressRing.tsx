import { AnimatedNumber } from "./AnimatedNumber";
export function ProgressRing({
  value,
  label = "Overall attendance",
  detail,
}: {
  value: number;
  label?: string;
  detail: string;
}) {
  const amount = Math.max(0, Math.min(100, value));
  return (
    <div className="attendance-insight">
      <div
        className="progress-ring"
        data-motion-chart="ring"
        role="img"
        aria-label={`${label}: ${amount}%`}
      >
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="ring-track" cx="60" cy="60" r="52" />
          <circle
            className="ring-value"
            cx="60"
            cy="60"
            r="52"
            style={{ strokeDashoffset: 326.726 * (1 - amount / 100) }}
          />
        </svg>
        <strong aria-hidden="true">
          <AnimatedNumber value={amount} suffix="%" />
        </strong>
      </div>
      <div>
        <span className="insight-eyebrow">THE BIG PICTURE</span>
        <h3>{label}</h3>
        <p>{detail}</p>
        <span
          className={`insight-pill ${amount >= 75 ? "on-track" : "needs-focus"}`}
        >
          {amount >= 75
            ? "On track · Keep it going"
            : amount === 0
              ? "Your progress starts here"
              : "A little focus goes a long way"}
        </span>
      </div>
    </div>
  );
}
