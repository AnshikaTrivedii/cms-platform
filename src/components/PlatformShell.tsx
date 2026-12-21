"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Building2,
  Monitor,
  Users,
  LayoutDashboard,
  CreditCard,
  LifeBuoy,
  BellRing,
  BarChart3,
  Settings,
  Download,
  LogOut,
  Sun,
  Moon,
  Menu,
  ArrowUpRight,
} from "lucide-react";
import { Toaster, toast } from "react-hot-toast";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { OrionLogo } from "./shared/OrionLogo";
import { canReadTeam, isAdmin } from "@/lib/roles";
const nav = [
  { label: "Overview", href: "/platform", icon: LayoutDashboard },
  { label: "Organizations", href: "/platform/organizations", icon: Building2 },
  { label: "Devices", href: "/platform/devices", icon: Monitor },
  { label: "Team", href: "/platform/team", icon: Users, admin: true },
  { label: "Billing", href: "/platform/billing", icon: CreditCard },
  {
    label: "Player releases",
    href: "/platform/player-releases",
    icon: Download,
    admin: true,
  },
  { label: "Support", href: "/platform/support", icon: LifeBuoy },
  { label: "Reminders", href: "/platform/reminders", icon: BellRing },
  { label: "Reports", href: "/platform/reports", icon: BarChart3 },
  { label: "Settings", href: "/platform/settings", icon: Settings },
];
export function PlatformShell({
  children,
  customerUrl,
}: {
  children: React.ReactNode;
  customerUrl: string;
}) {
  const { user, loading, error, refresh, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!loading && !user && !error) router.replace("/login");
  }, [loading, user, error, router]);
  if (loading || !user)
    return (
      <main className="center-page">
        <div className="glass-panel">
          <h1>{error ? "Connection unavailable" : "Checking staff access…"}</h1>
          <p>{error || "Connecting to Orion"}</p>
          {error && <button onClick={() => void refresh()}>Try again</button>}
        </div>
      </main>
    );
  const current = nav.find((item) => item.href === path);
  const denied =
    (path.startsWith("/platform/team") && !canReadTeam(user.platformRole)) ||
    (path.startsWith("/platform/player-releases") &&
      !isAdmin(user.platformRole));
  return (
    <div className="staff-layout">
      {open && (
        <button
          className="mobile-overlay"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`staff-sidebar ${open ? "open" : ""}`}>
        <Link className="staff-brand" href="/platform">
          <OrionLogo height={62} dark={theme === "dark"} />
          <span>ORION PLATFORM</span>
        </Link>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {nav
            .filter((item) => !item.admin || isAdmin(user.platformRole))
            .map((item) => (
              <Link
                key={item.href}
                className={path === item.href ? "nav-link active" : "nav-link"}
                href={item.href}
                onClick={() => setOpen(false)}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <a
            href={`${customerUrl}/app`}
            target="_blank"
            rel="noreferrer"
            className="nav-link"
          >
            <ArrowUpRight size={17} />
            Customer dashboard
          </a>
          <div className="staff-profile">
            <div className="avatar">
              {user.fullName
                .split(" ")
                .map((s) => s[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div>
              <strong>{user.fullName}</strong>
              <small>{user.platformRole.replaceAll("_", " ")}</small>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={() =>
                void logout()
                  .then(() => router.push("/login"))
                  .catch((e) => toast.error(e.message))
              }
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <div className="staff-main">
        <header className="staff-header">
          <div className="row">
            <button
              className="icon-button mobile-menu"
              aria-label="Open menu"
              onClick={() => setOpen(true)}
            >
              <Menu size={22} />
            </button>
            <span>
              Internal operations{" "}
              <span className="breadcrumb">
                / {current?.label || "Platform"}
              </span>
            </span>
          </div>
          <div className="row">
            <span className="badge">STAFF ONLY</span>
            <button
              className="icon-button"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main className="page-content">
          {error && <p className="notice error">{error}</p>}
          {denied ? (
            <section className="glass-panel">
              <h1>Access restricted</h1>
              <p>Your role does not have access to this section.</p>
            </section>
          ) : (
            children
          )}
        </main>
      </div>
      <Toaster position="bottom-right" />
    </div>
  );
}
