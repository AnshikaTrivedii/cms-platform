"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { OrionLogo } from "@/components/shared/OrionLogo";
export default function Login() {
  const { user, login, loading, error: sessionError, refresh } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user) router.replace("/platform");
  }, [user, router]);
  return (
    <main className="login-page">
      <section className="login-intro" aria-label="Orion Platform">
        <span className="staff-brand">
          <span className="brand-mark">
            <OrionLogo height={24} mark decorative />
          </span>
          <strong>Orion Platform</strong>
        </span>
        <div>
          <h2>Your digital signage workspace</h2>
          <p>
            Manage customer organizations, monitor devices, and review billing.
          </p>
        </div>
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
          <div>
            <h1>Sign in</h1>
            <p>Use your Orion staff account to continue.</p>
          </div>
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
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div className="password-field">
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-controls="login-password"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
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
