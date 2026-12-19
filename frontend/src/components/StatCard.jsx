import Card from "./Card";

export default function StatCard({ label, value, tone, icon: Icon, hint }) {
  return (
    <Card className="stat-card">
      <div className="stat-card-top">
        <span className="stat-card-label">{label}</span>
        {Icon && (
          <span className={`stat-icon ${tone ? `stat-icon-${tone}` : ""}`} aria-hidden="true">
            <Icon size={16} />
          </span>
        )}
      </div>
      <strong className={tone ? `stat-${tone}` : ""}>{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </Card>
  );
}
