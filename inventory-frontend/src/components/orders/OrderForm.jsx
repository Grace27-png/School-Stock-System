import { useState } from 'react'
import { X } from 'lucide-react'
import './OrderForm.css'

export default function OrderForm({ suppliers = [], onClose, onSubmit }) {
  const [values, setValues] = useState({
    item_name: '',
    supplier: '',
    quantity: '1',
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function submitOrder(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      await onSubmit({
        ...values,
        supplier: Number(values.supplier),
        quantity: Number(values.quantity),
      })
    } catch (submitError) {
      setError(submitError.message || 'The purchase request could not be submitted.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="order-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <section
        className="order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-form-title"
      >
        <div className="order-modal-heading">
          <div>
            <p className="order-eyebrow">PURCHASE REQUEST</p>
            <h2 id="order-form-title">Order supplies</h2>
            <p>Submit a request for an administrator to review.</p>
          </div>
          <button type="button" className="order-close" onClick={onClose} disabled={saving} aria-label="Close order form">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submitOrder}>
          <div className="order-form-fields">
            <label>
              <span>Item to order <b>*</b></span>
              <input name="item_name" type="text" maxLength="150" value={values.item_name} onChange={updateField} placeholder="Enter the item you need" required />
            </label>
            <label>
              <span>Supplier <b>*</b></span>
              <select name="supplier" value={values.supplier} onChange={updateField} required>
                <option value="">Select a supplier</option>
                {suppliers.map((supplier) => (
                  <option value={supplier.id} key={supplier.id}>{supplier.name}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Quantity to order <b>*</b></span>
              <input name="quantity" type="number" min="1" step="1" value={values.quantity} onChange={updateField} required />
            </label>
            <label className="order-notes-field">
              <span>Reason / notes</span>
              <textarea name="notes" rows="3" maxLength="1000" value={values.notes} onChange={updateField} placeholder="Add any useful details for the reviewer" />
            </label>
          </div>
          {error && <p className="order-error" role="alert">{error}</p>}
          {suppliers.length === 0 && <p className="order-help">Add a supplier before placing an order.</p>}
          <div className="order-form-actions">
            <button className="order-cancel" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving || suppliers.length === 0}>
              {saving ? 'Submitting…' : 'Submit for review'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
