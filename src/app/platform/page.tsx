"use client";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Users,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { isAdmin } from "@/lib/roles";
export default function Overview() {
  const { user } = useAuth();
  const cards = [
    {
      title: "Organizations",
      text: "Onboarding, device allowances, and tenant access.",
      href: "/platform/organizations",
      icon: Building2,
    },
    ...(isAdmin(user?.platformRole)
      ? [
          {
            title: "Internal team",
            text: "Orion staff accounts and platform roles.",
            href: "/platform/team",
            icon: Users,
          },
        ]
      : []),
    {
      title: "Billing",
      text: "Plans, subscriptions, invoices, and payment history.",
      href: "/platform/billing",
      icon: CreditCard,
    },
  ];
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR OPERATIONS WORKSPACE</div>
          <h1>Platform overview</h1>
          <p>
            Welcome back, {user?.fullName.split(" ")[0]}. Keep every
            organization moving.
          </p>
        </div>
        <span className="badge">
          <ShieldCheck size={14} />
          {user?.platformRole.replaceAll("_", " ")}
        </span>
      </div>
      <section className="overview-hero">
        <div>
          <span className="eyebrow">ORION PLATFORM</span>
          <h2>
            Everything behind
            <br />a seamless screen.
          </h2>
          <p>Manage the organizations and people that power your network.</p>
          <Link className="btn-primary" href="/platform/organizations">
            View organizations <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="orbit" aria-hidden>
          <div className="orbit-inner">
            <Building2 size={48} />
          </div>
        </div>
      </section>
      <div className="card-grid">
        {cards.map((c) => (
          <Link
            href={c.href}
            className="glass-panel overview-card"
            key={c.href}
          >
            <div className="row between">
              <div className="tile-icon">
                <c.icon size={23} />
              </div>
              <ArrowUpRight size={18} />
            </div>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
          </Link>
        ))}
      </div>
      <section className="glass-panel">
        <h3>Operational notes</h3>
        <p>
          Billing is an administrative foundation. Live collections are disabled
          until a payment provider is configured. Support, reminders, and
          reports are marked as upcoming.
        </p>
      </section>
    </div>
  );
}
