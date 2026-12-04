import {
  Archive,
  BarChart3,
  Boxes,
  Building2,
  LayoutDashboard,
  PackagePlus,
  Tags,
  Truck,
} from 'lucide-react'

const defaultLinks = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Items', href: '/items', icon: Boxes },
  { label: 'Add item', href: '/items/add', icon: PackagePlus },
  { label: 'Stock movements', href: '/stock', icon: Archive },
  { label: 'Categories', href: '/categories', icon: Tags },
  { label: 'Suppliers', href: '/suppliers', icon: Truck },
  { label: 'Departments', href: '/departments', icon: Building2 },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
]

export default function Sidebar({ links = defaultLinks, activeHref = '/' }) {
  return (
    <aside className="inventory-sidebar">
      <p className="inventory-sidebar-label">Workspace</p>
      <nav aria-label="Main navigation">
        {links.map(({ label, href, icon: Icon }) => (
          <a
            className={`inventory-nav-link${href === activeHref ? ' is-active' : ''}`}
            href={href}
            key={href}
            aria-current={href === activeHref ? 'page' : undefined}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </aside>
  )
}
