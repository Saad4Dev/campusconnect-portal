import { ArrowUpRight, BookOpen, CalendarDays, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
export function CampusHero({
  variant = "overview",
}: {
  variant?: "overview" | "community" | "resources" | "careers";
}) {
  const content = {
    overview: {
      tag: "A LITTLE CURIOSITY. A WORLD OF POSSIBILITY.",
      title: "Your next chapter\nstarts here.",
      description:
        "Learning, people and possibilities. Make the most of your campus, one day at a time.",
      image: "campus-exterior",
      alt: "Graduating students celebrating their achievements together",
      link: "/hub",
      action: "Discover your community",
    },
    community: {
      tag: "BETTER, TOGETHER",
      title: "Find your people.\nBuild something brilliant.",
      description:
        "Ideas become projects. Classmates become collaborators. This is where it all connects.",
      image: "collaboration",
      alt: "Students collaborating around laptops in a university library",
      link: "/resources",
      action: "Explore learning resources",
    },
    resources: {
      tag: "ROOM FOR YOUR NEXT BIG IDEA",
      title: "Less searching.\nMore understanding.",
      description:
        "Your reading list, revision essentials and a little inspiration for what comes next.",
      image: "campus",
      alt: "A university library with warmly lit rows of books",
      link: "/ai-assistant",
      action: "Open study companion",
    },
    careers: {
      tag: "FROM CAMPUS TO WHAT’S NEXT",
      title: "Turn your potential\ninto possibility.",
      description:
        "Explore opportunities, find your direction and take the next step with confidence.",
      image: "campus-exterior",
      alt: "Graduating students looking ahead to their next chapter",
      link: "/profile",
      action: "Review your profile",
    },
  }[variant];
  return (
    <section className={`campus-hero hero-${variant}`}>
      <div className="campus-hero-copy">
        <span className="hero-kicker">
          <Sparkles size={14} />
          {content.tag}
        </span>
        <h2>
          {content.title.split("\n").map((line, i) => (
            <span key={line}>
              {i > 0 && <br />}
              {line}
            </span>
          ))}
        </h2>
        <p>{content.description}</p>
        <div className="hero-actions">
          <Link className="hero-primary" to={content.link}>
            {content.action}
            <ArrowUpRight size={17} />
          </Link>
          {variant === "overview" && (
            <Link className="hero-secondary" to="/timetable">
              <CalendarDays size={16} />
              Plan my day
            </Link>
          )}
        </div>
      </div>
      <div className="campus-hero-image">
        <img
          src={`/images/${content.image}.jpg`}
          alt={content.alt}
          width="1400"
          height="933"
          loading={variant === "overview" ? "eager" : "lazy"}
        />
        <span className="photo-note">
          <BookOpen size={18} />
          <span>
            Keep learning.<small>There’s more to discover.</small>
          </span>
        </span>
      </div>
    </section>
  );
}
