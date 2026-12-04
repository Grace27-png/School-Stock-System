import { useState } from 'react'
import { X } from 'lucide-react'
import './StockMovementForm.css'

function getToday() {
  const today = new Date()
  const offset = today.getTimezoneOffset() * 60000
  return new Date(today.getTime() - offset).toISOString().slice(0, 10)
}

export default function StockMovementForm({
  movementType,
  items = [],
  suppliers = [],
  departments = [],
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState({
    item: '',
    new_item_name: '',
    quantity: '1',
    date: getToday(),
    supplier: '',
    department: '',
    recipient: '',
    reference: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isStockIn = movementType === 'IN'
  const availableItems = items.filter((item) => Number(item.quantity) > 0)

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function submitMovement(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      await onSubmit({
        item: isStockIn ? null : Number(values.item),
        quantity: Number(values.quantity),
        date: values.date,
        supplier: values.supplier ? Number(values.supplier) : null,
        department: values.department ? Number(values.department) : null,
        recipient: values.recipient,
        notes: values.notes,
        movement_type: movementType,
        ...(isStockIn ? { reference: values.reference } : {}),
        ...(isStockIn ? {
          new_item: {
            name: values.new_item_name,
          },
        } : {}),
      })
    } catch (submitError) {
      setError(submitError.message || 'The stock movement could not be recorded.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="stock-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <section
        className="stock-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-form-title"
      >
        <div className="stock-modal-heading">
          <div>
            <p className="order-eyebrow">{isStockIn ? 'RECEIVE INVENTORY' : 'ISSUE INVENTORY'}</p>
            <h2 id="stock-form-title">{isStockIn ? 'Record stock in' : 'Record stock out'}</h2>
            <p>{isStockIn ? 'Record a new inventory item and the quantity received.' : 'Issue available stock to a department or recipient.'}</p>
          </div>
          <button type="button" className="order-close" onClick={onClose} disabled={saving} aria-label="Close stock form">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submitMovement}>
          <div className="stock-form-grid">
            {isStockIn ? (
              <label className="stock-form-full">
                <span>Item name <b>*</b></span>
                <input name="new_item_name" value={values.new_item_name} onChange={updateField} maxLength="150" placeholder="Enter the new item name" required />
              </label>
            ) : (
              <label className="stock-form-full">
                <span>Item <b>*</b></span>
                <select name="item" value={values.item} onChange={updateField} required>
                  <option value="">Select an item</option>
                  {availableItems.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name} — {item.quantity} available
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span>{isStockIn ? 'Quantity received' : 'Quantity issued'} <b>*</b></span>
              <input name="quantity" type="number" min="1" step="1" value={values.quantity} onChange={updateField} required />
            </label>
            <label>
              <span>{isStockIn ? 'Date received' : 'Date issued'} <b>*</b></span>
              <input name="date" type="date" value={values.date} onChange={updateField} required />
            </label>
            {isStockIn ? (
              <label>
                <span>Supplier</span>
                <select name="supplier" value={values.supplier} onChange={updateField}>
                  <option value="">Select a supplier</option>
                  {suppliers.map((supplier) => (
                    <option value={supplier.id} key={supplier.id}>{supplier.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label>
                  <span>Department</span>
                  <select name="department" value={values.department} onChange={updateField}>
                    <option value="">Select a department</option>
                    {departments.map((department) => (
                      <option value={department.id} key={department.id}>{department.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Issued to</span>
                  <input name="recipient" value={values.recipient} onChange={updateField} maxLength="120" />
                </label>
              </>
            )}
            {isStockIn && (
              <label>
                <span>Reference number / invoice</span>
                <input name="reference" value={values.reference} onChange={updateField} maxLength="100" />
              </label>
            )}
            <label className="stock-form-full">
              <span>Notes</span>
              <textarea name="notes" rows="3" value={values.notes} onChange={updateField} />
            </label>
          </div>

          {error && <p className="order-error" role="alert">{error}</p>}
          {!isStockIn && availableItems.length === 0 && (
            <p className="order-help">
              There are no items with stock available to issue.
            </p>
          )}
          <div className="order-form-actions">
            <button className="order-cancel" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving || (!isStockIn && availableItems.length === 0)}>
              {saving ? 'Recording…' : isStockIn ? 'Record stock in' : 'Record stock out'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
