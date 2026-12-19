export default function UptimeBars({ checks = [], slots = 24 }) {
  const padded = Array.from({ length: slots }, (_, idx) => {
    const offset = checks.length - slots + idx;
    return offset >= 0 ? checks[offset] : null;
  });

  return (
    <div className="uptime-bars" aria-label="Recent check history">
      {padded.map((check, index) => {
        if (!check) {
          return <span key={`empty-${index}`} className="uptime-bar is-empty" title="No check" />;
        }
        const label = `${new Date(check.checkedAt).toLocaleString()} · ${check.status}${
          check.responseTimeMs != null ? ` (${check.responseTimeMs} ms)` : ""
        }`;
        return (
          <span
            key={`${check.checkedAt}-${index}`}
            className={`uptime-bar is-${check.status}`}
            title={label}
          />
        );
      })}
    </div>
  );
}
