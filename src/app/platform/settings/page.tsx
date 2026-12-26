"use client";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { roleLabels } from "@/lib/roles";
export default function Settings() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p>Your staff profile and appearance.</p>
        </div>
      </div>
      <section className="glass-panel stack">
        <h3>Profile</h3>
        <dl>
          <dt>Name</dt>
          <dd>{user?.fullName}</dd>
          <dt>Email</dt>
          <dd>{user?.email}</dd>
          <dt>Platform role</dt>
          <dd>{user && roleLabels[user.platformRole]}</dd>
        </dl>
        <p>Contact a super administrator to change account details.</p>
      </section>
      <section className="glass-panel stack">
        <h3>Appearance</h3>
        <div className="row">
          <button
            aria-pressed={theme === "dark"}
            onClick={() => setTheme("dark")}
          >
            Dark
          </button>
          <button
            aria-pressed={theme === "light"}
            onClick={() => setTheme("light")}
          >
            Light
          </button>
        </div>
      </section>
    </div>
  );
}
