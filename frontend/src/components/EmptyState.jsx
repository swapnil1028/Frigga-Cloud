export default function EmptyState({ title, description, icon: Icon, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={24} aria-hidden="true" />}
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
