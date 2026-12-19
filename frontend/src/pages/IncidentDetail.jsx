import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Copy, ExternalLink, UserCheck, UserMinus } from "lucide-react";
import { incidentsApi } from "../api/incidents";
import { useAuth } from "../context/AuthContext";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import ErrorState from "../components/ErrorState";
import Skeleton from "../components/Skeleton";
import Toast from "../components/Toast";
import { formatDuration, incidentSeverityTone, incidentStatusTone } from "../utils/format";

export default function IncidentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [incident, setIncident] = useState(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ message: "", tone: "success" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setIncident(await incidentsApi.get(id));
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast.message) return undefined;
    const timeout = window.setTimeout(() => setToast({ message: "", tone: "success" }), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const updateStatus = async (status) => {
    setSubmitting(true);
    setError("");
    try {
      setIncident(await incidentsApi.updateStatus(id, { status }));
      setToast({ message: `Status updated to ${status}`, tone: "success" });
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAssignment = async () => {
    const isAssignedToMe = incident.assignee?.id === user?.id;

    const copyPostmortem = async () => {
      const lines = [
        `# Incident Postmortem: ${incident.title}`,
        "",
        `- **Service:** ${incident.service?.name || "Unknown"} (${incident.service?.url || "-"})`,
        `- **Severity:** ${incident.severity}`,
        `- **Status:** ${incident.status}`,
        `- **Started At:** ${new Date(incident.startedAt).toISOString()}`,
        `- **Resolved At:** ${incident.resolvedAt ? new Date(incident.resolvedAt).toISOString() : "Ongoing"}`,
        `- **Duration:** ${formatDuration(incident.startedAt, incident.resolvedAt)}`,
        `- **Assignee:** ${incident.assignee?.name || "Unassigned"}`,
        "",
        "## Timeline",
        ...incident.timeline.map(
          (entry) =>
            `- **${new Date(entry.createdAt).toISOString()}** [${entry.type}] ${entry.message}${
              entry.author?.name ? ` (${entry.author.name})` : ""
            }`,
        ),
      ];
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        setToast({ message: "Postmortem Markdown copied", tone: "success" });
      } catch {
        setToast({ message: "Clipboard copy unavailable", tone: "danger" });
      }
    };
    setSubmitting(true);
    setError("");
    try {
      setIncident(await incidentsApi.assign(id, { assigneeId: isAssignedToMe ? null : user.id }));
      setToast({
        message: isAssignedToMe ? "Incident unassigned" : "Incident assigned to you",
        tone: "success",
      });
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const submitNote = async () => {
    if (!note.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      setIncident(await incidentsApi.addNote(id, { message: note.trim() }));
      setNote("");
      setToast({ message: "Note added to timeline", tone: "success" });
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const addNote = (event) => {
    event.preventDefault();
    submitNote();
  };

  if (loading) {
    return (
      <div className="page">
        <Skeleton height={44} width={280} />
        <div style={{ marginTop: 18 }}>
          <Card>
            <Skeleton height={260} />
          </Card>
        </div>
      </div>
    );
  }
  if (error && !incident) {
    return (
      <div className="page">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const nextStatuses =
    incident.status === "open"
      ? ["investigating", "resolved"]
      : incident.status === "investigating"
        ? ["resolved"]
        : [];
  const isAssignedToMe = incident.assignee?.id === user?.id;

  const copyPostmortem = async () => {
    const lines = [
      `# Incident Postmortem: ${incident.title}`,
      "",
      `- **Service:** ${incident.service?.name || "Unknown"} (${incident.service?.url || "-"})`,
      `- **Severity:** ${incident.severity}`,
      `- **Status:** ${incident.status}`,
      `- **Started At:** ${new Date(incident.startedAt).toISOString()}`,
      `- **Resolved At:** ${incident.resolvedAt ? new Date(incident.resolvedAt).toISOString() : "Ongoing"}`,
      `- **Duration:** ${formatDuration(incident.startedAt, incident.resolvedAt)}`,
      `- **Assignee:** ${incident.assignee?.name || "Unassigned"}`,
      "",
      "## Timeline",
      ...incident.timeline.map(
        (entry) =>
          `- **${new Date(entry.createdAt).toISOString()}** [${entry.type}] ${entry.message}${
            entry.author?.name ? ` (${entry.author.name})` : ""
          }`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setToast({ message: "Postmortem Markdown copied", tone: "success" });
    } catch {
      setToast({ message: "Clipboard copy unavailable", tone: "danger" });
    }
  };

  return (
    <div className="page">
      <Link className="back-link" to="/incidents">
        <ArrowLeft size={15} /> Back to Incidents
      </Link>

      <header className="page-header incident-header">
        <div>
          <h1>{incident.title}</h1>
          <div className="service-meta">
            <Badge
              tone={incidentStatusTone(incident.status)}
              dot
              pulse={incident.status !== "resolved"}
            >
              {incident.status}
            </Badge>
            <Badge tone={incidentSeverityTone(incident.severity)}>{incident.severity}</Badge>
            {incident.autoResolved && <Badge tone="primary">Auto-resolved</Badge>}
            {incident.service?.id && (
              <Link className="service-meta-link" to={`/services/${incident.service.id}`}>
                {incident.service.name} <ExternalLink size={12} />
              </Link>
            )}
          </div>
        </div>
        <div className="header-actions">
          <Button variant="secondary" type="button" onClick={copyPostmortem}>
            <Copy size={15} /> Copy Postmortem
          </Button>
          <Button variant="secondary" type="button" loading={submitting} onClick={toggleAssignment}>
            {isAssignedToMe ? <UserMinus size={15} /> : <UserCheck size={15} />}
            {isAssignedToMe ? "Unassign me" : "Assign to me"}
          </Button>
          {nextStatuses.map((status) => (
            <Button
              key={status}
              type="button"
              loading={submitting}
              onClick={() => updateStatus(status)}
            >
              {status === "investigating" ? "Start investigating" : "Mark resolved"}
            </Button>
          ))}
        </div>
      </header>

      {error && <div className="alert-error">{error}</div>}

      <div className="incident-summary-grid">
        <Card className="incident-summary-item">
          <span>Started at</span>
          <strong className="tabular">{new Date(incident.startedAt).toLocaleString()}</strong>
        </Card>
        <Card className="incident-summary-item">
          <span>Duration</span>
          <strong className="tabular">
            {formatDuration(incident.startedAt, incident.resolvedAt)}
          </strong>
        </Card>
        <Card className="incident-summary-item">
          <span>Resolved at</span>
          <strong className="tabular">
            {incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : "Ongoing"}
          </strong>
        </Card>
        <Card className="incident-summary-item">
          <span>Assignee</span>
          <strong>{incident.assignee ? incident.assignee.name : "Unassigned"}</strong>
        </Card>
      </div>

      <Card className="timeline-card">
        <h2>Activity timeline</h2>
        <div className="timeline">
          {[...incident.timeline].reverse().map((entry, index) => (
            <div className="timeline-entry" key={`${entry.createdAt}-${index}`}>
              <span className={`timeline-dot timeline-${entry.type}`} />
              <div>
                <p>{entry.message}</p>
                <small>
                  {entry.type.replace("_", " ")}
                  {entry.author?.name ? ` · ${entry.author.name}` : ""} ·{" "}
                  {new Date(entry.createdAt).toLocaleString()}
                </small>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="note-card">
        <h2>Add incident note</h2>
        <form onSubmit={addNote}>
          <textarea
            aria-label="Incident note"
            value={note}
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                submitNote();
              }
            }}
            placeholder="Share investigation findings, root cause, or mitigation steps... (Ctrl+Enter to submit)"
          />
          <div className="note-actions">
            <span>{note.length}/500</span>
            <Button type="submit" loading={submitting} disabled={!note.trim()}>
              Add note
            </Button>
          </div>
        </form>
      </Card>
      <Toast message={toast.message} tone={toast.tone} />
    </div>
  );
}
