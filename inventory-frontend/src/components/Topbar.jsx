import { Bell, Search } from 'lucide-react'

export default function Topbar({
  title = 'Dashboard',
  username = 'Geoffrey Mwendwa',
  onSearch,
  notificationCount = 0,
}) {
  return (
    <div className="inventory-topbar">
      <div>
        <h1 className="inventory-topbar-title">{title}</h1>
        <p className="inventory-topbar-subtitle">Manage your school inventory</p>
      </div>
      <div className="inventory-topbar-actions">
        <form
          className="inventory-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <Search size={17} aria-hidden="true" />
          <input
            aria-label="Search inventory"
            placeholder="Search inventory..."
            onChange={(event) => onSearch?.(event.target.value)}
          />
        </form>
        <button className="inventory-icon-button" type="button" aria-label={`Notifications${notificationCount ? `, ${notificationCount} unread` : ''}`}>
          <Bell size={19} aria-hidden="true" />
          {notificationCount > 0 && <span className="inventory-notification-dot" />}
        </button>
        <span className="inventory-user">{username}</span>
      </div>
    </div>
  )
}
