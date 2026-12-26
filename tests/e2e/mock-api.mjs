// Contract fixture only: the real NestJS role/tenant/billing tests live in the API patch.
import http from "node:http";
const roles = ["SUPER_ADMIN", "PLATFORM_ADMIN", "SALES", "SUPPORT"];
const organizations = [
  {
    id: "org-a",
    name: "Acme Screens",
    slug: "acme",
    status: "ACTIVE",
    primaryContactName: "Ava",
    primaryContactEmail: "ava@example.invalid",
    salesNotes: "",
    deviceLimit: 10,
    storageLimitBytes: null,
    storageUsedBytes: "1250000000",
    _count: { devices: 2, memberships: 1 },
  },
];
const plans = [],
  subscriptions = [],
  staff = [
    {
      id: "staff-1",
      fullName: "Orion Admin",
      email: "super_admin@test.invalid",
      platformRole: "SUPER_ADMIN",
      status: "ACTIVE",
    },
  ];
const requests = [];
function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}
http
  .createServer(async (req, res) => {
    if (req.url === "/ready") return send(res, 200, { ok: true });
    if (req.url === "/__requests") return send(res, 200, requests);
    let body = "";
    for await (const chunk of req) body += chunk;
    let data = {};
    try {
      if (body) data = JSON.parse(body);
    } catch {
      return send(res, 400, { message: "Invalid JSON" });
    }
    const role = req.headers.authorization?.slice("Bearer fixture:".length);
    const user = {
      id: `user-${role}`,
      fullName: `Orion ${role}`,
      email: `${role?.toLowerCase()}@test.invalid`,
      platformRole: role,
    };
    if (req.url === "/api/platform/auth/login") {
      const role = data.email?.split("@")[0]?.toUpperCase();
      if (!roles.includes(role) || data.password !== "TestStaff!2026")
        return send(res, 401, { message: "Invalid credentials" });
      return send(res, 200, {
        accessToken: `fixture:${role}`,
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        user: {
          id: `user-${role}`,
          fullName: `Orion ${role}`,
          email: data.email,
          platformRole: role,
        },
      });
    }
    if (!roles.includes(role))
      return send(res, 401, { message: "Invalid token" });
    if (req.url === "/api/platform/auth/me") return send(res, 200, user);
    requests.push({
      url: req.url,
      method: req.method,
      authorization: req.headers.authorization,
      organization: req.headers["x-organization-id"] ?? null,
    });
    const path = req.url?.replace("/api/platform/", "");
    const admin = ["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(role);
    if (path === "organizations") {
      if (req.method === "GET") return send(res, 200, organizations);
      if (!admin && role !== "SALES")
        return send(res, 403, { message: "Forbidden" });
      const org = {
        ...data,
        id: `org-${organizations.length + 1}`,
        status: "DRAFT",
        deviceLimit: data.deviceLimit ?? null,
        _count: { devices: 0, memberships: 0 },
      };
      organizations.push(org);
      return send(res, 201, org);
    }
    if (path?.split("?")[0] === "devices") {
      if (req.method !== "GET") return send(res, 404, { message: "Not found" });
      const query = new URL(req.url, "http://localhost").searchParams;
      const tenant = { id: "org-b", name: "Bluebird Retail", slug: "bluebird" };
      const common = {
        isPaired: true,
        location: "Front lobby",
        ip: "192.0.2.1",
        playerVersion: "1.8.0",
        androidVersion: "13",
        deviceModel: "Test screen",
        cpu: 14,
        ram: 32,
        temp: 38,
        networkStatus: "CONNECTED",
        playbackStatus: "PLAYING",
        assignment: "Lobby playlist",
        currentContent: "Welcome.mp4",
        lastSeenAt: new Date().toISOString(),
      };
      const fleet = [
        {
          ...common,
          id: "device-a",
          name: "Lobby Screen",
          status: "online",
          organization: organizations[0],
        },
        {
          ...common,
          id: "device-b",
          name: "Retail Screen",
          status: "offline",
          organization: tenant,
          lastSeenAt: "2026-01-01T00:00:00Z",
        },
        {
          ...common,
          id: "device-c",
          name: "Unassigned Screen",
          status: "unpaired",
          organization: null,
          isPaired: false,
          lastSeenAt: null,
        },
      ];
      const items = fleet.filter(
        (device) =>
          (!query.get("organizationId") ||
            (query.get("organizationId") === "unassigned"
              ? device.organization === null
              : device.organization?.id === query.get("organizationId"))) &&
          (!query.get("status") ||
            query.get("status") === "all" ||
            device.status === query.get("status")) &&
          (!query.get("q") ||
            [device.name, device.organization?.name]
              .join(" ")
              .toLowerCase()
              .includes(query.get("q").toLowerCase())),
      );
      return send(res, 200, {
        items,
        total: items.length,
        page: 1,
        pageSize: 50,
        summary: { total: 3, online: 1, offline: 1, warning: 0, unpaired: 1 },
        organizations: [organizations[0], tenant],
        updatedAt: new Date().toISOString(),
      });
    }
    const match = /^organizations\/([^/]+)(.*)$/.exec(path || "");
    if (match) {
      const org = organizations.find((o) => o.id === match[1]);
      if (!org) return send(res, 404, { message: "Not found" });
      if (match[2] === "/members" && req.method === "GET")
        return send(
          res,
          role === "SALES" ? 403 : 200,
          role === "SALES"
            ? { message: "Forbidden" }
            : {
                memberships: [
                  {
                    id: "member-a",
                    role: "MANAGER",
                    status: "ACTIVE",
                    user: {
                      fullName: "Ava Client",
                      email: "ava@example.invalid",
                    },
                    permissions: [
                      { featureKey: "DASHBOARD", accessLevel: "VIEW" },
                    ],
                  },
                ],
                invitations: [],
              },
        );
      if (match[2] === "/first-admin-invitations")
        return send(res, 201, { token: "test-invitation" });
      if (!admin) return send(res, 403, { message: "Forbidden" });
      if (match[2] === "/activate") {
        org.status = "ACTIVE";
        return send(res, 200, org);
      }
      if (!match[2] && req.method === "PATCH") {
        Object.assign(org, data);
        return send(res, 200, org);
      }
      return send(res, 200, { ok: true });
    }
    if (path === "users") {
      if (!admin) return send(res, 403, { message: "Forbidden" });
      if (req.method === "GET") return send(res, 200, staff);
      if (role !== "SUPER_ADMIN")
        return send(res, 403, { message: "Forbidden" });
      const created = {
        id: `staff-${staff.length + 1}`,
        fullName: data.fullName,
        email: data.email,
        platformRole: data.platformRole,
        status: "ACTIVE",
      };
      staff.push(created);
      return send(res, 201, created);
    }
    if (path === "player-releases")
      return send(
        res,
        admin ? 200 : 403,
        admin ? { releases: [], devices: [] } : { message: "Forbidden" },
      );
    if (path === "billing/plans") {
      if (req.method === "GET") return send(res, 200, plans);
      if (!admin) return send(res, 403, { message: "Forbidden" });
      const plan = { ...data, id: `plan-${plans.length + 1}` };
      plans.push(plan);
      return send(res, 201, plan);
    }
    if (path === "billing/subscriptions") {
      if (req.method === "GET") return send(res, 200, subscriptions);
      if (!admin) return send(res, 403, { message: "Forbidden" });
      const plan = plans.find((p) => p.id === data.planId);
      const organization = organizations.find(
        (o) => o.id === data.organizationId,
      );
      const sub = {
        ...data,
        id: `sub-${subscriptions.length + 1}`,
        current: true,
        mode: "MANUAL",
        provider: "manual",
        plan,
        organization,
        deviceLimit: plan.deviceLimit,
        cancelAtPeriodEnd: false,
      };
      subscriptions.push(sub);
      return send(res, 201, sub);
    }
    if (path?.startsWith("billing/subscriptions/") && req.method === "PATCH") {
      if (!admin) return send(res, 403, { message: "Forbidden" });
      const sub = subscriptions.find((s) => s.id === path.split("/")[2]);
      Object.assign(sub, data);
      return send(res, 200, sub);
    }
    if (path?.startsWith("billing/")) return send(res, 200, []);
    return send(res, 404, { message: "Not found" });
  })
  .listen(4011, "127.0.0.1");
