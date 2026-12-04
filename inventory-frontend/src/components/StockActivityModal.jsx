import { useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, X } from 'lucide-react'

export default function StockActivityModal({
  movements = [],
  loading,
  error,
  onClose,
}) {
  const [filter, setFilter] = useState('ALL')
  const visibleMovements = useMemo(
    () => filter === 'ALL'
      ? movements
      : movements.filter((movement) => movement.movement_type === filter),
    [filter, movements],
  )

  return (
    <div
      className="activity-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="activity-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-activity-title"
      >
        <div className="activity-modal-heading">
          <div>
            <p className="order-eyebrow">INVENTORY LEDGER</p>
            <h2 id="stock-activity-title">Stock activity</h2>
            <p>All recorded stock received and issued.</p>
          </div>
          <button type="button" className="order-close" onClick={onClose} aria-label="Close stock activity">
            <X size={20} />
          </button>
        </div>

        <div className="activity-filters" aria-label="Filter stock activity">
          {[
            ['ALL', 'All activity'],
            ['IN', 'Stock in'],
            ['OUT', 'Stock out'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={filter === value ? 'is-selected' : ''}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <p className="activity-modal-error" role="alert">{error}</p>}
        {loading ? (
          <p className="activity-modal-state" role="status">Loading stock activity…</p>
        ) : !error ? (
          <div className="activity-table-wrap">
            <table className="activity-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Supplier / Department</th>
                  <th>Issued to</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {visibleMovements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{movement.date}</td>
                    <td>
                      <span className={`activity-type ${movement.movement_type === 'IN' ? 'activity-type-in' : 'activity-type-out'}`}>
                        {movement.movement_type === 'IN'
                          ? <ArrowDownToLine size={14} />
                          : <ArrowUpFromLine size={14} />}
                        {movement.movement_label}
                      </span>
                    </td>
                    <td>{movement.item_name}</td>
                    <td className="activity-quantity">{movement.quantity}</td>
                    <td>{movement.movement_type === 'IN'
                      ? movement.supplier_name || '—'
                      : movement.department_name || '—'}</td>
                    <td>{movement.recipient || '—'}</td>
                    <td>{movement.reference || '—'}</td>
                  </tr>
                ))}
                {visibleMovements.length === 0 && (
                  <tr><td colSpan="7" className="activity-modal-state">No matching stock activity.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  )
}
