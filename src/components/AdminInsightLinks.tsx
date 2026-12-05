import { Link, useLocation } from 'react-router-dom';

const LINKS = [
  {
    to: '/admin/registrations',
    label: 'Registrations',
    className: 'bg-pink-800/65 hover:bg-pink-700 text-pink-100 border-pink-500/30',
  },
  {
    to: '/admin/visits',
    label: 'Visits',
    className: 'bg-violet-800/65 hover:bg-violet-700 text-violet-100 border-violet-500/30',
  },
] as const;

/** Phone-friendly shortcuts from the admin header to the new pages. */
export function AdminInsightLinks() {
  const { pathname } = useLocation();
  return (
    <>
      {LINKS.map((link) => {
        const current = pathname === link.to;
        return (
          <Link
            key={link.to}
            to={link.to}
            aria-current={current ? 'page' : undefined}
            className={`inline-flex items-center min-h-11 px-4 py-2 rounded-xl text-xs font-semibold transition-all border shadow ${link.className}`}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
