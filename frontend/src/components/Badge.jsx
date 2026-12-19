export default function Badge({ children, tone = "neutral", dot = false, pulse = false }) {
  return (
    <span className={`badge badge-${tone}`}>
      {dot && <span className={`badge-dot ${pulse ? "badge-pulse" : ""}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
