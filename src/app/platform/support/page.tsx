import Link from "next/link";

export default function Page() {
  return (
    <div className="stack">
      <h1>Support</h1>
      <section className="glass-panel stack">
        <span className="badge">NOT YET AVAILABLE</span>
        <p>
          Support case management is planned. Contact your operations lead for
          help with an open case.
        </p>
        <Link className="btn-outline" href="/platform/devices">
          Check device status
        </Link>
      </section>
    </div>
  );
}
