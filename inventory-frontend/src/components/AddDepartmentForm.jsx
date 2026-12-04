import { useState } from 'react'
import { X } from 'lucide-react'

const initialValues = {
  name: '',
  contact_person: '',
  phone: '',
}

export default function AddDepartmentForm({ onClose, onSave }) {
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
      await onSave(values)
    } catch (saveError) {
      setError(saveError.message || 'The department could not be saved.')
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
        aria-labelledby="add-department-title"
      >
        <div className="item-modal-heading">
          <div>
            <h2 id="add-department-title">Add department</h2>
            <p>Create a department for inventory issues and records.</p>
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
            <label className="item-form-field item-form-full">
              <span>Department name <b>*</b></span>
              <input name="name" value={values.name} onChange={updateField} required maxLength={120} autoFocus />
            </label>
            <label className="item-form-field">
              <span>Contact person</span>
              <input name="contact_person" value={values.contact_person} onChange={updateField} maxLength={120} />
            </label>
            <label className="item-form-field">
              <span>Phone</span>
              <input name="phone" type="tel" value={values.phone} onChange={updateField} maxLength={30} />
            </label>
          </div>

          {error && <p className="item-form-error" role="alert">{error}</p>}

          <div className="item-form-actions">
            <button className="item-cancel-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-action" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save department'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
