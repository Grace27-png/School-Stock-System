import { useEffect, useState } from 'react'
import { createReport, fetchReports } from '../api.js'

const reportTypes = [
  { value: 'stock', label: 'Current stock' },
  { value: 'low-stock', label: 'Low stock' },
  { value: 'stock-movements', label: 'Stock movements' },
]

export default function ReportsPanel() {
  const [reports, setReports] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [reportType, setReportType] = useState('stock')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchReports()
      .then((savedReports) => {
        if (active) {
          setReports(savedReports)
          setSelectedReport(savedReports[0] ?? null)
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load saved reports.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [])

  async function handleGenerate(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const report = await createReport({
        report_type: reportType,
        start_date: startDate || null,
        end_date: endDate || null,
      })
      setReports((current) => [report, ...current])
      setSelectedReport(report)
    } catch (saveError) {
      setError(saveError.message || 'Could not generate report.')
    } finally {
      setSaving(false)
    }
  }

  const movementReport = selectedReport?.report_type === 'stock-movements'
  const printReport = () => window.print()

  return (
    <section className="panel reports-panel" id="reports">
      <div className="panel-heading">
        <div>
          <h3>Inventory reports</h3>
          <p>Generate and save report snapshots to Django.</p>
        </div>
      </div>
      <form className="report-form" onSubmit={handleGenerate}>
        <label>
          Report type
          <select value={reportType} onChange={(event) => setReportType(event.target.value)}>
            {reportTypes.map((type) => (
              <option key={type.value} value={type.value}>{type.label}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <button className="primary-action" type="submit" disabled={saving}>
          {saving ? 'Generating…' : 'Generate and save'}
        </button>
      </form>

      {error && <p className="report-error" role="alert">{error}</p>}

      <div className="report-history">
        <div className="report-history-list">
          <h4>Saved reports</h4>
          {loading && <p className="empty-message">Loading saved reports…</p>}
          {!loading && reports.length === 0 && <p className="empty-message">No saved reports yet.</p>}
          {reports.map((report) => (
            <button
              className={`report-history-item${selectedReport?.id === report.id ? ' is-selected' : ''}`}
              type="button"
              key={report.id}
              onClick={() => setSelectedReport(report)}
            >
              <strong>{report.title}</strong>
              <small>{new Date(report.created_at).toLocaleString()}</small>
            </button>
          ))}
        </div>

        <div className="report-results">
          {selectedReport ? (
            <>
              <div className="report-results-heading">
                <h4>{selectedReport.title}</h4>
                <button
                  className="secondary-action report-print-button"
                  type="button"
                  onClick={printReport}
                >
                  Print report
                </button>
              </div>
              <p className="report-caption">
                {selectedReport.report_type_display}
                {selectedReport.start_date ? ` · From ${selectedReport.start_date}` : ''}
                {selectedReport.end_date ? ` · To ${selectedReport.end_date}` : ''}
              </p>
              <div className="report-table-wrap">
                <table className="report-table">
                  {movementReport ? (
                    <>
                      <thead><tr><th>Item</th><th>Category</th><th>Date</th><th>Movement</th><th>Quantity</th><th>Supplier</th><th>Department</th><th>Reference</th></tr></thead>
                      <tbody>
                        {selectedReport.data.rows.map((row, index) => (
                          <tr key={`${row.date}-${row.item}-${index}`}>
                            <td>{row.item}</td><td>{row.category || '—'}</td><td>{row.date}</td>
                            <td>{row.movement_type}</td><td>{row.quantity}</td><td>{row.supplier || '—'}</td>
                            <td>{row.department || '—'}</td><td>{row.reference || '—'}</td>
                          </tr>
                        ))}
                        {selectedReport.data.rows.length === 0 && <tr><td colSpan="8">No stock movements found.</td></tr>}
                      </tbody>
                    </>
                  ) : (
                    <>
                      <thead><tr><th>Item</th><th>Category</th><th>Opening stock</th><th>Stock in</th><th>Stock out</th><th>Current stock</th></tr></thead>
                      <tbody>
                        {selectedReport.data.rows.map((row) => (
                          <tr key={row.item}>
                            <td>{row.item}</td><td>{row.category || '—'}</td><td>{row.opening_stock}</td>
                            <td>{row.stock_in}</td><td>{row.stock_out}</td><td>{row.current_stock}</td>
                          </tr>
                        ))}
                        {selectedReport.data.rows.length === 0 && <tr><td colSpan="6">No inventory items found.</td></tr>}
                      </tbody>
                    </>
                  )}
                </table>
              </div>
            </>
          ) : !loading && <p className="empty-message">Generate a report or choose one from your saved reports.</p>}
        </div>
      </div>

      {selectedReport && (
        <div className="print-report">
          <h1>{selectedReport.title}</h1>
          <p>
            {selectedReport.report_type_display}
            {selectedReport.start_date ? ` · From ${selectedReport.start_date}` : ''}
            {selectedReport.end_date ? ` · To ${selectedReport.end_date}` : ''}
          </p>
          <p>Generated {new Date(selectedReport.created_at).toLocaleString()}</p>
          <table>
            {movementReport ? (
              <>
                <thead><tr><th>Item</th><th>Category</th><th>Date</th><th>Movement</th><th>Quantity</th><th>Supplier</th><th>Department</th><th>Reference</th></tr></thead>
                <tbody>
                  {selectedReport.data.rows.map((row, index) => (
                    <tr key={`${row.date}-${row.item}-${index}`}>
                      <td>{row.item}</td><td>{row.category || '—'}</td><td>{row.date}</td>
                      <td>{row.movement_type}</td><td>{row.quantity}</td><td>{row.supplier || '—'}</td>
                      <td>{row.department || '—'}</td><td>{row.reference || '—'}</td>
                    </tr>
                  ))}
                  {selectedReport.data.rows.length === 0 && <tr><td colSpan="8">No stock movements found.</td></tr>}
                </tbody>
              </>
            ) : (
              <>
                <thead><tr><th>Item</th><th>Category</th><th>Opening stock</th><th>Stock in</th><th>Stock out</th><th>Current stock</th></tr></thead>
                <tbody>
                  {selectedReport.data.rows.map((row) => (
                    <tr key={row.item}>
                      <td>{row.item}</td><td>{row.category || '—'}</td><td>{row.opening_stock}</td>
                      <td>{row.stock_in}</td><td>{row.stock_out}</td><td>{row.current_stock}</td>
                    </tr>
                  ))}
                  {selectedReport.data.rows.length === 0 && <tr><td colSpan="6">No inventory items found.</td></tr>}
                </tbody>
              </>
            )}
          </table>
        </div>
      )}
    </section>
  )
}
