import { AlertCircle, CheckCircle2 } from "lucide-react";

export default function Toast({ message, tone = "success" }) {
  if (!message) return null;
  const Icon = tone === "danger" ? AlertCircle : CheckCircle2;
  return (
    <div className={`toast toast-${tone}`} role="status">
      <Icon size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
