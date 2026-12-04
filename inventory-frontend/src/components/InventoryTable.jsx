export default function InventoryTable({
  items = [],
  emptyMessage = 'No inventory items to display.',
  onView,
  onDelete,
}) {
  return (
    <div className="inventory-table-wrap">
      <table className="inventory-table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Code</th>
            <th scope="col">Category</th>
            <th scope="col">Quantity</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.length > 0 ? items.map((item) => {
            const isLow = item.is_low_stock
              ?? Number(item.quantity ?? 0) <= Number(item.reorder_level ?? 0)

            return (
              <tr key={item.id ?? item.code ?? item.name}>
                <td>{item.name}</td>
                <td>{item.code || '—'}</td>
                <td>{item.category_name ?? item.category ?? '—'}</td>
                <td>{item.quantity ?? 0}</td>
                <td>
                  <span className={`inventory-status${isLow ? ' is-low' : ''}`}>
                    {isLow ? 'Low stock' : 'In stock'}
                  </span>
                </td>
                <td>
                  <div className="inventory-actions">
                    <button type="button" className="inventory-view-button" onClick={() => onView?.(item)}>View</button>
                    <button type="button" className="inventory-delete-button" onClick={() => onDelete?.(item)}>Delete</button>
                  </div>
                </td>
              </tr>
            )
          }) : (
            <tr>
              <td className="inventory-table-empty" colSpan="6">{emptyMessage}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
