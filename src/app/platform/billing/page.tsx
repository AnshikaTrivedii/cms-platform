"use client";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { isAdmin } from "@/lib/roles";
import { useAuth } from "@/components/AuthProvider";
import { Empty, Status, useAction } from "@/components/FormParts";
type Plan = {
  id: string;
  code: string;
  version: number;
  name: string;
  currency: string;
  amountMinor: number;
  interval: string;
  deviceLimit: number | null;
};
type Subscription = {
  id: string;
  status: string;
  current: boolean;
  mode: string;
  provider: string;
  deviceLimit: number | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  lastReconciledAt: string | null;
  organization: { id: string; name: string };
  plan: Plan;
};
type Invoice = {
  id: string;
  providerInvoiceRef: string;
  status: string;
  currency: string;
  amountDueMinor: number;
  amountPaidMinor: number;
  organization: { name: string };
};
type Payment = {
  id: string;
  providerPaymentRef: string;
  status: string;
  amountMinor: number;
  currency: string;
  organization: { name: string };
};
type Event = {
  id: string;
  providerEventRef: string;
  status: string;
  attempts: number;
  receivedAt: string;
  lastError: string | null;
};
type Audit = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  targetId: string | null;
};
type Org = { id: string; name: string };
type Data = {
  plans: Plan[];
  subscriptions: Subscription[];
  invoices: Invoice[];
  payments: Payment[];
  events: Event[];
  audit: Audit[];
  organizations: Org[];
};
const tabs = [
  "Subscriptions",
  "Plans",
  "Invoices",
  "Payments",
  "Events",
  "Audit",
] as const;
function money(amount: number, currency: string) {
  try {
    const formatter = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    });
    return formatter.format(
      amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2),
    );
  } catch {
    return `${amount} ${currency} minor units`;
  }
}
function nullableLimit(raw: FormDataEntryValue | null) {
  const value = String(raw || "").trim();
  if (!value) return null;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1)
    throw new Error("Device limit must be a positive whole number");
  return n;
}
export default function Billing() {
  const { user } = useAuth();
  const admin = isAdmin(user?.platformRole);
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>("Subscriptions");
  const [form, setForm] = useState<"plan" | "subscription" | null>(null);
  const { run, busy, error } = useAction();
  const load = useCallback(async () => {
    const [
      plans,
      subscriptions,
      invoices,
      payments,
      events,
      audit,
      organizations,
    ] = await Promise.all([
      apiRequest<Plan[]>("/api/platform/billing/plans"),
      apiRequest<Subscription[]>("/api/platform/billing/subscriptions"),
      apiRequest<Invoice[]>("/api/platform/billing/invoices"),
      apiRequest<Payment[]>("/api/platform/billing/payments"),
      apiRequest<Event[]>("/api/platform/billing/events"),
      apiRequest<Audit[]>("/api/platform/billing/audit"),
      apiRequest<Org[]>("/api/platform/organizations"),
    ]);
    setData({
      plans,
      subscriptions,
      invoices,
      payments,
      events,
      audit,
      organizations,
    });
  }, []);
  useEffect(() => {
    void run(load); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ACCOUNT OPERATIONS</div>
          <h1>Billing</h1>
          <p>Plans, subscriptions, and payment visibility.</p>
        </div>
        <div className="row">
          <button disabled={busy} onClick={() => void run(load)}>
            Refresh
          </button>
          {admin && (
            <>
              <button
                disabled={busy}
                onClick={() => setForm(form === "plan" ? null : "plan")}
              >
                New plan
              </button>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={() =>
                  setForm(form === "subscription" ? null : "subscription")
                }
              >
                Assign subscription
              </button>
            </>
          )}
        </div>
      </div>
      <div className="notice">
        <strong>Live collections are not connected</strong>
        <p>
          Manual subscriptions and entitlements are available. Provider
          payments, invoices, and reconciliation require a configured
          integration. Changing billing state does not suspend customer
          accounts.
        </p>
      </div>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
      <div className="billing-stats">
        <section className="glass-panel">
          <small>Current subscriptions</small>
          <strong>
            {data?.subscriptions.filter((s) => s.current).length ?? "—"}
          </strong>
        </section>
        <section className="glass-panel">
          <small>Plan versions</small>
          <strong>{data?.plans.length ?? "—"}</strong>
        </section>
        <section className="glass-panel">
          <small>Failed provider events</small>
          <strong>
            {data?.events.filter((e) => e.status === "FAILED").length ?? "—"}
          </strong>
        </section>
      </div>
      {admin && form === "plan" && (
        <form
          className="glass-panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            void run(async () => {
              await apiRequest("/api/platform/billing/plans", {
                method: "POST",
                body: JSON.stringify({
                  ...Object.fromEntries(fields),
                  version: Number(fields.get("version")),
                  amountMinor: Number(fields.get("amountMinor")),
                  deviceLimit: nullableLimit(fields.get("deviceLimit")),
                }),
              });
              setForm((current) => (current === "plan" ? null : current));
              await load();
            }, "Plan version created");
          }}
        >
          <h3>Create plan version</h3>
          <p>
            Plan versions are immutable. Prices are reference amounts; this
            action does not charge a customer.
          </p>
          <div className="form-grid">
            <label>
              Plan name
              <input name="name" required />
            </label>
            <label>
              Code
              <input
                name="code"
                required
                pattern="[a-z0-9-]+"
                placeholder="business"
              />
            </label>
            <label>
              Version
              <input
                name="version"
                type="number"
                required
                min="1"
                step="1"
                defaultValue="1"
              />
            </label>
            <label>
              Currency (ISO code)
              <input
                name="currency"
                pattern="[A-Z]{3}"
                required
                maxLength={3}
                placeholder="Three-letter code"
              />
            </label>
            <label>
              Reference price (minor units)
              <input
                type="number"
                name="amountMinor"
                required
                min="0"
                step="1"
                placeholder="Amount in minor units"
              />
            </label>
            <label>
              Interval
              <select name="interval">
                <option>MONTH</option>
                <option>YEAR</option>
                <option>MANUAL</option>
              </select>
            </label>
            <label>
              Device allowance
              <input
                name="deviceLimit"
                type="number"
                min="1"
                step="1"
                placeholder="Unlimited"
              />
            </label>
          </div>
          <button className="btn-primary" disabled={busy}>
            Create plan version
          </button>
        </form>
      )}
      {admin && form === "subscription" && data && (
        <form
          className="glass-panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await apiRequest("/api/platform/billing/subscriptions", {
                method: "POST",
                body: JSON.stringify(fields),
              });
              setForm((current) =>
                current === "subscription" ? null : current,
              );
              await load();
            }, "Subscription assigned");
          }}
        >
          <h3>Assign manual subscription</h3>
          <p>
            The plan allowance replaces the organization’s current device limit.
            Existing devices and activation state are preserved.
          </p>
          <div className="form-grid">
            <label>
              Organization
              <select name="organizationId" required defaultValue="">
                <option value="" disabled>
                  Select organization
                </option>
                {data.organizations
                  .filter(
                    (org) =>
                      !data.subscriptions.some(
                        (sub) => sub.current && sub.organization.id === org.id,
                      ),
                  )
                  .map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Plan version
              <select name="planId" required defaultValue="">
                <option value="" disabled>
                  Select plan
                </option>
                {data.plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} v{plan.version} ·{" "}
                    {plan.deviceLimit ?? "Unlimited"} devices
                  </option>
                ))}
              </select>
            </label>
            <label>
              Initial state
              <select name="status">
                <option>ACTIVE</option>
                <option>TRIALING</option>
              </select>
            </label>
            <label>
              Audit reason
              <input name="reason" required maxLength={500} />
            </label>
          </div>
          <button className="btn-primary" disabled={busy}>
            Assign subscription
          </button>
        </form>
      )}
      <div className="tab-bar">
        {tabs.map((t) => (
          <button aria-pressed={tab === t} key={t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {!data ? (
        <section className="glass-panel">
          <Empty text="Loading billing records…" />
        </section>
      ) : (
        <>
          {tab === "Subscriptions" && (
            <section className="stack">
              {data.subscriptions.length === 0 && (
                <div className="glass-panel">
                  <Empty text="No subscriptions assigned. Existing organizations keep their current allowances." />
                </div>
              )}
              {data.subscriptions.map((sub) => (
                <section
                  className="glass-panel stack"
                  key={`${sub.id}-${sub.status}-${sub.deviceLimit}-${sub.cancelAtPeriodEnd}`}
                >
                  <div className="section-title">
                    <div>
                      <h3>{sub.organization.name}</h3>
                      <p>
                        {sub.plan.name} v{sub.plan.version} ·{" "}
                        {money(sub.plan.amountMinor, sub.plan.currency)} /{" "}
                        {sub.plan.interval.toLowerCase()}
                      </p>
                    </div>
                    <div className="row">
                      <span className="badge">{sub.mode}</span>
                      <Status>{sub.status}</Status>
                      {!sub.current && <span className="badge">HISTORY</span>}
                    </div>
                  </div>
                  <div className="row">
                    <span>{sub.deviceLimit ?? "Unlimited"} devices</span>
                    <span className="muted">
                      {sub.currentPeriodEnd
                        ? `Period ends ${new Date(sub.currentPeriodEnd).toLocaleDateString()}`
                        : "No provider billing period"}
                    </span>
                    {sub.cancelAtPeriodEnd && (
                      <span className="badge">CANCEL AT PERIOD END</span>
                    )}
                  </div>
                  {admin && sub.current && (
                    <form
                      className="stack sub-actions"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const fields = new FormData(e.currentTarget);
                        void run(async () => {
                          const payload: Record<string, unknown> = {
                            reason: fields.get("reason"),
                            deviceLimit: nullableLimit(
                              fields.get("deviceLimit"),
                            ),
                          };
                          if (sub.mode === "MANUAL") {
                            payload.status = fields.get("status");
                            payload.cancelAtPeriodEnd =
                              fields.get("cancelAtPeriodEnd") === "on";
                          }
                          await apiRequest(
                            `/api/platform/billing/subscriptions/${sub.id}`,
                            { method: "PATCH", body: JSON.stringify(payload) },
                          );
                          await load();
                        }, "Subscription updated");
                      }}
                    >
                      <div className="form-grid">
                        {sub.mode === "MANUAL" && (
                          <label>
                            State
                            <select name="status" defaultValue={sub.status}>
                              {[
                                "INCOMPLETE",
                                "TRIALING",
                                "ACTIVE",
                                "PAST_DUE",
                                "UNPAID",
                                "CANCELED",
                              ].map((state) => (
                                <option key={state}>{state}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label>
                          Device allowance override
                          <input
                            name="deviceLimit"
                            type="number"
                            min="1"
                            step="1"
                            defaultValue={sub.deviceLimit ?? ""}
                            placeholder="Unlimited"
                          />
                        </label>
                        <label>
                          Audit reason
                          <input name="reason" required maxLength={500} />
                        </label>
                      </div>
                      {sub.mode === "MANUAL" && (
                        <label className="row">
                          <input
                            type="checkbox"
                            name="cancelAtPeriodEnd"
                            defaultChecked={sub.cancelAtPeriodEnd}
                            style={{ width: "auto" }}
                          />
                          Cancel at period end (record only for manual
                          subscriptions)
                        </label>
                      )}
                      <div className="row">
                        <button disabled={busy}>Save subscription</button>
                        {sub.mode === "TEST" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                await apiRequest(
                                  `/api/platform/billing/subscriptions/${sub.id}/reconcile`,
                                  { method: "POST" },
                                );
                                await load();
                              }, "Provider state reconciled")
                            }
                          >
                            Reconcile provider
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </section>
              ))}
            </section>
          )}
          {tab === "Plans" && (
            <section className="glass-panel">
              <h3>Immutable plan versions</h3>
              {data.plans.length === 0 ? (
                <Empty text="No plans configured." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Plan</th>
                        <th>Reference price</th>
                        <th>Devices</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.plans.map((plan) => (
                        <tr key={plan.id}>
                          <td>
                            <strong>{plan.name}</strong>
                            <small>
                              {plan.code} · version {plan.version}
                            </small>
                          </td>
                          <td>
                            {money(plan.amountMinor, plan.currency)} /{" "}
                            {plan.interval.toLowerCase()}
                          </td>
                          <td>{plan.deviceLimit ?? "Unlimited"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab === "Invoices" && (
            <section className="glass-panel">
              <h3>Provider invoices</h3>
              {data.invoices.length === 0 ? (
                <Empty text="No provider invoices received. Tax invoice issuance is not configured." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Organization</th>
                        <th>Invoice</th>
                        <th>Due</th>
                        <th>Paid</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.invoices.map((i) => (
                        <tr key={i.id}>
                          <td>{i.organization.name}</td>
                          <td>{i.providerInvoiceRef}</td>
                          <td>{money(i.amountDueMinor, i.currency)}</td>
                          <td>{money(i.amountPaidMinor, i.currency)}</td>
                          <td>
                            <Status>{i.status}</Status>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab === "Payments" && (
            <section className="glass-panel">
              <h3>Provider payments</h3>
              {data.payments.length === 0 ? (
                <Empty text="No payment records received." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Organization</th>
                        <th>Payment</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.payments.map((p) => (
                        <tr key={p.id}>
                          <td>{p.organization.name}</td>
                          <td>{p.providerPaymentRef}</td>
                          <td>{money(p.amountMinor, p.currency)}</td>
                          <td>
                            <Status>{p.status}</Status>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab === "Events" && (
            <section className="glass-panel">
              <h3>Latest webhook deliveries</h3>
              {data.events.length === 0 ? (
                <Empty text="No verified provider events received." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Status</th>
                        <th>Attempts</th>
                        <th>Last error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.events.map((e) => (
                        <tr key={e.id}>
                          <td>
                            {e.providerEventRef}
                            <small>
                              {new Date(e.receivedAt).toLocaleString()}
                            </small>
                          </td>
                          <td>
                            <Status>{e.status}</Status>
                          </td>
                          <td>{e.attempts}</td>
                          <td>{e.lastError || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {tab === "Audit" && (
            <section className="glass-panel">
              <h3>Latest billing audit events</h3>
              {data.audit.length === 0 ? (
                <Empty text="No billing changes recorded." />
              ) : (
                data.audit.map((a) => (
                  <div className="list-row" key={a.id}>
                    <div>
                      <strong>{a.action}</strong>
                      <p>{a.summary}</p>
                      <small>{a.targetId}</small>
                    </div>
                    <small>{new Date(a.createdAt).toLocaleString()}</small>
                  </div>
                ))
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
