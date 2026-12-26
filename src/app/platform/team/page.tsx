"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiRequest } from "@/lib/api";
import { isAdmin, roleLabels, type PlatformRole } from "@/lib/roles";
import { useAction, Status, Empty } from "@/components/FormParts";
type Staff = {
  id: string;
  fullName: string;
  email: string;
  platformRole: PlatformRole;
  status: string;
};
export default function Team() {
  const { user } = useAuth();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const { run, busy, error } = useAction();
  const load = async () =>
    setStaff(await apiRequest<Staff[]>("/api/platform/users"));
  useEffect(() => {
    if (isAdmin(user?.platformRole))
      void run(load); /* session changes reload the directory */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.platformRole]);
  if (!isAdmin(user?.platformRole)) return null;
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Team</h1>
          <p>View Orion staff accounts and the access each person has.</p>
        </div>
        <div className="row">
          <button disabled={busy} onClick={() => void run(load)}>
            Refresh
          </button>
          {user?.platformRole === "SUPER_ADMIN" && (
            <button
              className="btn-primary"
              aria-expanded={showCreate}
              onClick={() => setShowCreate(!showCreate)}
            >
              Add staff account
            </button>
          )}
        </div>
      </div>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
      {user?.platformRole === "SUPER_ADMIN" && showCreate && (
        <form
          className="glass-panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            void run(async () => {
              await apiRequest("/api/platform/users", {
                method: "POST",
                body: JSON.stringify(Object.fromEntries(fields)),
              });
              form.reset();
              setShowCreate(false);
              await load();
            }, "Staff account created");
          }}
        >
          <h2>Add staff account</h2>
          <div className="form-grid">
            <label>
              Full name
              <input name="fullName" required />
            </label>
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Initial password
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <label>
              Platform role
              <select name="platformRole" required defaultValue="">
                <option value="" disabled>
                  Choose a role
                </option>
                {(["PLATFORM_ADMIN", "SALES", "SUPPORT"] as const).map(
                  (role) => (
                    <option key={role} value={role}>
                      {roleLabels[role]}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          <div className="form-footer">
            <button disabled={busy} className="btn-primary">
              {busy ? "Creating…" : "Create staff account"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowCreate(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <section className="glass-panel">
        <div className="section-title">
          <h3>Staff directory</h3>
          <span className="muted">{staff?.length ?? "—"} accounts</span>
        </div>
        {!staff ? (
          <Empty
            text={
              error
                ? "Use Refresh to try loading staff accounts again."
                : "Loading staff…"
            }
          />
        ) : staff.length === 0 ? (
          <Empty text="No staff accounts found." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <strong>{person.fullName}</strong>
                      <small>{person.email}</small>
                    </td>
                    <td>{roleLabels[person.platformRole]}</td>
                    <td>
                      <Status>{person.status}</Status>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
