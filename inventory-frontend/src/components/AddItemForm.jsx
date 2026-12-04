import { useState } from 'react'
import { X } from 'lucide-react'

const initialValues = {
  name: '',
  code: '',
  category: '',
  supplier: '',
  quantity: '0',
  reorder_level: '0',
  description: '',
}

export default function AddItemForm({ categories = [], suppliers = [], onClose, onSave }) {
  const [values, setValues] = useState(initialValues)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      await onSave({
        ...values,
        category: values.category || null,
        supplier: values.supplier || null,
        quantity: Number(values.quantity),
        reorder_level: Number(values.reorder_level),
      })
    } catch (saveError) {
      setError(saveError.message || 'The item could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="item-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose()
    }}>
      <section
        className="item-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-item-title"
      >
        <div className="item-modal-heading">
          <div>
            <h2 id="add-item-title">Add inventory item</h2>
            <p>Enter the item details and opening stock level.</p>
          </div>
          <button
            className="item-modal-close"
            type="button"
            aria-label="Close form"
            onClick={onClose}
            disabled={saving}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="item-form-grid">
            <label className="item-form-field">
              <span>Item name <b>*</b></span>
              <input name="name" value={values.name} onChange={updateField} required maxLength={150} autoFocus />
            </label>
            <label className="item-form-field">
              <span>Item code</span>
              <input name="code" value={values.code} onChange={updateField} maxLength={50} />
            </label>
            <label className="item-form-field">
              <span>Category</span>
              <select name="category" value={values.category} onChange={updateField}>
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option value={category.id} key={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="item-form-field">
              <span>Supplier</span>
              <select name="supplier" value={values.supplier} onChange={updateField}>
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option value={supplier.id} key={supplier.id}>{supplier.name}</option>
                ))}
              </select>
            </label>
            <label className="item-form-field">
              <span>Opening quantity</span>
              <input name="quantity" type="number" min="0" value={values.quantity} onChange={updateField} required />
            </label>
            <label className="item-form-field">
              <span>Reorder level</span>
              <input name="reorder_level" type="number" min="0" value={values.reorder_level} onChange={updateField} required />
            </label>
            <label className="item-form-field item-form-full">
              <span>Description</span>
              <textarea name="description" rows="3" value={values.description} onChange={updateField} />
            </label>
          </div>

          {error && <p className="item-form-error" role="alert">{error}</p>}

          <div className="item-form-actions">
            <button className="item-cancel-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save item'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
