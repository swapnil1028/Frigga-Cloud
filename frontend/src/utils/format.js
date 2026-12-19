export function formatRelativeTime(value) {
  if (!value) return "Never";
  const diffMs = Date.now() - new Date(value).getTime();
  if (diffMs < 0) return "Just now";
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatDuration(start, end) {
  if (!start) return "-";
  const endMs = end ? new Date(end).getTime() : Date.now();
  const totalSeconds = Math.max(0, Math.floor((endMs - new Date(start).getTime()) / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return `${minutes}m ${totalSeconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export function serviceStatusTone(status) {
  if (status === "up") return "success";
  if (status === "down") return "danger";
  return "neutral";
}

export function incidentStatusTone(status) {
  if (status === "resolved") return "neutral";
  if (status === "investigating") return "warning";
  return "danger";
}

export function incidentSeverityTone(severity) {
  if (severity === "critical") return "danger";
  if (severity === "minor") return "neutral";
  return "warning";
}
