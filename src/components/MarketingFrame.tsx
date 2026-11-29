import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PUBLIC_NAV } from '../seo/publicSite';

function BrandMark() {
  return (
    <Link to="/" className="flex items-center gap-2.5 min-w-0">
      <div className="w-10 h-10 rounded-xl bg-[#0F172A] flex items-center justify-center shrink-0">
        <span className="text-sm font-extrabold tracking-tight">
          <span className="text-white">K</span>
          <span className="text-emerald-400">Mz</span>
        </span>
      </div>
      <div className="leading-tight">
        <div className="text-lg font-extrabold tracking-tight text-[#0F172A]">KoolMovez</div>
        <div className="text-[10px] font-bold tracking-wide text-emerald-600">China to Nigeria</div>
      </div>
    </Link>
  );
}

export function MarketingFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <BrandMark />
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600">
            {PUBLIC_NAV.map((link) => (
              <Link key={link.href} to={link.href} className="hover:text-[#0F172A]">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/login"
              className="text-sm font-bold text-[#0F172A] px-3.5 py-2 rounded-xl hover:bg-slate-50"
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16">{children}</main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <BrandMark />
            <p className="mt-3 text-xs text-slate-500 max-w-sm leading-relaxed">
              KoolMovez helps Nigerian importers exchange Naira to RMB and ship goods from China to Nigeria.
            </p>
          </div>
          <a
            href="mailto:support@koolmovez.com"
            className="text-sm font-semibold text-slate-700 hover:text-[#0F172A]"
          >
            support@koolmovez.com
          </a>
        </div>
        <p className="max-w-6xl mx-auto px-5 sm:px-8 pb-8 text-xs text-slate-500">
          KoolMovez. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export function MarketingSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10 max-w-3xl">
      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A]">{title}</h2>
      <div className="mt-3 space-y-3 text-sm sm:text-base text-slate-600 leading-relaxed">{children}</div>
    </section>
  );
}
