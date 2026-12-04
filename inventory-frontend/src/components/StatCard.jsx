export default function StatCard({
  label,
  value,
  icon: Icon,
  detail,
  tone = 'blue',
}) {
  return (
    <article className={`inventory-stat-card tone-${tone}`}>
      {Icon && (
        <span className="inventory-stat-icon" aria-hidden="true">
          <Icon size={20} />
        </span>
      )}
      <p className="inventory-stat-label">{label}</p>
      <strong className="inventory-stat-value">{value ?? 0}</strong>
      {detail && <p className="inventory-stat-detail">{detail}</p>}
    </article>
  )
}
