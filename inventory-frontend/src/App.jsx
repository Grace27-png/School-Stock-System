import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  Package,
  Plus,
  ShoppingCart,
  Tags,
  Truck,
} from 'lucide-react'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import InventoryTable from './components/InventoryTable.jsx'
import AddDepartmentForm from './components/AddDepartmentForm.jsx'
import AddItemForm from './components/AddItemForm.jsx'
import StockActivityModal from './components/StockActivityModal.jsx'
import StockMovementForm from './components/StockMovementForm.jsx'
import Sidebar from './components/Sidebar.jsx'
import StatCard from './components/StatCard.jsx'
import Topbar from './components/Topbar.jsx'
import { createDepartment, createItem, createOrderRequest, createStockMovement, deleteItem, djangoLoginUrl, fetchDashboard, fetchStockMovements, reviewOrderRequest } from './api.js'
import OrderForm from './components/orders/OrderForm.jsx'
import ReportsPanel from './components/ReportsPanel.jsx'
import './App.css'

const navigation = [
  { label: 'Dashboard', href: '#dashboard', icon: ClipboardList },
  { label: 'Items', href: '#items', icon: Boxes },
  { label: 'Categories', href: '#categories', icon: Tags },
  { label: 'Suppliers', href: '#suppliers', icon: Truck },
  { label: 'Departments', href: '#departments', icon: Building2 },
  { label: 'Order supplies', href: '#orders', icon: ShoppingCart },
  { label: 'Reports', href: '#reports', icon: BarChart3 },
]

function App() {
  const [search, setSearch] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const [showAddItem, setShowAddItem] = useState(false)
  const [showAddDepartment, setShowAddDepartment] = useState(false)
  const [showOrderForm, setShowOrderForm] = useState(false)
  const [stockMovementType, setStockMovementType] = useState(null)
  const [showStockActivity, setShowStockActivity] = useState(false)
  const [stockMovements, setStockMovements] = useState([])
  const [stockActivityLoading, setStockActivityLoading] = useState(false)
  const [stockActivityError, setStockActivityError] = useState('')
  const [selectedItem, setSelectedItem] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    fetchDashboard(controller.signal)
      .then((data) => {
        setDashboard(data)
        setLoadError('')
        setNeedsLogin(false)
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setLoadError(error.message)
        setNeedsLogin(error.status === 401 || error.status === 403)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase()
    const items = dashboard?.items ?? []
    if (!query) return items
    return items.filter((item) =>
      [item.name, item.code, item.category_name].some((value) =>
        String(value ?? '').toLowerCase().includes(query),
      ),
    )
  }, [dashboard, search])

  const summary = dashboard?.summary ?? {}

  async function handleCreateDepartment(department) {
    const savedDepartment = await createDepartment(department)
    setDashboard((current) => current ? {
      ...current,
      summary: {
        ...current.summary,
        total_departments: current.summary.total_departments + 1,
      },
      departments: [...(current.departments ?? []), savedDepartment]
        .sort((left, right) => left.name.localeCompare(right.name)),
    } : current)
    setShowAddDepartment(false)
  }

  async function handleCreateItem(item) {
    const savedItem = await createItem(item)
    setDashboard((current) => {
      if (!current) return current

      const isLowStock = savedItem.is_low_stock
      return {
        ...current,
        summary: {
          ...current.summary,
          total_items: current.summary.total_items + 1,
          low_stock_count: current.summary.low_stock_count + (isLowStock ? 1 : 0),
        },
        items: [savedItem, ...current.items]
          .sort((left, right) => left.name.localeCompare(right.name))
          .slice(0, 100),
        categories: current.categories.map((category) => (
          category.id === savedItem.category
            ? { ...category, item_count: category.item_count + 1 }
            : category
        )),
      }
    })
    setShowAddItem(false)
  }

  async function handleCreateOrder(order) {
    const savedOrder = await createOrderRequest(order)
    setDashboard((current) => current ? {
      ...current,
      my_order_requests: [savedOrder, ...(current.my_order_requests ?? [])].slice(0, 5),
      all_order_requests: current.user?.is_staff
        ? [savedOrder, ...(current.all_order_requests ?? [])].slice(0, 20)
        : current.all_order_requests,
    } : current)
    setShowOrderForm(false)
  }

  async function handleCreateStockMovement(movement) {
    const savedMovement = await createStockMovement(movement)
    setDashboard((current) => {
      if (!current) return current

      const receivedItem = movement.new_item
        ? {
          id: savedMovement.item,
          name: movement.new_item.name,
          code: null,
          category: null,
          category_name: '',
          quantity: movement.quantity,
          reorder_level: 0,
          is_low_stock: false,
        }
        : null
      const updatedItems = receivedItem
        ? [receivedItem, ...current.items].sort((left, right) => left.name.localeCompare(right.name)).slice(0, 100)
        : current.items.map((item) => {
          if (item.id !== savedMovement.item) return item
          const quantity = movement.movement_type === 'IN'
            ? Number(item.quantity) + movement.quantity
            : Number(item.quantity) - movement.quantity
          const isLowStock = quantity <= Number(item.reorder_level)
          return { ...item, quantity, is_low_stock: isLowStock }
        })
      const previousItem = current.items.find((item) => item.id === savedMovement.item)
      const nextItem = updatedItems.find((item) => item.id === savedMovement.item)
      const lowStockChange = previousItem && nextItem
        ? Number(nextItem.is_low_stock) - Number(previousItem.is_low_stock)
        : receivedItem?.is_low_stock ? 1 : 0

      return {
        ...current,
        summary: {
          ...current.summary,
          total_items: current.summary.total_items + (receivedItem ? 1 : 0),
          low_stock_count: Math.max(0, current.summary.low_stock_count + lowStockChange),
        },
        items: updatedItems,
        categories: current.categories.map((category) => (
          receivedItem && category.id === receivedItem.category
            ? { ...category, item_count: category.item_count + 1 }
            : category
        )),
        recent_movements: [savedMovement, ...(current.recent_movements ?? [])].slice(0, 6),
      }
    })
    setStockMovementType(null)
  }

  async function handleViewStockActivity() {
    setShowStockActivity(true)
    setStockActivityLoading(true)
    setStockActivityError('')

    try {
      setStockMovements(await fetchStockMovements())
    } catch (error) {
      setStockActivityError(error.message || 'Could not load stock activity.')
    } finally {
      setStockActivityLoading(false)
    }
  }

  async function handleDeleteItem(item) {
    if (!window.confirm(`Delete ${item.name}? This action cannot be undone.`)) return
    await deleteItem(item.id)
    setDashboard((current) => {
      if (!current) return current
      const isLowStock = item.is_low_stock ?? Number(item.quantity ?? 0) <= Number(item.reorder_level ?? 0)
      const categoryId = item.category
      return {
        ...current,
        summary: {
          ...current.summary,
          total_items: Math.max(0, current.summary.total_items - 1),
          low_stock_count: Math.max(0, current.summary.low_stock_count - (isLowStock ? 1 : 0)),
        },
        items: current.items.filter((record) => record.id !== item.id),
        categories: current.categories.map((category) => (
          category.id === categoryId
            ? { ...category, item_count: Math.max(0, category.item_count - 1) }
            : category
       )),
      }
    })
    setSelectedItem(null)
  }

  async function handleReviewOrder(orderId, action) {
    const updatedOrder = await reviewOrderRequest(orderId, action)
    setDashboard((current) => current ? {
      ...current,
      my_order_requests: (current.my_order_requests ?? []).map((order) => order.id === orderId ? updatedOrder : order),
      all_order_requests: (current.all_order_requests ?? []).map((order) => order.id === orderId ? updatedOrder : order),
    } : current)
  }

  return (
    <div className="app-shell" id="dashboard">
      <Header />
      <div className="app-body">
        <Sidebar links={navigation} activeHref="#dashboard" />
        <main className="dashboard-main">
          <Topbar
            title="Dashboard"
            username={dashboard?.user?.full_name || dashboard?.user?.username || 'Loading user…'}
            onSearch={setSearch}
          />
          <div className="dashboard-content">
            <section className="welcome-row">
              <div>
                <p className="eyebrow">OVERVIEW</p>
                <h2>Inventory overview</h2>
                <p className="welcome-copy">Here&apos;s what&apos;s happening with your school inventory today.</p>
              </div>
              <div className="welcome-actions">
                <button className="secondary-action" type="button" onClick={() => setStockMovementType('IN')}><ArrowDownToLine size={17} /> Stock in</button>
                <button className="secondary-action" type="button" onClick={() => setStockMovementType('OUT')}><ArrowUpFromLine size={17} /> Stock out</button>
                <button className="secondary-action" type="button" onClick={() => setShowOrderForm(true)}><ShoppingCart size={17} /> Order supplies</button>
                <button className="primary-action" type="button" onClick={() => setShowAddItem(true)}><Plus size={18} /> Add inventory item</button>
              </div>
            </section>

            {loading && <div className="preview-notice" role="status">Loading live inventory from Django…</div>}
            {loadError && (
              <div className="api-error" role="alert">
                <strong>Could not connect to inventory data.</strong>
                <span>{loadError}</span>
                {needsLogin && (
                  <span>
                    Sign in to Django first, then reload this dashboard:{' '}
                    <a href={djangoLoginUrl} target="_blank" rel="noreferrer">Django sign in</a>
                  </span>
                )}
                {!needsLogin && <span>Check that Django is running at the configured API address.</span>}
              </div>
            )}

            <section className="stat-grid" aria-label="Inventory summary">
              <StatCard label="Total items" value={summary.total_items} icon={Package} detail="Across all categories" />
              <StatCard label="Low stock" value={summary.low_stock_count} icon={ArrowDownToLine} detail="Items need attention" tone="orange" />
              <StatCard label="Categories" value={summary.total_categories} icon={Tags} detail="Inventory groups" tone="purple" />
              <StatCard label="Suppliers" value={summary.total_suppliers} icon={Truck} detail="Registered suppliers" tone="green" />
              <StatCard label="Departments" value={summary.total_departments} icon={Building2} detail="School departments" />
            </section>

            <section className="panel inventory-panel" id="items">
              <div className="panel-heading">
                <div>
                  <h3>Inventory items</h3>
                  <p>Search and review current stock levels.</p>
                </div>
                <a className="quiet-link" href="#items">View all items <ArrowUpFromLine size={15} /></a>
              </div>
              <InventoryTable
                items={visibleItems}
                emptyMessage="No items match your search."
                onView={setSelectedItem}
                onDelete={handleDeleteItem}
              />
            </section>

            <div className="lower-grid">
              <section className="panel" id="categories">
                <div className="panel-heading"><div><h3>Categories</h3><p>Inventory organized by type</p></div><Tags size={20} /></div>
                <div className="mini-list">
                  {(dashboard?.categories ?? []).map((category, index) => (
                    <div key={category.id}>
                      <span className={`category-dot ${['blue-dot', 'green-dot', 'purple-dot', 'orange-dot'][index % 4]}`} />
                      {category.name}<strong>{category.item_count} items</strong>
                    </div>
                  ))}
                  {!loading && dashboard?.categories?.length === 0 && <p className="empty-message">No categories have been added.</p>}
                </div>
              </section>
              <section className="panel" id="suppliers">
                <div className="panel-heading"><div><h3>Recent suppliers</h3><p>Latest registered vendors</p></div><Truck size={20} /></div>
                <div className="mini-list supplier-list">
                  {(dashboard?.suppliers ?? []).map((supplier, index) => (
                    <div key={supplier.id}>
                      <span className={`supplier-avatar ${['', 'alt-avatar', 'third-avatar'][index % 3]}`}>
                        {supplier.name.slice(0, 2).toUpperCase()}
                      </span>
                      {supplier.name}
                      <span className="supplier-contact">{supplier.phone || supplier.email || '—'}</span>
                    </div>
                  ))}
                  {!loading && dashboard?.suppliers?.length === 0 && <p className="empty-message">No suppliers have been added.</p>}
                </div>
              </section>
            </div>

            <section className="panel quick-panel" id="departments">
              <div className="panel-heading">
                <div><h3>Departments</h3><p>Departments available for stock issue records.</p></div>
                <button className="primary-action" type="button" onClick={() => setShowAddDepartment(true)}>
                  <Plus size={17} /> Add department
                </button>
              </div>
              <div className="mini-list supplier-list">
                {(dashboard?.departments ?? []).map((department, index) => (
                  <div key={department.id}>
                    <span className={`supplier-avatar ${['', 'alt-avatar', 'third-avatar'][index % 3]}`}>
                      {department.name.slice(0, 2).toUpperCase()}
                    </span>
                    <strong className="department-name">{department.name}</strong>
                    <span className="supplier-contact">
                      {[department.contact_person, department.phone].filter(Boolean).join(' · ') || 'No contact details'}
                    </span>
                  </div>
                ))}
                {!loading && dashboard?.departments?.length === 0 && (
                  <p className="empty-message">No departments yet. Add one to make it available when recording stock issues.</p>
                )}
              </div>
            </section>

            <section className="panel quick-panel">
              <div className="panel-heading">
                <div><h3>Recent stock activity</h3><p>Latest stock-in and stock-out records</p></div>
                <button className="quiet-link activity-view-all" type="button" onClick={handleViewStockActivity}>View all activity</button>
              </div>
              <div className="activity-list">
                {(dashboard?.recent_movements ?? []).map((movement) => (
                  <div className="activity-row" key={movement.id}>
                    <span className={`activity-icon ${movement.movement_type === 'IN' ? 'activity-in' : 'activity-out'}`}>
                      {movement.movement_type === 'IN' ? <ArrowDownToLine size={17} /> : <ArrowUpFromLine size={17} />}
                    </span>
                    <span>
                      <strong>{movement.item_name}</strong>
                      <small>{[
                        movement.movement_label,
                        movement.date,
                        movement.supplier_name,
                        movement.department_name,
                        movement.recipient,
                        movement.reference,
                      ].filter(Boolean).join(' · ')}</small>
                    </span>
                    <b>{movement.movement_type === 'IN' ? '+' : '−'}{movement.quantity}</b>
                  </div>
                ))}
                {!loading && dashboard?.recent_movements?.length === 0 && <p className="empty-message">No stock movements have been recorded.</p>}
              </div>
            </section>

            <section className="panel quick-panel">
              <div className="panel-heading"><div><h3>Quick actions</h3><p>Common inventory tasks</p></div></div>
              <div className="quick-actions">
                <button type="button" onClick={() => setShowAddItem(true)}><Plus size={19} /><span><strong>Add item</strong><small>Register a new supply</small></span></button>
                <button type="button" onClick={() => setShowOrderForm(true)}><ShoppingCart size={19} /><span><strong>Order supplies</strong><small>Request a purchase</small></span></button>
                <button type="button" onClick={() => setStockMovementType('IN')}><ArrowDownToLine size={19} /><span><strong>Stock in</strong><small>Record received supplies</small></span></button>
                <button type="button" onClick={() => setStockMovementType('OUT')}><ArrowUpFromLine size={19} /><span><strong>Stock out</strong><small>Record items issued</small></span></button>
                <button type="button" onClick={() => setShowAddDepartment(true)}><Building2 size={19} /><span><strong>Add department</strong><small>Manage school departments</small></span></button>
              </div>
            </section>

            <section className="panel quick-panel" id="orders">
              <div className="panel-heading">
                <div><h3>{dashboard?.user?.is_staff ? 'Purchase request reviews' : 'My purchase requests'}</h3><p>Mark requests reviewed, approved or rejected</p></div>
                <button className="secondary-action" type="button" onClick={() => setShowOrderForm(true)}><Plus size={16} /> New request</button>
              </div>
              <div className="order-request-list">
                {(dashboard?.user?.is_staff ? dashboard?.all_order_requests : dashboard?.my_order_requests ?? []).map((order) => (
                  <div className="order-request-row" key={order.id}>
                    <span><strong>{order.item_name}</strong><small>{order.supplier_name} · Quantity {order.quantity}</small></span>
                    <span className={`order-status status-${order.status.toLowerCase()}`}>{order.status_display}</span>
                    {dashboard?.user?.is_staff && (
                      <div className="order-review-actions">
                        <button type="button" onClick={() => handleReviewOrder(order.id, 'review')}>Reviewed</button>
                        <button type="button" onClick={() => handleReviewOrder(order.id, 'approve')}>Approve</button>
                        <button type="button" className="reject" onClick={() => handleReviewOrder(order.id, 'reject')}>Reject</button>
                      </div>
                    )}
                  </div>
                ))}
                {!loading && ((dashboard?.user?.is_staff ? dashboard?.all_order_requests : dashboard?.my_order_requests) ?? []).length === 0 && (
                  <p className="empty-message">No purchase requests to display.</p>
                )}
              </div>
            </section>
            <ReportsPanel />
          </div>
          <Footer />
        </main>
      </div>
      {showAddItem && (
        <AddItemForm
          categories={dashboard?.categories ?? []}
          suppliers={dashboard?.suppliers ?? []}
          onClose={() => setShowAddItem(false)}
          onSave={handleCreateItem}
        />
      )}
      {showAddDepartment && (
        <AddDepartmentForm
          onClose={() => setShowAddDepartment(false)}
          onSave={handleCreateDepartment}
        />
      )}
      {showOrderForm && (
        <OrderForm
          suppliers={dashboard?.suppliers ?? []}
          onClose={() => setShowOrderForm(false)}
          onSubmit={handleCreateOrder}
        />
      )}
      {stockMovementType && (
        <StockMovementForm
          movementType={stockMovementType}
          items={dashboard?.items ?? []}
          suppliers={dashboard?.suppliers ?? []}
          departments={dashboard?.departments ?? []}
          onClose={() => setStockMovementType(null)}
          onSubmit={handleCreateStockMovement}
        />
      )}
      {showStockActivity && (
        <StockActivityModal
          movements={stockMovements}
          loading={stockActivityLoading}
          error={stockActivityError}
          onClose={() => setShowStockActivity(false)}
        />
      )}
      {selectedItem && (
        <div className="item-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelectedItem(null)}>
          <section className="item-modal" role="dialog" aria-modal="true" aria-label="Item details">
            <div className="item-modal-heading"><div><p className="order-eyebrow">INVENTORY ITEM</p><h2>{selectedItem.name}</h2></div><button type="button" onClick={() => setSelectedItem(null)}>×</button></div>
            <dl className="item-detail-grid">
              <div><dt>Code</dt><dd>{selectedItem.code || '—'}</dd></div>
              <div><dt>Category</dt><dd>{selectedItem.category_name || '—'}</dd></div>
              <div><dt>Quantity</dt><dd>{selectedItem.quantity ?? 0}</dd></div>
              <div><dt>Reorder level</dt><dd>{selectedItem.reorder_level ?? 0}</dd></div>
            </dl>
            <div className="item-modal-actions">
              <button type="button" className="order-cancel" onClick={() => setSelectedItem(null)}>Close</button>
              <button type="button" className="item-delete-button" onClick={() => handleDeleteItem(selectedItem)}>Delete item</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
