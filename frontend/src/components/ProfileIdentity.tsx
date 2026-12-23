import { GraduationCap, Mail, Building2, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
export function ProfileIdentity() {
  const { user } = useAuth();
  const role = {
    STUDENT: "Student",
    FACULTY: "Faculty",
    ADMIN: "Administrator",
    HOD: "Department head",
  }[user?.role || "STUDENT"];
  return (
    <section className="profile-identity">
      <div className="profile-cover">
        <span className="hero-kicker">
          <GraduationCap size={15} />
          YOUR PLACE IN THE CAMPUS COMMUNITY
        </span>
        <span className="profile-cover-orbit" />
      </div>
      <div className="profile-identity-body">
        <span className="profile-initials">
          {user?.fullName
            .split(" ")
            .map((n) => n[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div className="profile-identity-name">
          <span className="publication-kind">{role}</span>
          <h2>{user?.fullName}</h2>
          <div className="profile-meta">
            <span>
              <Mail size={13} />
              {user?.email}
            </span>
            <span>
              <Building2 size={13} />
              {user?.department}
            </span>
          </div>
        </div>
        <Link className="button-secondary" to="/hub">
          My campus community
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </section>
  );
}
