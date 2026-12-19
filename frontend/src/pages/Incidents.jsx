import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ChevronRight, RefreshCw, Search } from "lucide-react";
import { incidentsApi } from "../api/incidents";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import Tabs from "../components/Tabs";
import { formatDuration, incidentSeverityTone, incidentStatusTone } from "../utils/format";

export default function Incidents() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");
      try {
        const status = filter === "All" ? undefined : filter.toLowerCase();
        setIncidents(await incidentsApi.list(status ? { status } : {}));
      } catch (apiError) {
        setError(apiError.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter],
  );

  useEffect(() => {
    load();
  }, [load]);

  const filteredIncidents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return incidents;
    return incidents.filter(
      (incident) =>
        incident.title.toLowerCase().includes(query) ||
        (incident.service?.name || "").toLowerCase().includes(query),
    );
  }, [incidents, search]);

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-group">
          <h1>Incidents</h1>
          <p className="page-subtitle">
            Track service outages, assign responders, and collaborate on resolution notes.
          </p>
        </div>
        <Button variant="secondary" type="button" loading={refreshing} onClick={() => load(true)}>
          {!refreshing && <RefreshCw size={15} />} Refresh
        </Button>
      </header>

      <div className="toolbar-row">
        <div className="search-box">
          <Search size={15} />
          <input
            type="search"
            aria-label="Filter incidents"
            placeholder="Search by title or service..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Tabs
          items={[
            { label: "All", value: "All" },
            { label: "Open", value: "Open" },
            { label: "Investigating", value: "Investigating" },
            { label: "Resolved", value: "Resolved" },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </div>

      <Card className="incidents-card">
        {loading ? (
          <div className="loading-list">
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : filteredIncidents.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No incidents found"
            description={
              search
                ? "No incidents match your current search."
                : "Everything looks calm for this status filter."
            }
          />
        ) : (
          <div className="incident-list">
            {filteredIncidents.map((incident) => (
              <button
                key={incident.id}
                type="button"
                className="incident-row"
                onClick={() => navigate(`/incidents/${incident.id}`)}
              >
                <span className="incident-row-main">
                  <strong>{incident.title}</strong>
                  <small>
                    {incident.service?.name || "Unknown service"} · Started{" "}
                    {new Date(incident.startedAt).toLocaleString()} ·{" "}
                    {incident.status === "resolved"
                      ? `Resolved in ${formatDuration(incident.startedAt, incident.resolvedAt)}`
                      : `Ongoing (${formatDuration(incident.startedAt)})`}
                    {incident.assignee ? ` · Assigned to ${incident.assignee.name}` : ""}
                  </small>
                </span>
                <span className="incident-badges">
                  <Badge tone={incidentSeverityTone(incident.severity)}>{incident.severity}</Badge>
                  <Badge
                    tone={incidentStatusTone(incident.status)}
                    dot
                    pulse={incident.status !== "resolved"}
                  >
                    {incident.status}
                  </Badge>
                  <ChevronRight size={15} color="var(--muted)" />
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
