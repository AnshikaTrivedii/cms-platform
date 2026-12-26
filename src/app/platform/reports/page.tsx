import Link from "next/link";

export default function Page() {
  return (
    <div className="stack">
      <h1>Reports</h1>
      <section className="glass-panel stack">
        <span className="badge">NOT YET AVAILABLE</span>
        <p>
          Platform reporting is planned. You can see current device counts on
          the overview.
        </p>
        <Link className="btn-outline" href="/platform">
          Back to overview
        </Link>
      </section>
    </div>
  );
}
