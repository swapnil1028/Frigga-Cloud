import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CheckCircle2, Moon, RefreshCw, Sun } from "lucide-react";
import { statusApi } from "../api/status";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import UptimeBars from "../components/UptimeBars";
import { useLiveEvents } from "../hooks/useLiveEvents";
import { formatRelativeTime, incidentSeverityTone, serviceStatusTone } from "../utils/format";

export default function StatusPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");
    try {
      setStatus(await statusApi.get());
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(() => load(true), 60000);
    return () => window.clearInterval(interval);
  }, [load]);

  useLiveEvents({
    isPublic: true,
    onEvent: () => {
      load(true);
    },
  });

  const banner = status?.overallStatus || "operational";

  return (
    <main className="status-page">
      <div className="status-topbar">
        <Link className="public-brand" to="/status">
          <span className="brand-mark">
            <Activity size={18} />
          </span>
          <span>PulseWatch Status</span>
        </Link>
        <div className="header-actions">
          <button
            className="icon-button"
            type="button"
            aria-label="Toggle theme"
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            loading={refreshing}
            onClick={() => load(true)}
          >
            {!refreshing && <RefreshCw size={14} />} Refresh
          </Button>
          <Link
            to={user ? "/dashboard" : "/login"}
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: "none" }}
          >
            {user ? "Dashboard" : "Sign in"}
          </Link>
        </div>
      </div>

      {loading && !status ? (
        <div style={{ display: "grid", gap: 16 }}>
          <Skeleton height={116} />
          <Skeleton height={240} />
        </div>
      ) : error && !status ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <Card className={`status-banner status-banner-${banner}`}>
            <div className="status-banner-main">
              <span className="status-beacon" aria-hidden="true" />
              <div>
                <strong>
                  {banner === "operational"
                    ? "All systems operational"
                    : banner === "degraded"
                      ? "Partial service degradation"
                      : "Major service outage"}
                </strong>
                <span>
                  Last updated {new Date(status.generatedAt).toLocaleString()} ·{" "}
                  {status.services.length} public{" "}
                  {status.services.length === 1 ? "service" : "services"}
                </span>
              </div>
            </div>
          </Card>

          <Card className="public-section">
            <div className="public-section-header">
              <h2>Monitored services</h2>
              <span style={{ color: "var(--muted)", fontSize: 12.5 }}>30-day uptime</span>
            </div>
            {status.services.length === 0 ? (
              <EmptyState
                title="No public services configured"
                description="Services marked as public will appear here."
              />
            ) : (
              status.services.map((service) => {
                const pct = service.uptime30d;
                const fillClass = pct == null ? "" : pct < 95 ? "crit" : pct < 99 ? "warn" : "";
                return (
                  <div className="public-service" key={service.id}>
                    <div className="public-service-info">
                      <strong>{service.name}</strong>
                      <small>
                        Last checked{" "}
                        {service.lastCheckedAt
                          ? `${formatRelativeTime(service.lastCheckedAt)} (${new Date(
                              service.lastCheckedAt,
                            ).toLocaleTimeString()})`
                          : "never"}
                      </small>
                      {service.recentChecks?.length > 0 && (
                        <div style={{ marginTop: 6, maxWidth: 260 }}>
                          <UptimeBars checks={service.recentChecks} slots={24} />
                        </div>
                      )}
                    </div>
                    <div className="public-service-values">
                      <div className="uptime-meter">
                        {pct != null && (
                          <div className="uptime-meter-track" aria-hidden="true">
                            <div
                              className={`uptime-meter-fill ${fillClass}`}
                              style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                            />
                          </div>
                        )}
                        <strong className="mono" style={{ fontSize: 13.5 }}>
                          {pct == null ? "No data" : `${pct}%`}
                        </strong>
                      </div>
                      <Badge
                        tone={service.inMaintenance ? "warning" : serviceStatusTone(service.status)}
                        dot
                        pulse={!service.inMaintenance && service.status === "up"}
                      >
                        {service.inMaintenance ? "maintenance" : service.status}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </Card>

          <Card className="public-section">
            <div className="public-section-header">
              <h2>Active incidents</h2>
            </div>
            {status.activeIncidents.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No active incidents"
                description="All public services are operating without open incidents."
              />
            ) : (
              status.activeIncidents.map((incident) => (
                <div className="public-service" key={incident.id}>
                  <div className="public-service-info">
                    <strong>{incident.title}</strong>
                    <small>
                      {incident.serviceName} · Started{" "}
                      {new Date(incident.startedAt).toLocaleString()}
                    </small>
                  </div>
                  <div className="incident-badges">
                    <Badge tone={incidentSeverityTone(incident.severity)}>
                      {incident.severity}
                    </Badge>
                    <Badge
                      tone={incident.status === "investigating" ? "warning" : "danger"}
                      dot
                      pulse
                    >
                      {incident.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </Card>
        </>
      )}
    </main>
  );
}
