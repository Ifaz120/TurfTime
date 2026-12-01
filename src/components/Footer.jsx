import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="mt-16 bg-pitch text-emerald-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-lg font-extrabold tracking-tight">TurfTime</p>
          <p className="text-sm text-emerald-100/80">
            Football and cricket slot booking in Chattogram. A class project.
          </p>
        </div>
        <nav aria-label="Footer" className="flex gap-5 text-sm font-semibold">
          <Link to="/turfs" className="hover:underline">
            Turfs
          </Link>
          <Link to="/rules" className="hover:underline">
            Rules & FAQ
          </Link>
          <Link to="/my-bookings" className="hover:underline">
            My Bookings
          </Link>
        </nav>
      </div>
    </footer>
  )
}
