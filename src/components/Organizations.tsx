"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  Plus,
  Users,
  Copy,
  Monitor,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "./AuthProvider";
import { apiRequest } from "@/lib/api";
import { canCreateOrganization, canReadMembers, isAdmin } from "@/lib/roles";
import { displayLabel, nameCode } from "@/lib/display";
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
type OrganizationView = "Overview" | "People" | "Storage";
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
    throw new Error(
      "Storage limit must be positive and within the supported range",
    );
  return bytes.toString();
}

function storageGB(bytes: string) {
  const value = BigInt(bytes);
  const fraction = String(value % bytesPerGB)
    .padStart(9, "0")
    .replace(/0+$/, "");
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
  const [view, setView] = useState<OrganizationView>("Overview");
  const detail = useRef<HTMLDivElement>(null);
  const [loadedMembers, setLoadedMembers] = useState<{
    organizationId: string;
    data: Members | null;
  } | null>(null);
  const members =
    loadedMembers?.organizationId === selected ? loadedMembers.data : null;
  const [showCreate, setShowCreate] = useState(false);
  const [createdInvitation, setCreatedInvitation] = useState<{
    organizationId: string;
    url: string;
  } | null>(null);
  const invitation =
    createdInvitation?.organizationId === selected
      ? createdInvitation.url
      : null;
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
        .catch(() => {
          if (active)
            setLoadedMembers({ organizationId: selected, data: null });
        });
    return () => {
      active = false;
    };
  }, [selected, readMembers]);
  const organization = organizations?.find((row) => row.id === selected);
  const memberCount =
    organization?._count.memberships ?? organization?.memberships?.length ?? 0;
  const visibleOrganizations = organizations?.filter((row) =>
    `${row.name} ${row.slug}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const adminExists = members?.memberships.some(
    (member) => member.role === "ORG_ADMIN" && member.status === "ACTIVE",
  );
  const adminInvitePending = members?.invitations.some(
    (invite) => invite.role === "ORG_ADMIN" && invite.status === "PENDING",
  );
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
          <h1>Organizations</h1>
          <p>
            Set up customer workspaces and manage their people, devices, and
            storage.
          </p>
        </div>
        <div className="row">
          <button disabled={busy} onClick={() => void run(load)}>
            Refresh
          </button>
          {create && (
            <button
              className="btn-primary"
              disabled={busy || !organizations}
              aria-expanded={showCreate}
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
              const name = String(data.name).trim();
              if (!name) throw new Error("Enter an organization name");
              const base = nameCode(name).slice(0, 55) || "organization";
              let slug = base;
              let suffix = 2;
              while (organizations?.some((row) => row.slug === slug)) {
                slug = `${base}-${suffix++}`;
              }
              const created = await apiRequest<Omit<Organization, "_count">>(
                "/api/platform/organizations",
                {
                  method: "POST",
                  body: JSON.stringify({
                    ...data,
                    name,
                    slug: data.slug || slug,
                    primaryContactEmail:
                      String(data.primaryContactEmail || "").trim() ||
                      undefined,
                    deviceLimit: deviceLimit ?? undefined,
                  }),
                },
              );
              setOrganizations((current) => [
                { storageUsedBytes: "0", ...created, _count: { devices: 0 } },
                ...(current ?? []).filter((row) => row.id !== created.id),
              ]);
              setSelected(created.id);
              setView("People");
              setShowCreate(false);
              setSearch("");
            }, "Organization created");
          }}
        >
          <div>
            <h2>Create organization</h2>
            <p>
              Start with a name. You can add contact details and limits later.
            </p>
          </div>
          <div className="form-grid">
            <label>
              Organization name
              <input
                required
                name="name"
                placeholder="e.g. Northwind Screens"
              />
            </label>
          </div>
          <details className="form-options">
            <summary className="details-summary">
              Optional details{" "}
              <ChevronDown size={16} className="disclosure-icon" />
            </summary>
            <div className="form-grid">
              <label>
                Contact name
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
              <label>
                Workspace URL name
                <input
                  name="slug"
                  pattern="[a-z0-9\x2d]+"
                  placeholder="Generated from the name"
                />
              </label>
            </div>
          </details>
          <div className="form-footer">
            <button disabled={busy} className="btn-primary">
              {busy ? "Creating…" : "Create organization"}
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
            <Empty
              text={
                error
                  ? "Use Refresh to try loading organizations again."
                  : "Loading organizations…"
              }
            />
          ) : organizations.length === 0 ? (
            <Empty text="No organizations yet." />
          ) : visibleOrganizations?.length === 0 ? (
            <Empty text="No organizations match your search." />
          ) : (
            <div className="org-list">
              {visibleOrganizations?.map((row) => (
                <button
                  key={row.id}
                  disabled={busy}
                  aria-pressed={selected === row.id}
                  aria-controls="organization-detail"
                  className={`org-item ${selected === row.id ? "selected" : ""}`}
                  onClick={() => {
                    setSelected(row.id);
                    if (selected !== row.id) setView("Overview");
                    if (window.matchMedia("(max-width: 1080px)").matches)
                      detail.current?.scrollIntoView({ block: "start" });
                  }}
                >
                  <span className="tile-icon">
                    <Building2 size={19} />
                  </span>
                  <span>
                    <strong>{row.name}</strong>
                  </span>
                  <Status>{row.status}</Status>
                </button>
              ))}
            </div>
          )}
        </section>
        <div className="stack org-detail" ref={detail} id="organization-detail">
          {organization ? (
            <>
              <section className="glass-panel stack" key={organization.id}>
                <div className="section-title">
                  <div>
                    <h2>{organization.name}</h2>
                  </div>
                  <Status>{organization.status}</Status>
                </div>
                <div className="row">
                  <span className="badge">
                    <Monitor size={14} />
                    {organization._count.devices}{" "}
                    {organization._count.devices === 1 ? "device" : "devices"}
                    {organization.deviceLimit !== null &&
                      ` · Limit ${organization.deviceLimit}`}
                  </span>
                  <span className="badge">
                    <Users size={14} />
                    {memberCount} {memberCount === 1 ? "member" : "members"}
                  </span>
                </div>
                <div
                  className="tab-bar"
                  aria-label="Organization sections"
                  role="group"
                >
                  {(organization.storageUsedBytes === undefined
                    ? (["Overview", "People"] as const)
                    : (["Overview", "People", "Storage"] as const)
                  ).map((section) => (
                    <button
                      key={section}
                      aria-pressed={section === view}
                      onClick={() => setView(section)}
                    >
                      {section}
                    </button>
                  ))}
                </div>
              </section>
              {(view === "Overview" ||
                (view === "Storage" &&
                  organization.storageUsedBytes === undefined)) && (
                <>
                  {organization.status === "DRAFT" && (
                    <section className="glass-panel stack">
                      <div>
                        <h3>Set up this workspace</h3>
                        <p style={{ marginTop: 5 }}>
                          Invite the first administrator, then activate the
                          workspace when it’s ready.
                        </p>
                      </div>
                      <div className="row">
                        {create && (
                          <button onClick={() => setView("People")}>
                            Go to invitations
                          </button>
                        )}
                        {admin && (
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
                    </section>
                  )}
                  <section className="glass-panel stack">
                    <h3>Organization details</h3>
                    <dl>
                      <dt>Contact</dt>
                      <dd>
                        {organization.primaryContactName ||
                          (organization.primaryContactEmail
                            ? null
                            : "No contact added")}
                        {organization.primaryContactEmail && (
                          <small>{organization.primaryContactEmail}</small>
                        )}
                      </dd>
                      <dt>Device limit</dt>
                      <dd>{organization.deviceLimit ?? "Unlimited"}</dd>
                      <dt>Sales notes</dt>
                      <dd>{organization.salesNotes || "No notes added"}</dd>
                    </dl>
                    {admin && (
                      <details className="form-options" key={organization.id}>
                        <summary className="details-summary">
                          Edit organization details{" "}
                          <ChevronDown size={16} className="disclosure-icon" />
                        </summary>
                        <form
                          className="stack"
                          key={JSON.stringify([
                            organization.name,
                            organization.primaryContactName,
                            organization.primaryContactEmail,
                            organization.deviceLimit,
                            organization.salesNotes,
                          ])}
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
                                    deviceLimit: limit(
                                      fields.get("deviceLimit"),
                                    ),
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
                                defaultValue={
                                  organization.primaryContactName || ""
                                }
                              />
                            </label>
                            <label>
                              Contact email
                              <input
                                type="email"
                                name="primaryContactEmail"
                                defaultValue={
                                  organization.primaryContactEmail || ""
                                }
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
                          </div>
                        </form>
                      </details>
                    )}
                  </section>
                </>
              )}
              {view === "People" && create && (
                <form
                  className="glass-panel stack"
                  key={`invitation-${selected}`}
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
                      setCreatedInvitation({
                        organizationId: selected,
                        url: `${customerUrl}/accept-invitation?token=${encodeURIComponent(result.token)}`,
                      });
                      await reloadMembers();
                    }, "First administrator invited");
                  }}
                >
                  <div>
                    <h3>First administrator</h3>
                    <p>
                      {adminExists
                        ? "This organization already has an administrator."
                        : adminInvitePending || invitation
                          ? "The invitation is waiting for the administrator to accept it."
                          : "Create a link to share with the person who will manage this workspace."}
                    </p>
                  </div>
                  {!adminExists && !adminInvitePending && !invitation && (
                    <>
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
                      <button className="btn-primary" disabled={busy}>
                        Create invitation link
                      </button>
                    </>
                  )}
                  {invitation && (
                    <div className="notice">
                      <strong>Share this link with the administrator</strong>
                      <code className="break-word">{invitation}</code>
                      <button
                        type="button"
                        onClick={() =>
                          void navigator.clipboard
                            .writeText(invitation)
                            .then(() => toast.success("Invitation link copied"))
                            .catch(() =>
                              toast.error(
                                "Copy the link manually from the text above.",
                              ),
                            )
                        }
                      >
                        <Copy size={14} />
                        Copy link
                      </button>
                    </div>
                  )}
                </form>
              )}
              {view === "People" && readMembers && (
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
                                  {displayLabel(invite.role)} · Expires{" "}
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
                    <Empty
                      text={
                        loadedMembers?.organizationId === selected
                          ? "Members couldn’t be loaded. Select Refresh members to try again."
                          : "Loading members…"
                      }
                    />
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
                        New users start with dashboard access only. You can
                        update their permissions in the member list.
                      </p>
                      <button disabled={busy}>Create organization user</button>
                    </form>
                  )}
                </section>
              )}
              {view === "Storage" &&
                organization.storageUsedBytes !== undefined && (
                  <section
                    className="glass-panel stack"
                    key={organization.id + "-storage"}
                  >
                    <div className="section-title">
                      <div>
                        <h2>Media storage</h2>
                        <p>
                          {storageGB(organization.storageUsedBytes)} GB used
                          {organization.storageLimitBytes
                            ? " of " +
                              storageGB(organization.storageLimitBytes) +
                              " GB"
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
                            const storageLimitBytes = storageLimit(
                              fields.get("storageLimit"),
                            );
                            await apiRequest(
                              `/api/platform/organizations/${organization.id}`,
                              {
                                method: "PATCH",
                                body: JSON.stringify({ storageLimitBytes }),
                              },
                            );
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
                              defaultValue={
                                organization.storageLimitBytes
                                  ? storageGB(organization.storageLimitBytes)
                                  : ""
                              }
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
            {member.user.email} · {displayLabel(member.role)}
          </small>
        </span>
        <span className="row">
          <Status>{member.status}</Status>
          <ChevronDown size={16} className="disclosure-icon" />
        </span>
      </summary>
      <div className="form-grid">
        {features.map((feature) => (
          <label key={feature}>
            {displayLabel(feature)}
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
                <option key={level} value={level}>
                  {level === "NONE" ? "No access" : displayLabel(level)}
                </option>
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
