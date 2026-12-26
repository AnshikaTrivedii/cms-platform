"use client";
import { useEffect, useRef, useState } from "react";
import { Monitor, RefreshCw, Search } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { displayLabel } from "@/lib/display";
import { Status, Empty } from "@/components/FormParts";

type DeviceStatus = "online" | "offline" | "warning" | "unpaired";
type Organization = { id: string; name: string; slug: string };
type Device = {
  id: string;
  name: string;
  status: DeviceStatus;
  isPaired: boolean;
  organization: Organization | null;
  location: string;
  ip: string;
  playerVersion: string;
  androidVersion: string;
  deviceModel: string;
  lastSeenAt: string | null;
  cpu: number;
  ram: number;
  temp: number;
  networkStatus: string;
  playbackStatus: string;
  assignment: string | null;
  currentContent: string | null;
};
type Fleet = {
  items: Device[];
  total: number;
  page: number;
  pageSize: number;
  organizations: Organization[];
  updatedAt: string;
  summary: {
    total: number;
    online: number;
    offline: number;
    warning: number;
    unpaired: number;
  };
};
type Result = {
  key: string;
  query: string;
  data: Fleet | null;
  error: string | null;
};
const statuses = ["all", "online", "offline", "warning", "unpaired"] as const;
function timestamp(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never reported";
}

export default function DevicesPage() {
  const [organizationId, setOrganizationId] = useState("");
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const inFlight = useRef(false);
  const params = new URLSearchParams({
    page: String(page),
    pageSize: "50",
    status,
  });
  if (organizationId) params.set("organizationId", organizationId);
  if (search) params.set("q", search);
  const query = params.toString();
  const key = `${query}:${refresh}`;
  const data = result?.query === query ? result.data : null;
  const pending = result?.key !== key;
  const error = result?.key === key ? result.error : null;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    inFlight.current = true;
    void apiRequest<Fleet>(`/api/platform/devices?${query}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (active) {
          setResult({ key, query, data: response, error: null });
          setOrganizations(response.organizations);
        }
      })
      .catch((error) => {
        if (active)
          setResult((previous) => ({
            key,
            query,
            data: previous?.query === query ? previous.data : null,
            error:
              error instanceof Error ? error.message : "Unable to load devices",
          }));
      })
      .finally(() => {
        if (active) inFlight.current = false;
      });
    return () => {
      active = false;
      controller.abort();
      inFlight.current = false;
    };
  }, [key, query]);
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !inFlight.current)
        setRefresh((value) => value + 1);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  const totals = data?.summary ?? result?.data?.summary;
  const pageCount = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Devices</h1>
          <p>Check which screens are connected and what they’re playing.</p>
        </div>
        <button
          disabled={pending}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <RefreshCw size={16} className={pending ? "device-refreshing" : ""} />
          {pending ? "Refreshing…" : "Refresh now"}
        </button>
      </div>
      <section
        aria-label="Fleet totals across all organizations"
        className="device-totals"
      >
        {(
          [
            ["total", "All devices"],
            ["online", "Online"],
            ["offline", "Offline"],
            ["warning", "Warning"],
            ["unpaired", "Unpaired"],
          ] as const
        ).map(([field, label]) => (
          <button
            className="glass-panel device-total-button"
            key={field}
            aria-pressed={status === (field === "total" ? "all" : field)}
            onClick={() => {
              setStatus(field === "total" ? "all" : field);
              setPage(1);
            }}
          >
            <small>{label}</small>
            <strong>{totals?.[field] ?? "—"}</strong>
          </button>
        ))}
      </section>
      <div className="row between">
        <small>Totals include all organizations and unassigned devices.</small>
        <label className="row">
          <input
            type="checkbox"
            style={{ width: "auto" }}
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
          />
          Refresh every 30 seconds
        </label>
      </div>
      <section className="glass-panel stack">
        <form
          className="device-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(draft.trim());
            setPage(1);
          }}
        >
          <label>
            Organization
            <select
              value={organizationId}
              onChange={(e) => {
                setOrganizationId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All organizations</option>
              <option value="unassigned">No organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as typeof status);
                setPage(1);
              }}
            >
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {value === "all"
                    ? "All statuses"
                    : value[0].toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Search devices
            <input
              type="search"
              maxLength={100}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Name, organization, or location"
            />
          </label>
          <button type="submit">
            <Search size={16} />
            Search
          </button>
          <button
            type="button"
            onClick={() => {
              setOrganizationId("");
              setStatus("all");
              setDraft("");
              setSearch("");
              setPage(1);
            }}
          >
            Reset
          </button>
        </form>
        {error && (
          <div className="notice error" role="alert">
            {error}
            {data && (
              <small>
                Showing the last successful readings. Try refreshing.
              </small>
            )}
          </div>
        )}
        <div className="row between">
          <span className="muted">
            {data
              ? `${data.total} matching device${data.total === 1 ? "" : "s"}`
              : pending
                ? "Loading devices…"
                : "Device readings unavailable"}
          </span>
          <div className="row">
            <small>{data && `Updated ${timestamp(data.updatedAt)}`}</small>
            {data && data.items.length > 0 && (
              <button
                aria-expanded={showDetails}
                onClick={() => setShowDetails(!showDetails)}
              >
                {showDetails
                  ? "Hide technical details"
                  : "Show technical details"}
              </button>
            )}
          </div>
        </div>
        {data ? (
          data.items.length ? (
            <div
              className="table-wrap"
              aria-busy={pending}
              role="region"
              aria-label="Device results"
              tabIndex={0}
            >
              <table
                className={`device-monitor-table ${showDetails ? "with-details" : ""}`}
              >
                <caption className="visually-hidden">
                  Devices across all organizations
                </caption>
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Organization</th>
                    <th>Status</th>
                    <th className="device-playback">Playback</th>
                    {showDetails && (
                      <>
                        <th>Health</th>
                        <th>Player</th>
                      </>
                    )}
                    <th className="device-last-seen">Last seen</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((device) => (
                    <tr key={device.id}>
                      <td>
                        <strong className="row">
                          <Monitor size={15} />
                          {device.name}
                        </strong>
                        <small>{device.location || "No location"}</small>
                        {showDetails && (
                          <small>{device.ip || "IP not reported"}</small>
                        )}
                      </td>
                      <td>
                        {device.organization ? (
                          <>
                            <strong>{device.organization.name}</strong>
                            {showDetails && (
                              <small>{device.organization.slug}</small>
                            )}
                          </>
                        ) : (
                          <span className="muted">Not assigned</span>
                        )}
                      </td>
                      <td>
                        <Status>{device.status}</Status>
                        <small className="device-mobile-info">
                          {timestamp(device.lastSeenAt)}
                        </small>
                        {showDetails && (
                          <small>
                            {device.networkStatus === "UNKNOWN"
                              ? "Network not reported"
                              : displayLabel(device.networkStatus)}
                          </small>
                        )}
                      </td>
                      <td className="device-playback">
                        <span
                          className="device-content"
                          title={device.assignment || undefined}
                        >
                          {device.assignment || "No playlist or layout"}
                        </span>
                        <small
                          className="device-content"
                          title={device.currentContent || undefined}
                        >
                          {device.currentContent || "No content reported"}
                        </small>
                        {showDetails && (
                          <small>
                            {device.playbackStatus === "UNKNOWN"
                              ? "Playback not reported"
                              : displayLabel(device.playbackStatus)}
                          </small>
                        )}
                      </td>
                      {showDetails && (
                        <>
                          <td>
                            {device.lastSeenAt ? (
                              <>
                                <span>
                                  CPU {device.cpu}% · RAM {device.ram}%
                                </span>
                                <small>{device.temp}°C</small>
                              </>
                            ) : (
                              <span className="muted">Not reported</span>
                            )}
                          </td>
                        </>
                      )}
                      <td className="device-last-seen">
                        {device.playerVersion || "Not reported"}
                        <small>
                          {device.androidVersion
                            ? `Android ${device.androidVersion}`
                            : "Android not reported"}
                        </small>
                        <small>{device.deviceModel || ""}</small>
                      </td>
                      <td>
                        <time dateTime={device.lastSeenAt ?? undefined}>
                          {timestamp(device.lastSeenAt)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty text="No devices match these filters." />
          )
        ) : pending ? (
          <Empty text="Loading device readings…" />
        ) : null}
        {data && data.total > 0 && (
          <div className="row between">
            <small>
              Page {data.page} of {pageCount}
            </small>
            <div className="row">
              <button
                disabled={pending || page === 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </button>
              <button
                disabled={pending || page >= pageCount}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
