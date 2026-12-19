import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Gauge,
  Globe,
  Lock,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { dashboardApi } from "../api/dashboard";
import { servicesApi } from "../api/services";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import ServiceForm from "../components/ServiceForm";
import Skeleton from "../components/Skeleton";
import StatCard from "../components/StatCard";
import Tabs from "../components/Tabs";
import Toast from "../components/Toast";
import UptimeBars from "../components/UptimeBars";
import { useLiveEvents } from "../hooks/useLiveEvents";
import { formatRelativeTime, serviceStatusTone } from "../utils/format";

export default function Dashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingId, setCheckingId] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [toast, setToast] = useState({ message: "", tone: "success" });

  const showToast = (message, tone = "success") => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast.message) return undefined;
    const timeout = window.setTimeout(() => setToast({ message: "", tone: "success" }), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const load = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");
    try {
      const [summaryData, serviceData] = await Promise.all([
        dashboardApi.summary(),
        servicesApi.list(),
      ]);
      setSummary(summaryData);
      setServices(serviceData);
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(() => load(true), 30000);
    return () => window.clearInterval(interval);
  }, [load]);

  const { connected: liveConnected } = useLiveEvents({
    onEvent: (eventType, payload) => {
      if (eventType === "check.completed" && payload?.data) {
        const d = payload.data;
        setServices((current) =>
          current.map((svc) =>
            svc.id === d.serviceId
              ? {
                  ...svc,
                  currentStatus: d.status,
                  lastCheckedAt: d.checkedAt,
                  sslDaysRemaining: d.sslDaysRemaining ?? svc.sslDaysRemaining,
                  recentChecks: [
                    ...(svc.recentChecks || []).slice(-23),
                    {
                      status: d.status,
                      responseTimeMs: d.responseTimeMs,
                      checkedAt: d.checkedAt,
                    },
                  ],
                }
              : svc,
          ),
        );
        dashboardApi
          .summary()
          .then(setSummary)
          .catch(() => {});
      } else if (eventType === "incident.updated") {
        load(true);
      }
    },
  });

  const onSaved = (saved) => {
    setServices((current) => {
      const exists = current.some((service) => service.id === saved.id);
      return exists
        ? current.map((service) => (service.id === saved.id ? saved : service))
        : [saved, ...current];
    });
    showToast(`${saved.name} added and checked`);
    load(true);
  };

  const handleQuickCheck = async (event, service) => {
    event.stopPropagation();
    setCheckingId(service.id);
    try {
      const updated = await servicesApi.checkNow(service.id);
      setServices((current) =>
        current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      showToast(
        `${updated.name} is ${updated.currentStatus}`,
        updated.currentStatus === "down" ? "danger" : "success",
      );
      load(true);
    } catch (apiError) {
      showToast(apiError.message, "danger");
    } finally {
      setCheckingId("");
    }
  };

  const filteredServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return services.filter((service) => {
      const matchesQuery =
        !query ||
        service.name.toLowerCase().includes(query) ||
        service.url.toLowerCase().includes(query);
      if (!matchesQuery) return false;
      if (statusFilter === "up") return service.isActive && service.currentStatus === "up";
      if (statusFilter === "down") return service.isActive && service.currentStatus === "down";
      if (statusFilter === "paused") return !service.isActive;
      return true;
    });
  }, [services, search, statusFilter]);

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-group">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1>Dashboard</h1>
            <span className={`live-pill ${liveConnected ? "is-live" : ""}`}>
              <span className="live-pill-dot" aria-hidden="true" />
              {liveConnected ? "Live SSE" : "Polling"}
            </span>
          </div>
          <p className="page-subtitle">
            Real-time endpoint availability, response latency, and active incident health.
          </p>
        </div>
        <div className="header-actions">
          <Button variant="secondary" type="button" loading={refreshing} onClick={() => load(true)}>
            {!refreshing && <RefreshCw size={15} />} Refresh
          </Button>
          <Button type="button" onClick={() => setFormOpen(true)}>
            <Plus size={16} /> Add service
          </Button>
        </div>
      </header>

      {loading && !summary ? (
        <div className="dashboard-grid">
          {[1, 2, 3, 4, 5].map((item) => (
            <Card key={item} className="stat-card">
              <Skeleton height={68} />
            </Card>
          ))}
        </div>
      ) : error && !summary ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <div className="dashboard-grid">
            <StatCard
              label="Total services"
              value={summary.totalServices}
              icon={Server}
              hint={summary.paused ? `${summary.paused} paused` : "All active"}
            />
            <StatCard label="Operational" value={summary.up} tone="success" icon={CheckCircle2} />
            <StatCard label="Down" value={summary.down} tone="danger" icon={XCircle} />
            <StatCard
              label="Open incidents"
              value={summary.openIncidents}
              tone="warning"
              icon={AlertTriangle}
            />
            <StatCard
              label="Avg uptime (24h)"
              value={summary.avgUptime24h == null ? "No data" : `${summary.avgUptime24h}%`}
              tone="primary"
              icon={Gauge}
              hint={
                summary.avgResponseTime24h != null
                  ? `Avg latency ${summary.avgResponseTime24h} ms`
                  : undefined
              }
            />
          </div>

          {services.length > 0 && (
            <div className="toolbar-row">
              <div className="search-box">
                <Search size={15} />
                <input
                  type="search"
                  aria-label="Filter services"
                  placeholder="Search by service name or URL..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <Tabs
                items={[
                  { label: "All", value: "all" },
                  { label: "Up", value: "up" },
                  { label: "Down", value: "down" },
                  { label: "Paused", value: "paused" },
                ]}
                value={statusFilter}
                onChange={setStatusFilter}
              />
            </div>
          )}

          {services.length === 0 ? (
            <Card>
              <EmptyState
                icon={Server}
                title="No monitored services yet"
                description="Add your first website or API endpoint to start tracking uptime and latency."
                action={
                  <Button type="button" onClick={() => setFormOpen(true)}>
                    <Plus size={16} /> Add service
                  </Button>
                }
              />
            </Card>
          ) : filteredServices.length === 0 ? (
            <Card>
              <EmptyState
                icon={Search}
                title="No matching services"
                description="Try clearing your search query or switching status filter."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Reset filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="services-grid">
              {filteredServices.map((service) => {
                const inMaintenance =
                  service.maintenanceUntil &&
                  new Date(service.maintenanceUntil).getTime() > Date.now();
                return (
                  <Card
                    key={service.id}
                    className={`service-card ${!service.isActive ? "is-paused" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/services/${service.id}`)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        navigate(`/services/${service.id}`);
                      }
                    }}
                  >
                    <div className="service-card-head">
                      <div className="service-card-title">
                        <strong>{service.name}</strong>
                        <a
                          className="service-card-url"
                          href={service.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          title={service.url}
                        >
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                            {service.url}
                          </span>
                          <ExternalLink size={11} style={{ flexShrink: 0 }} />
                        </a>
                      </div>
                      <Badge
                        tone={
                          inMaintenance
                            ? "warning"
                            : service.isActive
                              ? serviceStatusTone(service.currentStatus)
                              : "neutral"
                        }
                        dot
                        pulse={!inMaintenance && service.isActive && service.currentStatus === "up"}
                      >
                        {inMaintenance
                          ? "maintenance"
                          : service.isActive
                            ? service.currentStatus
                            : "paused"}
                      </Badge>
                    </div>

                    <div className="service-card-pills">
                      <span className="meta-pill mono">{service.method}</span>
                      <span className="meta-pill mono">{service.intervalMinutes}m</span>
                      <span className="meta-pill mono">HTTP {service.expectedStatus}</span>
                      <span className="meta-pill">
                        {service.isPublic ? <Globe size={11} /> : <Lock size={11} />}
                        {service.isPublic ? "Public" : "Private"}
                      </span>
                      {service.sslDaysRemaining != null && service.sslDaysRemaining <= 14 && (
                        <span className="meta-pill" style={{ color: "var(--warning)" }}>
                          <ShieldAlert size={11} /> SSL {service.sslDaysRemaining}d
                        </span>
                      )}
                      {inMaintenance && (
                        <span className="meta-pill" style={{ color: "var(--warning)" }}>
                          <Wrench size={11} /> Maintenance
                        </span>
                      )}
                      {!service.isActive && (
                        <span className="meta-pill">
                          <PauseCircle size={11} /> Paused
                        </span>
                      )}
                    </div>

                    <UptimeBars checks={service.recentChecks || []} slots={24} />

                    <div className="service-card-foot">
                      <span
                        title={
                          service.lastCheckedAt
                            ? new Date(service.lastCheckedAt).toLocaleString()
                            : undefined
                        }
                      >
                        Checked {formatRelativeTime(service.lastCheckedAt)}
                      </span>
                      <div className="service-card-actions">
                        <button
                          type="button"
                          className="icon-button"
                          style={{ width: 28, height: 28, borderRadius: 7 }}
                          title="Run check now"
                          aria-label={`Run check for ${service.name}`}
                          disabled={checkingId === service.id}
                          onClick={(event) => handleQuickCheck(event, service)}
                        >
                          <RefreshCw
                            size={13}
                            className={checkingId === service.id ? "btn-spin" : ""}
                          />
                        </button>
                        <ChevronRight size={15} />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <ServiceForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={onSaved} />
      <Toast message={toast.message} tone={toast.tone} />
    </div>
  );
}
