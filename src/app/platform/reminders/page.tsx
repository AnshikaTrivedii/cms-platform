import Link from "next/link";

export default function Page() {
  return (
    <div className="stack">
      <h1>Reminders</h1>
      <section className="glass-panel stack">
        <span className="badge">NOT YET AVAILABLE</span>
        <p>Onboarding reminders and renewal notifications are planned.</p>
        <Link className="btn-outline" href="/platform/organizations">
          View organizations
        </Link>
      </section>
    </div>
  );
}
