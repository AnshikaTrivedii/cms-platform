"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { OrionLogo } from "@/components/shared/OrionLogo";
export default function Login() {
  const { user, login, loading, error: sessionError, refresh } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) router.replace("/platform");
  }, [user, router]);
  return (
    <main className="login-page">
      <section className="login-intro">
        <OrionLogo height={95} dark />
        <div className="eyebrow">
          <ShieldCheck size={16} /> ORION INTERNAL
        </div>
        <h1>
          One place for
          <br />
          every client operation.
        </h1>
        <p>
          Organizations, access, and billing.
          <br />
          The workspace for the people behind Orion.
        </p>
        <small>Orion Platform · Staff access</small>
      </section>
      <section className="login-form-wrap">
        <form
          className="login-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await login(email, password);
              router.replace("/platform");
            } catch (e) {
              setError(e instanceof Error ? e.message : "Unable to sign in");
            } finally {
              setBusy(false);
            }
          }}
        >
          <span className="badge">STAFF PORTAL</span>
          <h2>Welcome back</h2>
          <p>Sign in with your Orion staff account.</p>
          {(error || sessionError) && (
            <div className="notice error" role="alert">
              {error || sessionError}
              {sessionError && (
                <button type="button" onClick={() => void refresh()}>
                  Retry connection
                </button>
              )}
            </div>
          )}
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@orion-spectra.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button
            className="btn-primary"
            disabled={busy || loading || !!sessionError}
          >
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </button>
          <small>Need access? Contact your Orion administrator.</small>
        </form>
      </section>
    </main>
  );
}
