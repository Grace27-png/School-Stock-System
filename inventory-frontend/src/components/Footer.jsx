export default function Footer({ schoolName = 'School Inventory System' }) {
  return (
    <footer className="inventory-footer">
      <span>© {new Date().getFullYear()} {schoolName}</span>
      <span>Inventory management</span>
    </footer>
  )
}
