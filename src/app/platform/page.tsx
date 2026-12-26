"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Building2,
  ChevronRight,
  CircleAlert,
  CreditCard,
  Monitor,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiRequest } from "@/lib/api";

const statuses = [
  { key: "online", label: "Online" },
  { key: "offline", label: "Offline" },
  { key: "warning", label: "Warning" },
  { key: "unpaired", label: "Unpaired" },
] as const;
type FleetSummary = { total: number } & Record<
  (typeof statuses)[number]["key"],
  number
>;
type OverviewData = {
  organizations?: number | null;
  fleet?: FleetSummary | null;
};
const tasks = [
  {
    title: "Manage organizations",
    text: "Find a customer, update their details, or manage access.",
    href: "/platform/organizations",
    icon: Building2,
    tone: "green",
  },
  {
    title: "Check device health",
    text: "See what’s online and find screens that need attention.",
    href: "/platform/devices",
    icon: Monitor,
    tone: "blue",
  },
  {
    title: "Review billing",
    text: "Find plans, subscriptions, invoices, and payments.",
    href: "/platform/billing",
    icon: CreditCard,
    tone: "purple",
  },
];

export default function Overview() {
  const { user } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<OverviewData>({});
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    void apiRequest<unknown[]>("/api/platform/organizations", options)
      .then((rows) => {
        if (!controller.signal.aborted)
          setData((current) => ({ ...current, organizations: rows.length }));
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setData((current) => ({ ...current, organizations: null }));
      });
    void apiRequest<{ summary: FleetSummary }>(
      "/api/platform/devices?pageSize=1",
      options,
    )
      .then(({ summary }) => {
        if (!controller.signal.aborted)
          setData((current) => ({ ...current, fleet: summary }));
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setData((current) => ({ ...current, fleet: null }));
      });
    return () => controller.abort();
  }, [attempt]);

  const { organizations, fleet } = data;
  const unavailable = organizations === null || fleet === null;
  const metrics = [
    {
      label: "Organizations",
      value: organizations,
      detail: "Customer workspaces",
      icon: Building2,
      tone: "purple",
    },
    {
      label: "Total devices",
      value: fleet?.total,
      detail: "Across all organizations",
      icon: Monitor,
      tone: "blue",
    },
    {
      label: "Online devices",
      value: fleet?.online,
      detail: "Connected and reporting",
      icon: Activity,
      tone: "green",
    },
    {
      label: "Need attention",
      value: fleet && fleet.offline + fleet.warning,
      detail: "Offline or showing a warning",
      icon: CircleAlert,
      tone: "amber",
    },
  ];

  return (
    <div className="stack dashboard">
      <div className="page-heading">
        <div>
          <h1>Platform overview</h1>
          <p>
            Welcome back, {user?.fullName.trim().split(/\s+/)[0]}. Here’s what’s
            happening across your workspace.
          </p>
        </div>
      </div>
      <section className="overview-hero">
        <div>
          <h2>Keep your screens running</h2>
          <p>
            Check which screens are connected and see what needs your attention.
          </p>
          <Link className="btn-primary" href="/platform/devices">
            Open device monitor <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section aria-label="Workspace at a glance" className="dashboard-metrics">
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <div className="glass-panel metric" key={label}>
            <div className="metric-heading">
              <span className={`tile-icon tone-${tone}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span>{label}</span>
            </div>
            <strong>{value?.toLocaleString() ?? "—"}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </section>
      {unavailable && (
        <div className="notice row between" role="status">
          Some overview counts are temporarily unavailable.
          <button
            onClick={() => {
              setData((current) => ({
                organizations: current.organizations ?? undefined,
                fleet: current.fleet ?? undefined,
              }));
              setAttempt((value) => value + 1);
            }}
          >
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      )}
      <div className="dashboard-panels">
        <section className="glass-panel dashboard-panel">
          <div className="dashboard-panel-heading">
            <h2>Quick actions</h2>
          </div>
          <div className="task-list">
            {tasks.map(({ title, text, href, icon: Icon, tone }) => (
              <Link key={href} href={href} className="task-link">
                <span className={`tile-icon tone-${tone}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
        <section className="glass-panel dashboard-panel">
          <div className="dashboard-panel-heading">
            <h2>Device status</h2>
            <p>Across all organizations and unassigned screens.</p>
          </div>
          <div className="device-status-bar" aria-hidden="true">
            {fleet &&
              statuses.map(({ key }) => (
                <span
                  data-status={key}
                  key={key}
                  style={{ flexGrow: fleet[key] }}
                />
              ))}
          </div>
          <ul className="device-status-list">
            {statuses.map(({ key, label }) => (
              <li key={key}>
                <span
                  className="status-dot"
                  data-status={key}
                  aria-hidden="true"
                />
                {label}
                <strong>{fleet?.[key].toLocaleString() ?? "—"}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
