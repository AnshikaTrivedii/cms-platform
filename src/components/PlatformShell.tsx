"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  BellRing,
  Building2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Download,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Toaster, toast } from "react-hot-toast";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { OrionLogo } from "./shared/OrionLogo";
import { canReadTeam, isAdmin, roleLabels } from "@/lib/roles";

const workspace = [
  { label: "Overview", href: "/platform", icon: LayoutDashboard },
  { label: "Organizations", href: "/platform/organizations", icon: Building2 },
  { label: "Devices", href: "/platform/devices", icon: Monitor },
  { label: "Billing", href: "/platform/billing", icon: CreditCard },
];
const administration = [
  { label: "Team", href: "/platform/team", icon: Users, allowed: canReadTeam },
  {
    label: "Player releases",
    href: "/platform/player-releases",
    icon: Download,
    allowed: isAdmin,
  },
  { label: "Settings", href: "/platform/settings", icon: Settings },
];
const upcoming = [
  { label: "Support", href: "/platform/support", icon: LifeBuoy },
  { label: "Reminders", href: "/platform/reminders", icon: BellRing },
  { label: "Reports", href: "/platform/reports", icon: BarChart3 },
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
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const restoreMenuFocus = useRef(false);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(path);

  useEffect(() => {
    if (!loading && !user && !error) router.replace("/login");
  }, [loading, user, error, router]);

  useEffect(() => {
    if (!open) {
      if (restoreMenuFocus.current) menuButton.current?.focus();
      restoreMenuFocus.current = false;
      return;
    }
    closeButton.current?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        restoreMenuFocus.current = true;
        setOpen(false);
      }
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);

  useEffect(() => {
    if (previousPath.current !== path)
      main.current?.focus({ preventScroll: true });
    previousPath.current = path;
  }, [path]);

  if (loading || !user)
    return (
      <main className="center-page">
        <div className="glass-panel stack">
          <h1>
            {error ? "Connection unavailable" : "Opening your workspace…"}
          </h1>
          {error && <p role="alert">{error}</p>}
          {error && <button onClick={() => void refresh()}>Try again</button>}
        </div>
      </main>
    );

  const current = [...workspace, ...administration, ...upcoming].find(
    (item) => item.href === path,
  );
  const denied = administration.some(
    (item) =>
      path === item.href && item.allowed && !item.allowed(user.platformRole),
  );
  const inUpcoming = upcoming.some((item) => item.href === path);
  function closeMenu() {
    restoreMenuFocus.current = true;
    setOpen(false);
  }
  function renderLink(item: (typeof workspace)[number]) {
    return (
      <Link
        key={item.href}
        className="nav-link"
        aria-current={path === item.href ? "page" : undefined}
        href={item.href}
        onClick={() => {
          if (path === item.href && open) closeMenu();
          else setOpen(false);
        }}
      >
        <item.icon size={18} />
        {item.label}
      </Link>
    );
  }
  const dashboardLink = (
    <a href={`${customerUrl}/app`} target="_blank" rel="noreferrer">
      Customer dashboard <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  );

  return (
    <div className="staff-layout">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      {open && (
        <button
          className="mobile-overlay"
          aria-label="Close menu backdrop"
          tabIndex={-1}
          onClick={closeMenu}
        />
      )}
      <aside
        id="staff-sidebar"
        className={`staff-sidebar ${open ? "open" : ""}`}
      >
        <div className="brand-row">
          <Link
            className="staff-brand"
            href="/platform"
            onClick={() => setOpen(false)}
          >
            <span className="brand-mark">
              <OrionLogo mark height={24} decorative />
            </span>
            <span>
              <strong>Orion Platform</strong>
              <small>Staff workspace</small>
            </span>
          </Link>
          <button
            ref={closeButton}
            className="icon-button mobile-menu"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Staff navigation">
          <div className="nav-group">
            <div className="nav-caption">Workspace</div>
            {workspace.map(renderLink)}
          </div>
          <div className="nav-group">
            <div className="nav-caption">Administration</div>
            {administration
              .filter(
                (item) => !item.allowed || item.allowed(user.platformRole),
              )
              .map(renderLink)}
          </div>
          <details
            className="nav-upcoming"
            key={String(inUpcoming)}
            open={inUpcoming}
          >
            <summary>
              Coming soon <ChevronDown size={15} />
            </summary>
            <div className="nav-group">{upcoming.map(renderLink)}</div>
          </details>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-customer">{dashboardLink}</div>
          <div className="staff-profile">
            <div className="avatar" aria-hidden="true">
              {user.fullName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </div>
            <div className="profile-text">
              <strong>{user.fullName}</strong>
              <small>{roleLabels[user.platformRole]}</small>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() =>
                void logout()
                  .then(() => router.push("/login"))
                  .catch((e) => toast.error(e.message))
              }
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className={`staff-main ${open ? "menu-open" : ""}`}>
        <header className="staff-header">
          <div className="row">
            <button
              ref={menuButton}
              className="icon-button mobile-menu"
              aria-label="Open menu"
              aria-controls="staff-sidebar"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{current?.label || "Platform"}</strong>
            </div>
          </div>
          <div className="row">
            <div className="header-customer">{dashboardLink}</div>
            <button
              className="icon-button theme-button"
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              onClick={toggleTheme}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main
          id="main-content"
          ref={main}
          tabIndex={-1}
          className="page-content"
        >
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          {denied ? (
            <section className="glass-panel stack">
              <h1>Access restricted</h1>
              <p>
                Ask your platform administrator if you need access to this page.
              </p>
              <Link className="btn-outline" href="/platform">
                Back to overview
              </Link>
            </section>
          ) : (
            children
          )}
        </main>
      </div>
      <Toaster
        position="bottom-right"
        toastOptions={{ className: "staff-toast" }}
      />
    </div>
  );
}
