import { Boxes } from 'lucide-react'

export default function Header({ title = 'School Inventory' }) {
  return (
    <header className="inventory-header">
      <a className="inventory-brand" href="/" aria-label={`${title} home`}>
        <span className="inventory-brand-icon"><Boxes size={21} /></span>
        <span>{title}</span>
      </a>
    </header>
  )
}
