"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { displayLabel, nameCode } from "@/lib/display";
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
const tabLabels = { Events: "Payment events", Audit: "Change history" };
const intervalLabels: Record<string, string> = {
  MONTH: "Monthly",
  YEAR: "Yearly",
  MANUAL: "Manual",
};
const subscriptionStatuses = [
  "INCOMPLETE",
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "UNPAID",
  "CANCELED",
];
function currencyFormatter(currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency });
}
function money(amount: number, currency: string) {
  try {
    const formatter = currencyFormatter(currency);
    return formatter.format(
      amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2),
    );
  } catch {
    return `${amount} ${currency} minor units`;
  }
}
function priceInMinorUnits(raw: FormDataEntryValue | null, currency: string) {
  const digits =
    currencyFormatter(currency).resolvedOptions().maximumFractionDigits ?? 2;
  const match = /^(\d+)(?:[.,](\d+))?$/.exec(String(raw ?? "").trim());
  if (!match || (match[2]?.length ?? 0) > digits) {
    throw new Error(
      digits === 0
        ? `Enter a whole-number price for ${currency}`
        : `Enter a price with up to ${digits} decimal places for ${currency}`,
    );
  }
  const amount =
    Number(match[1]) * 10 ** digits +
    Number((match[2] ?? "").padEnd(digits, "0"));
  if (!Number.isSafeInteger(amount) || amount > 2_147_483_647)
    throw new Error("The reference price is above the supported limit");
  return amount;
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
  const eligibleOrganizations =
    data?.organizations.filter(
      (org) =>
        !data.subscriptions.some(
          (sub) => sub.current && sub.organization.id === org.id,
        ),
    ) ?? [];
  const subscriptionBlocker = !data?.plans.length
    ? "Create a plan before assigning a subscription."
    : eligibleOrganizations.length === 0
      ? "Every organization already has a current subscription, or there are no organizations yet."
      : null;
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Billing</h1>
          <p>
            Manage plans and subscriptions, and review customer billing records.
          </p>
        </div>
        <div className="row">
          <button disabled={busy} onClick={() => void run(load)}>
            Refresh
          </button>
          {admin && (
            <>
              <button
                disabled={busy || !data}
                aria-expanded={form === "plan"}
                onClick={() => setForm(form === "plan" ? null : "plan")}
              >
                New plan
              </button>
              <button
                className="btn-primary"
                disabled={busy || !data}
                aria-expanded={form === "subscription"}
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
        <strong>Automatic payments are off</strong>
        <p>
          You can record subscriptions and set device limits. Payment collection
          is disabled.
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
          <small>Available plan versions</small>
          <strong>{data?.plans.length ?? "—"}</strong>
        </section>
        <section className="glass-panel">
          <small>Failed payment events</small>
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
              const name = String(fields.get("name")).trim();
              if (!name) throw new Error("Enter a plan name");
              const code = String(
                fields.get("code") || nameCode(name).slice(0, 60),
              );
              if (!code)
                throw new Error("Enter a plan code under Advanced options");
              const latestVersion = (data?.plans ?? [])
                .filter((plan) => plan.code === code)
                .reduce((latest, plan) => Math.max(latest, plan.version), 0);
              const currency = String(fields.get("currency"))
                .trim()
                .toUpperCase();
              await apiRequest("/api/platform/billing/plans", {
                method: "POST",
                body: JSON.stringify({
                  name,
                  code,
                  version: Number(fields.get("version") || latestVersion + 1),
                  currency,
                  interval: fields.get("interval"),
                  amountMinor: priceInMinorUnits(
                    fields.get("amount"),
                    currency,
                  ),
                  deviceLimit: nullableLimit(fields.get("deviceLimit")),
                }),
              });
              setForm((current) => (current === "plan" ? null : current));
              setTab("Plans");
              await load();
            }, "Plan version created");
          }}
        >
          <div>
            <h2>Create a plan</h2>
            <p>Set the device limit and record a reference price.</p>
          </div>
          <div className="form-grid">
            <label>
              Plan name
              <input name="name" required maxLength={160} />
            </label>
            <label>
              Currency
              <input
                name="currency"
                pattern="[A-Za-z]{3}"
                required
                maxLength={3}
                list="billing-currencies"
                autoCapitalize="characters"
                placeholder="e.g. INR"
              />
            </label>
            <datalist id="billing-currencies">
              <option value="INR">Indian rupee</option>
              <option value="USD">US dollar</option>
              <option value="EUR">Euro</option>
              <option value="GBP">British pound</option>
            </datalist>
            <label>
              Reference price
              <input
                name="amount"
                inputMode="decimal"
                required
                maxLength={18}
                placeholder="e.g. 49.99"
              />
            </label>
            <label>
              Billing frequency
              <select name="interval">
                {Object.entries(intervalLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Device limit
              <input
                name="deviceLimit"
                type="number"
                min="1"
                step="1"
                placeholder="Unlimited"
              />
            </label>
          </div>
          <details className="form-options">
            <summary className="details-summary">
              Advanced options{" "}
              <ChevronDown size={16} className="disclosure-icon" />
            </summary>
            <div className="form-grid">
              <label>
                Plan code
                <input
                  name="code"
                  pattern="[a-z0-9\x2d]+"
                  maxLength={60}
                  placeholder="Generated from the plan name"
                />
              </label>
              <label>
                Version
                <input
                  name="version"
                  type="number"
                  min="1"
                  max="2147483647"
                  step="1"
                  placeholder="Next available version"
                />
              </label>
            </div>
          </details>
          <div className="form-footer">
            <button className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Create plan"}
            </button>
            <button type="button" disabled={busy} onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {admin &&
        form === "subscription" &&
        data &&
        (subscriptionBlocker ? (
          <section className="glass-panel stack">
            <h2>Assign subscription</h2>
            <p>{subscriptionBlocker}</p>
            <div className="form-footer">
              {!data.plans.length && (
                <button className="btn-primary" onClick={() => setForm("plan")}>
                  Create a plan
                </button>
              )}
              <button onClick={() => setForm(null)}>Close</button>
            </div>
          </section>
        ) : (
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
                setTab("Subscriptions");
                await load();
              }, "Subscription assigned");
            }}
          >
            <div>
              <h2>Assign subscription</h2>
              <p>The selected plan sets the organization’s device limit.</p>
            </div>
            <div className="form-grid">
              <label>
                Organization
                <select name="organizationId" required defaultValue="">
                  <option value="" disabled>
                    Select organization
                  </option>
                  {eligibleOrganizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Plan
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
                Starting status
                <select name="status">
                  <option value="ACTIVE">Active</option>
                  <option value="TRIALING">Trial</option>
                </select>
              </label>
              <label>
                Reason for this change
                <input
                  name="reason"
                  required
                  maxLength={500}
                  placeholder="e.g. Customer onboarding"
                />
              </label>
            </div>
            <div className="form-footer">
              <button className="btn-primary" disabled={busy}>
                {busy ? "Assigning…" : "Assign subscription"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setForm(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        ))}
      <div className="tab-bar" role="group" aria-label="Billing sections">
        {tabs.map((t) => (
          <button aria-pressed={tab === t} key={t} onClick={() => setTab(t)}>
            {t in tabLabels ? tabLabels[t as keyof typeof tabLabels] : t}
          </button>
        ))}
      </div>
      {!data ? (
        <section className="glass-panel">
          <Empty
            text={
              error
                ? "Use Refresh to try loading billing records again."
                : "Loading billing records…"
            }
          />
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
                        {money(sub.plan.amountMinor, sub.plan.currency)} ·{" "}
                        {intervalLabels[sub.plan.interval] ??
                          displayLabel(sub.plan.interval)}
                      </p>
                    </div>
                    <div className="row">
                      <span className="badge">{displayLabel(sub.mode)}</span>
                      <Status>{sub.status}</Status>
                      {!sub.current && <span className="badge">History</span>}
                    </div>
                  </div>
                  <div className="row">
                    <span>{sub.deviceLimit ?? "Unlimited"} devices</span>
                    {sub.currentPeriodEnd && (
                      <span className="muted">
                        Period ends{" "}
                        {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                      </span>
                    )}
                    {sub.cancelAtPeriodEnd && (
                      <span className="badge">Ends after this period</span>
                    )}
                  </div>
                  {admin && sub.current && (
                    <details className="sub-actions">
                      <summary className="details-summary">
                        Edit subscription{" "}
                        <ChevronDown size={16} className="disclosure-icon" />
                      </summary>
                      <form
                        className="stack"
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
                              {
                                method: "PATCH",
                                body: JSON.stringify(payload),
                              },
                            );
                            await load();
                          }, "Subscription updated");
                        }}
                      >
                        <div className="form-grid">
                          {sub.mode === "MANUAL" && (
                            <label>
                              Status
                              <select name="status" defaultValue={sub.status}>
                                {subscriptionStatuses.map((state) => (
                                  <option key={state} value={state}>
                                    {state === "TRIALING"
                                      ? "Trial"
                                      : displayLabel(state)}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                          <label>
                            Device limit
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
                            Reason for this change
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
                                }, "Subscription synced")
                              }
                            >
                              Sync with payment provider
                            </button>
                          )}
                        </div>
                      </form>
                    </details>
                  )}
                </section>
              ))}
            </section>
          )}
          {tab === "Plans" && (
            <section className="glass-panel">
              <h3 className="section-title">Plan versions</h3>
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
                            {money(plan.amountMinor, plan.currency)} ·{" "}
                            {intervalLabels[plan.interval] ??
                              displayLabel(plan.interval)}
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
              <h3 className="section-title">Invoices</h3>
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
              <h3 className="section-title">Payments</h3>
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
              <h3 className="section-title">Payment events</h3>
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
              <h3 className="section-title">Billing change history</h3>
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
