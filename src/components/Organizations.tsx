"use client";
import { useCallback, useEffect, useState } from "react";
import { Building2, Plus, Users, Copy, Monitor } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "./AuthProvider";
import { apiRequest } from "@/lib/api";
import { canCreateOrganization, canReadMembers, isAdmin } from "@/lib/roles";
import { Empty, Status, useAction } from "./FormParts";
type Organization = {
  id: string;
  name: string;
  slug: string;
  status: string;
  primaryContactName: string | null;
  primaryContactEmail: string | null;
  salesNotes: string | null;
  deviceLimit: number | null;
  storageLimitBytes?: string | null;
  storageUsedBytes?: string;
  _count: { devices: number; memberships?: number };
  memberships?: Array<{ role: string; status: string }>;
};
type Permission = { featureKey: string; accessLevel: string };
type Member = {
  id: string;
  role: string;
  status: string;
  user: { fullName: string; email: string };
  permissions: Permission[];
};
type Members = {
  memberships: Member[];
  invitations: Array<{
    id: string;
    email: string;
    role: string;
    status: string;
    expiresAt: string;
  }>;
};
const features = [
  "DASHBOARD",
  "ASSETS",
  "PLAYLISTS",
  "SCHEDULE",
  "TICKERS",
  "DEVICES",
  "REPORTS",
  "TEAM",
  "SETTINGS",
];
const levels: Record<string, string[]> = {
  DASHBOARD: ["NONE", "VIEW"],
  ASSETS: ["NONE", "VIEW", "EDIT"],
  PLAYLISTS: ["NONE", "VIEW", "EDIT"],
  SCHEDULE: ["NONE", "VIEW", "EDIT"],
  TICKERS: ["NONE", "VIEW", "EDIT"],
  DEVICES: ["NONE", "VIEW", "CONTROL"],
  REPORTS: ["NONE", "VIEW"],
  TEAM: ["NONE", "VIEW", "MANAGE"],
  SETTINGS: ["NONE", "VIEW", "MANAGE"],
};
const defaults = features.map((featureKey) => ({
  featureKey,
  accessLevel: featureKey === "DASHBOARD" ? "VIEW" : "NONE",
}));
function limit(value: FormDataEntryValue | null) {
  if (!String(value || "").trim()) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1)
    throw new Error("Device limit must be a positive whole number");
  return number;
}
const bytesPerGB = BigInt("1000000000");

function storageLimit(value: FormDataEntryValue | null) {
  const input = String(value ?? "").trim();
  if (!input) return null;
  if (!/^\d{1,10}(\.\d{1,9})?$/.test(input))
    throw new Error("Enter a storage limit in GB");
  const [whole, fraction = ""] = input.split(".");
  const bytes = BigInt(whole) * bytesPerGB + BigInt(fraction.padEnd(9, "0"));
  if (bytes <= BigInt(0) || bytes > BigInt("9223372036854775807"))
    throw new Error("Storage limit must be positive and within the supported range");
  return bytes.toString();
}

function storageGB(bytes: string) {
  const value = BigInt(bytes);
  const fraction = String(value % bytesPerGB).padStart(9, "0").replace(/0+$/, "");
  return String(value / bytesPerGB) + (fraction ? "." + fraction : "");
}

export function Organizations({ customerUrl }: { customerUrl: string }) {
  const { user } = useAuth();
  const role = user?.platformRole;
  const admin = isAdmin(role);
  const create = canCreateOrganization(role);
  const readMembers = canReadMembers(role);
  const [organizations, setOrganizations] = useState<Organization[] | null>(
    null,
  );
  const [selected, setSelected] = useState("");
  const [loadedMembers, setLoadedMembers] = useState<{
    organizationId: string;
    data: Members;
  } | null>(null);
  const members =
    loadedMembers?.organizationId === selected ? loadedMembers.data : null;
  const [showCreate, setShowCreate] = useState(false);
  const [invitation, setInvitation] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const { run, busy, error } = useAction();
  const load = useCallback(async () => {
    const rows = await apiRequest<Organization[]>(
      "/api/platform/organizations",
    );
    setOrganizations(rows);
    setSelected((old) =>
      rows.some((row) => row.id === old) ? old : rows[0]?.id || "",
    );
  }, []);
  useEffect(() => {
    void run(load); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  useEffect(() => {
    let active = true;
    if (selected && readMembers)
      void apiRequest<Members>(
        `/api/platform/organizations/${selected}/members`,
      )
        .then((result) => {
          if (active)
            setLoadedMembers({ organizationId: selected, data: result });
        })
        .catch((e) => {
          if (active) toast.error(e.message);
        });
    return () => {
      active = false;
    };
  }, [selected, readMembers]);
  const organization = organizations?.find((row) => row.id === selected);
  const reloadMembers = async () => {
    if (readMembers && selected)
      setLoadedMembers({
        organizationId: selected,
        data: await apiRequest<Members>(
          `/api/platform/organizations/${selected}/members`,
        ),
      });
  };
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CLIENT OPERATIONS</div>
          <h1>Organizations</h1>
          <p>Onboard clients and manage their access.</p>
        </div>
        <div className="row">
          <button disabled={busy} onClick={() => void run(load)}>
            Refresh
          </button>
          {create && (
            <button
              className="btn-primary"
              disabled={busy}
              onClick={() => setShowCreate(!showCreate)}
            >
              <Plus size={16} />
              New organization
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {showCreate && create && (
        <form
          className="glass-panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            void run(async () => {
              const deviceLimit = limit(fields.get("deviceLimit"));
              const data = Object.fromEntries(fields);
              const created = await apiRequest<Organization>(
                "/api/platform/organizations",
                {
                  method: "POST",
                  body: JSON.stringify({
                    ...data,
                    primaryContactEmail:
                      String(data.primaryContactEmail || "").trim() ||
                      undefined,
                    deviceLimit: deviceLimit ?? undefined,
                  }),
                },
              );
              await load();
              setSelected(created.id);
              setShowCreate(false);
            }, "Organization created");
          }}
        >
          <h3>Create organization</h3>
          <div className="form-grid">
            <label>
              Organization name
              <input required name="name" />
            </label>
            <label>
              Slug
              <input
                required
                name="slug"
                pattern="[a-z0-9-]+"
                placeholder="acme-signage"
              />
            </label>
            <label>
              Primary contact
              <input name="primaryContactName" />
            </label>
            <label>
              Contact email
              <input name="primaryContactEmail" type="email" />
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
            <label>
              Sales notes
              <textarea name="salesNotes" rows={2} />
            </label>
          </div>
          <button disabled={busy} className="btn-primary">
            Create organization
          </button>
        </form>
      )}
      <div className="organization-layout">
        <section className="glass-panel org-directory">
          <div className="section-title">
            <h3>Directory</h3>
            <span className="badge">{organizations?.length ?? "—"}</span>
          </div>
          <input
            type="search"
            aria-label="Search organizations"
            placeholder="Search organizations…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {!organizations ? (
            <Empty text="Loading organizations…" />
          ) : organizations.length === 0 ? (
            <Empty text="No organizations yet." />
          ) : (
            <div className="org-list">
              {organizations
                .filter((row) =>
                  `${row.name} ${row.slug}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((row) => (
                  <button
                    key={row.id}
                    disabled={busy}
                    className={`org-item ${selected === row.id ? "selected" : ""}`}
                    onClick={() => {
                      setSelected(row.id);
                      setInvitation(null);
                    }}
                  >
                    <span className="tile-icon">
                      <Building2 size={19} />
                    </span>
                    <span>
                      <strong>{row.name}</strong>
                      <small>{row.slug}</small>
                    </span>
                    <Status>{row.status}</Status>
                  </button>
                ))}
            </div>
          )}
        </section>
        <div className="stack">
          {organization ? (
            <>
              <section className="glass-panel stack" key={organization.id}>
                <div className="section-title">
                  <div>
                    <h2>{organization.name}</h2>
                    <p>{organization.slug}</p>
                  </div>
                  <Status>{organization.status}</Status>
                </div>
                <div className="row">
                  <span className="badge">
                    <Monitor size={14} />
                    {organization._count.devices} /{" "}
                    {organization.deviceLimit ?? "Unlimited"} devices
                  </span>
                  <span className="badge">
                    <Users size={14} />
                    {organization._count.memberships ??
                      organization.memberships?.length ??
                      0}{" "}
                    members
                  </span>
                </div>
                {admin ? (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fields = new FormData(e.currentTarget);
                      void run(async () => {
                        await apiRequest(
                          `/api/platform/organizations/${selected}`,
                          {
                            method: "PATCH",
                            body: JSON.stringify({
                              ...Object.fromEntries(fields),
                              primaryContactEmail:
                                String(
                                  fields.get("primaryContactEmail") || "",
                                ).trim() || null,
                              deviceLimit: limit(fields.get("deviceLimit")),
                            }),
                          },
                        );
                        await load();
                      }, "Organization updated");
                    }}
                  >
                    <div className="form-grid">
                      <label>
                        Name
                        <input
                          name="name"
                          required
                          defaultValue={organization.name}
                        />
                      </label>
                      <label>
                        Primary contact
                        <input
                          name="primaryContactName"
                          defaultValue={organization.primaryContactName || ""}
                        />
                      </label>
                      <label>
                        Contact email
                        <input
                          type="email"
                          name="primaryContactEmail"
                          defaultValue={organization.primaryContactEmail || ""}
                        />
                      </label>
                      <label>
                        Device limit
                        <input
                          type="number"
                          min="1"
                          step="1"
                          name="deviceLimit"
                          placeholder="Unlimited"
                          defaultValue={organization.deviceLimit ?? ""}
                        />
                      </label>
                      <label>
                        Sales notes
                        <textarea
                          name="salesNotes"
                          defaultValue={organization.salesNotes || ""}
                        />
                      </label>
                    </div>
                    <div className="row">
                      <button disabled={busy}>Save organization</button>
                      {organization.status === "DRAFT" && (
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await apiRequest(
                                `/api/platform/organizations/${selected}/activate`,
                                {
                                  method: "PATCH",
                                  body: JSON.stringify({
                                    activationNote:
                                      "Activated in Orion Platform",
                                  }),
                                },
                              );
                              await load();
                            }, "Organization activated")
                          }
                        >
                          Activate organization
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <dl>
                    <dt>Contact</dt>
                    <dd>
                      {organization.primaryContactName || "—"}
                      <small>{organization.primaryContactEmail}</small>
                    </dd>
                    <dt>Sales notes</dt>
                    <dd>{organization.salesNotes || "—"}</dd>
                  </dl>
                )}
              </section>
              {create && (
                <form
                  className="glass-panel stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    void run(async () => {
                      const result = await apiRequest<{ token: string }>(
                        `/api/platform/organizations/${selected}/first-admin-invitations`,
                        { method: "POST", body: JSON.stringify(fields) },
                      );
                      setInvitation(
                        `${customerUrl}/accept-invitation?token=${encodeURIComponent(result.token)}`,
                      );
                      await reloadMembers();
                    }, "First administrator invited");
                  }}
                >
                  <h3>Invite first organization admin</h3>
                  <p>
                    Available when the organization has no active administrator
                    or pending first-admin invitation.
                  </p>
                  <div className="form-grid">
                    <label>
                      Full name
                      <input name="fullName" required />
                    </label>
                    <label>
                      Email
                      <input name="email" type="email" required />
                    </label>
                  </div>
                  <button disabled={busy}>Create first-admin invitation</button>
                  {invitation && (
                    <div className="notice">
                      <code className="break-word">{invitation}</code>
                      <button
                        type="button"
                        onClick={() =>
                          void navigator.clipboard
                            .writeText(invitation)
                            .then(() => toast.success("Invitation link copied"))
                        }
                      >
                        <Copy size={14} />
                        Copy link
                      </button>
                    </div>
                  )}
                </form>
              )}
              {readMembers && (
                <section className="glass-panel stack">
                  <div className="section-title">
                    <h3>Organization members</h3>
                    <button
                      disabled={busy}
                      onClick={() => void run(reloadMembers)}
                    >
                      Refresh members
                    </button>
                  </div>
                  {members ? (
                    <>
                      {members.memberships.length === 0 && (
                        <Empty text="No active members." />
                      )}
                      {members.memberships.map((member) => (
                        <MemberEditor
                          key={`${member.id}-${JSON.stringify(member.permissions)}`}
                          member={member}
                          editable={admin}
                          busy={busy}
                          save={(permissions) =>
                            run(async () => {
                              await apiRequest(
                                `/api/platform/organizations/${selected}/members/${member.id}/permissions`,
                                {
                                  method: "PATCH",
                                  body: JSON.stringify({ permissions }),
                                },
                              );
                              await reloadMembers();
                            }, "Permissions saved")
                          }
                          remove={() => {
                            if (
                              window.confirm(
                                `Remove ${member.user.email} from this organization?`,
                              )
                            )
                              void run(async () => {
                                await apiRequest(
                                  `/api/platform/organizations/${selected}/members/${member.id}`,
                                  { method: "DELETE" },
                                );
                                await reloadMembers();
                                await load();
                              }, "Member removed");
                          }}
                        />
                      ))}
                      {members.invitations.length > 0 && (
                        <div>
                          <h4>Pending invitations</h4>
                          {members.invitations.map((invite) => (
                            <div className="list-row" key={invite.id}>
                              <span>
                                {invite.email}
                                <small>
                                  {invite.role} · Expires{" "}
                                  {new Date(
                                    invite.expiresAt,
                                  ).toLocaleDateString()}
                                </small>
                              </span>
                              <Status>{invite.status}</Status>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <Empty text="Loading members…" />
                  )}
                  {admin && organization.status === "ACTIVE" && (
                    <form
                      className="stack member-editor"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const fields = Object.fromEntries(new FormData(form));
                        void run(async () => {
                          await apiRequest(
                            `/api/platform/organizations/${selected}/members`,
                            {
                              method: "POST",
                              body: JSON.stringify({
                                ...fields,
                                permissions: defaults,
                              }),
                            },
                          );
                          form.reset();
                          await reloadMembers();
                          await load();
                        }, "Organization user created");
                      }}
                    >
                      <h4>Add organization user</h4>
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
                      </div>
                      <p>
                        New users start with dashboard access only. Configure
                        their permissions below after creation.
                      </p>
                      <button disabled={busy}>Create organization user</button>
                    </form>
                  )}
                </section>
              )}
              {organization.storageUsedBytes !== undefined && (
                <section className="glass-panel stack" key={organization.id + "-storage"}>
                  <div className="section-title">
                    <div>
                      <h2>Media storage</h2>
                      <p>
                        {storageGB(organization.storageUsedBytes)} GB used
                        {organization.storageLimitBytes
                          ? " of " + storageGB(organization.storageLimitBytes) + " GB"
                          : " · Unlimited"}
                      </p>
                    </div>
                  </div>
                  {admin && (
                    <form
                      className="stack"
                      key={organization.storageLimitBytes ?? "unlimited"}
                      onSubmit={(event) => {
                        event.preventDefault();
                        const fields = new FormData(event.currentTarget);
                        void run(async () => {
                          const storageLimitBytes = storageLimit(fields.get("storageLimit"));
                          await apiRequest(`/api/platform/organizations/${organization.id}`, {
                            method: "PATCH",
                            body: JSON.stringify({ storageLimitBytes }),
                          });
                          await load();
                        }, "Storage limit updated");
                      }}
                    >
                      <div className="form-grid">
                        <label>
                          Storage limit (GB)
                          <input
                            name="storageLimit"
                            inputMode="decimal"
                            placeholder="Unlimited"
                            defaultValue={organization.storageLimitBytes
                              ? storageGB(organization.storageLimitBytes)
                              : ""}
                          />
                        </label>
                      </div>
                      <div className="row">
                        <button disabled={busy}>Save storage limit</button>
                      </div>
                    </form>
                  )}
                </section>
              )}
            </>
          ) : (
            <section className="glass-panel">
              <Empty text="Select an organization to view its details." />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
function MemberEditor({
  member,
  editable,
  busy,
  save,
  remove,
}: {
  member: Member;
  editable: boolean;
  busy: boolean;
  save: (permissions: Permission[]) => Promise<void>;
  remove: () => void;
}) {
  const [permissions, setPermissions] = useState(member.permissions);
  return (
    <details className="member-editor">
      <summary>
        <span>
          <strong>{member.user.fullName}</strong>
          <small>
            {member.user.email} · {member.role.replaceAll("_", " ")}
          </small>
        </span>
        <Status>{member.status}</Status>
      </summary>
      <div className="form-grid">
        {features.map((feature) => (
          <label key={feature}>
            {feature.replaceAll("_", " ")}
            <select
              aria-label={`${member.user.email} ${feature} access`}
              disabled={!editable || busy}
              value={
                permissions.find((p) => p.featureKey === feature)
                  ?.accessLevel ?? "DEFAULT"
              }
              onChange={(e) =>
                setPermissions((current) => [
                  ...current.filter((p) => p.featureKey !== feature),
                  { featureKey: feature, accessLevel: e.target.value },
                ])
              }
            >
              <option value="DEFAULT" disabled>
                Role default
              </option>
              {levels[feature].map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {editable && (
        <div className="row">
          <button disabled={busy} onClick={() => void save(permissions)}>
            Save permissions
          </button>
          <button className="danger" disabled={busy} onClick={remove}>
            Remove member
          </button>
        </div>
      )}
    </details>
  );
}
