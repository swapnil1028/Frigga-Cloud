import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Lock,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { incidentsApi } from "../api/incidents";
import { servicesApi } from "../api/services";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import ServiceForm from "../components/ServiceForm";
import Skeleton from "../components/Skeleton";
import Table from "../components/Table";
import Tabs from "../components/Tabs";
import Toast from "../components/Toast";
import { formatRelativeTime, incidentStatusTone, serviceStatusTone } from "../utils/format";

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-time">{new Date(point.checkedAt).toLocaleString()}</div>
      <div className="chart-tooltip-row">
        <span>Status</span>
        <Badge tone={point.status === "up" ? "success" : "danger"} dot>
          {point.status}
        </Badge>
      </div>
      <div className="chart-tooltip-row">
        <span>Latency</span>
        <strong className="mono">
          {point.responseTimeMs == null ? "-" : `${point.responseTimeMs} ms`}
        </strong>
      </div>
      {point.statusCode != null && (
        <div className="chart-tooltip-row">
          <span>HTTP code</span>
          <span className="mono">{point.statusCode}</span>
        </div>
      )}
      {point.error && <div style={{ color: "var(--danger)", fontSize: 11.5 }}>{point.error}</div>}
    </div>
  );
}

export default function ServiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [checks, setChecks] = useState([]);
  const [uptime, setUptime] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [range, setRange] = useState("24h");
  const [showAllChecks, setShowAllChecks] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkingNow, setCheckingNow] = useState(false);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ message: "", tone: "success" });

  useEffect(() => {
    if (!toast.message) return undefined;
    const timeout = window.setTimeout(() => setToast({ message: "", tone: "success" }), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [serviceData, checkData, uptimeData, incidentData] = await Promise.all([
        servicesApi.get(id),
        servicesApi.checks(id, range),
        servicesApi.uptime(id, range),
        incidentsApi.list({ serviceId: id }),
      ]);
      setService(serviceData);
      setChecks(checkData);
      setUptime(uptimeData);
      setIncidents(incidentData);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  }, [id, range]);

  useEffect(() => {
    load();
  }, [load]);

  const runManualCheck = async () => {
    setCheckingNow(true);
    setError("");
    try {
      const updated = await servicesApi.checkNow(id);
      setService(updated);
      setToast({
        message: `Check completed: ${updated.currentStatus}`,
        tone: updated.currentStatus === "down" ? "danger" : "success",
      });
      await load();
    } catch (apiError) {
      setToast({ message: apiError.message, tone: "danger" });
    } finally {
      setCheckingNow(false);
    }
  };

  const toggleActive = async () => {
    setSubmitting(true);
    try {
      const updated = await servicesApi.update(id, { isActive: !service.isActive });
      setService(updated);
      setToast({
        message: updated.isActive ? "Monitoring resumed" : "Monitoring paused",
        tone: "success",
      });
    } catch (apiError) {
      setToast({ message: apiError.message, tone: "danger" });
    } finally {
      setSubmitting(false);
    }
  };

  const removeService = async () => {
    setSubmitting(true);
    try {
      await servicesApi.remove(id);
      navigate("/dashboard");
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
      setDeleteOpen(false);
    }
  };

  const chartData = useMemo(
    () =>
      checks.map((check) => ({
        ...check,
        time: new Date(check.checkedAt).getTime(),
        down: check.status === "down" ? (check.responseTimeMs ?? 0) : null,
      })),
    [checks],
  );

  const recentRows = useMemo(() => {
    const reversed = checks.slice().reverse();
    return showAllChecks ? reversed : reversed.slice(0, 25);
  }, [checks, showAllChecks]);

  if (loading && !service) {
    return (
      <div className="page">
        <Skeleton height={38} width={240} />
        <div style={{ marginTop: 18 }}>
          <Card>
            <Skeleton height={320} />
          </Card>
        </div>
      </div>
    );
  }
  if (error && !service) {
    return (
      <div className="page">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="page">
      <Link className="back-link" to="/dashboard">
        <ArrowLeft size={15} /> Back to Dashboard
      </Link>

      <header className="page-header service-header">
        <div>
          <h1>{service.name}</h1>
          <div className="service-meta">
            <Badge
              tone={service.isActive ? serviceStatusTone(service.currentStatus) : "neutral"}
              dot
              pulse={service.isActive && service.currentStatus === "up"}
            >
              {service.isActive ? service.currentStatus : "paused"}
            </Badge>
            <a className="service-meta-link" href={service.url} target="_blank" rel="noreferrer">
              {service.url} <ExternalLink size={12} />
            </a>
            <span className="meta-pill mono">{service.method}</span>
            <span className="meta-pill mono">{service.intervalMinutes}m</span>
            <span className="meta-pill mono">HTTP {service.expectedStatus}</span>
            <span className="meta-pill">
              {service.isPublic ? <Globe size={11} /> : <Lock size={11} />}
              {service.isPublic ? "Public" : "Private"}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <Button variant="primary" type="button" loading={checkingNow} onClick={runManualCheck}>
            {!checkingNow && <RefreshCw size={15} />} Check now
          </Button>
          <Button variant="secondary" type="button" onClick={() => setEditOpen(true)}>
            <Pencil size={15} /> Edit
          </Button>
          <Button variant="secondary" type="button" loading={submitting} onClick={toggleActive}>
            {service.isActive ? <Pause size={15} /> : <Play size={15} />}
            {service.isActive ? "Pause" : "Resume"}
          </Button>
          <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} /> Delete
          </Button>
        </div>
      </header>

      <div className="detail-toolbar">
        <Tabs
          items={[
            { label: "24h", value: "24h" },
            { label: "7d", value: "7d" },
            { label: "30d", value: "30d" },
          ]}
          value={range}
          onChange={setRange}
        />
        <span style={{ color: "var(--muted)", fontSize: 13 }}>
          Last checked {formatRelativeTime(service.lastCheckedAt)}
        </span>
      </div>

      <div className="uptime-grid">
        <Card className="uptime-stat">
          <span>Uptime ({range})</span>
          <strong className={uptime?.uptimePercent >= 99 ? "stat-success" : undefined}>
            {uptime?.uptimePercent == null ? "No data" : `${uptime.uptimePercent}%`}
          </strong>
        </Card>
        <Card className="uptime-stat">
          <span>Total checks ({range})</span>
          <strong>{uptime?.totalChecks ?? 0}</strong>
        </Card>
        <Card className="uptime-stat">
          <span>Successful checks</span>
          <strong className="stat-success">{uptime?.successfulChecks ?? 0}</strong>
        </Card>
        <Card className="uptime-stat">
          <span>Avg response time</span>
          <strong>
            {uptime?.avgResponseTimeMs == null ? "No data" : `${uptime.avgResponseTimeMs} ms`}
          </strong>
        </Card>
      </div>

      <Card className="chart-card">
        <div className="chart-card-header">
          <h2>Response latency ({range})</h2>
          <div className="chart-legend">
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--primary)" }} />
              Response time (ms)
            </span>
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: "var(--danger)" }} />
              Failed check
            </span>
          </div>
        </div>
        {chartData.length === 0 ? (
          <EmptyState
            title="No check data in this window"
            description="Run a manual check now or wait for the next scheduled check."
          />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
              <defs>
                <linearGradient id="latencyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(value) =>
                  range === "24h"
                    ? new Date(value).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : new Date(value).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })
                }
                stroke="var(--muted)"
                fontSize={12}
              />
              <YAxis
                stroke="var(--muted)"
                fontSize={12}
                tickFormatter={(value) => `${value}ms`}
                width={62}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="responseTimeMs"
                stroke="var(--primary)"
                strokeWidth={2}
                fill="url(#latencyGradient)"
                dot={false}
                isAnimationActive={false}
              />
              <Scatter
                data={chartData.filter((point) => point.down != null)}
                dataKey="down"
                fill="var(--danger)"
                shape="circle"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card className="detail-section">
        <div className="detail-section-header">
          <h2>Recent checks</h2>
          {checks.length > 25 && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => setShowAllChecks((prev) => !prev)}
            >
              {showAllChecks ? "Show latest 25" : `Show all (${checks.length})`}
            </Button>
          )}
        </div>
        {checks.length === 0 ? (
          <EmptyState title="No recent checks" />
        ) : (
          <Table
            columns={[
              {
                key: "checkedAt",
                label: "Time",
                render: (row) => (
                  <span className="tabular">{new Date(row.checkedAt).toLocaleString()}</span>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (row) => (
                  <Badge tone={row.status === "up" ? "success" : "danger"} dot>
                    {row.status}
                  </Badge>
                ),
              },
              {
                key: "statusCode",
                label: "HTTP Code",
                render: (row) => <span className="mono">{row.statusCode ?? "-"}</span>,
              },
              {
                key: "responseTimeMs",
                label: "Latency",
                render: (row) => (
                  <span className="mono">
                    {row.responseTimeMs == null ? "-" : `${row.responseTimeMs} ms`}
                  </span>
                ),
              },
              {
                key: "error",
                label: "Error",
                render: (row) => (
                  <span style={{ color: row.error ? "var(--danger)" : "var(--muted)" }}>
                    {row.error || "-"}
                  </span>
                ),
              },
            ]}
            rows={recentRows}
          />
        )}
      </Card>

      <Card className="detail-section">
        <div className="detail-section-header">
          <h2>Related incidents</h2>
        </div>
        {incidents.length === 0 ? (
          <EmptyState title="No incidents recorded" description="This service has no incidents." />
        ) : (
          <div className="incident-list">
            {incidents.map((incident) => (
              <button
                key={incident.id}
                type="button"
                className="incident-row"
                onClick={() => navigate(`/incidents/${incident.id}`)}
              >
                <span className="incident-row-main">
                  <strong>{incident.title}</strong>
                  <small>Started {new Date(incident.startedAt).toLocaleString()}</small>
                </span>
                <Badge tone={incidentStatusTone(incident.status)} dot>
                  {incident.status}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </Card>

      <ServiceForm
        open={editOpen}
        service={service}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setService(updated);
          setToast({ message: "Service settings updated", tone: "success" });
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="Delete service"
        message={`Delete ${service.name}? This permanently removes its check history and related incidents.`}
        onConfirm={removeService}
        onClose={() => setDeleteOpen(false)}
        loading={submitting}
      />
      <Toast message={toast.message} tone={toast.tone} />
    </div>
  );
}
