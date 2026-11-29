import { Link } from 'react-router-dom';
import { MarketingFrame, MarketingSection } from '../components/MarketingFrame';
import { AIR_PATH, loginPathFor } from '../lib/customerRoutes';
import { publicPage } from '../seo/publicSite';

const page = publicPage('/air-freight-china-to-nigeria');

export default function AirFreightMarketingPage() {
  return (
    <MarketingFrame>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">
        Air freight
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.1]">
        {page.h1}
      </h1>
      <p className="mt-5 max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
        Choose air freight China to Nigeria when you prefer air over sea and want to ship from China
        to Nigeria by air. It starts with a China warehouse handover at the KoolMovez air warehouse.
        This page does not promise a number of transit days or a freight price.
      </p>

      <MarketingSection title="Who air freight is for">
        <p>
          Air freight is for Nigerian importers who prefer air over sea. On KoolMovez, air freight is
          weight-based. It suits goods where you would rather not wait for a larger sea shipment.
          Sea freight remains the option for larger or less urgent shipments.
        </p>
      </MarketingSection>

      <MarketingSection title="How cargo is received in China">
        <p>
          Create a KoolMovez account and receive your KM ID. Your supplier hands the goods to the
          KoolMovez air warehouse in China. The address is shown in your account on the air freight
          screen, under the air warehouse code CN-AIR. You do not choose a different China warehouse
          for air. When the goods are recorded, they are tied to your KM ID.
        </p>
      </MarketingSection>

      <MarketingSection title="What happens at pickup in Nigeria">
        <p>
          In your account, select the air goods, choose a Nigeria pickup warehouse that supports air,
          and request packing. After the shipment is finalized, the full Nigeria pickup address is
          shown in your account. You collect the goods from that location. The address is not listed
          on this public page.
        </p>
      </MarketingSection>

      <MarketingSection title="How to start">
        <p>
          Create an account, then open Air Freight and use your KM ID. If you still need RMB for the
          supplier, the exchange is a separate request. For help with a China warehouse handover or a
          Nigeria pickup, email{' '}
          <a className="font-semibold text-emerald-800" href="mailto:support@koolmovez.com">
            support@koolmovez.com
          </a>
          .
        </p>
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
          <Link
            to="/signup"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700"
          >
            Create Account
          </Link>
          <Link
            to={loginPathFor(AIR_PATH)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Sign in to air freight
          </Link>
          <Link
            to="/sea-freight-china-to-nigeria"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Compare sea freight
          </Link>
        </div>
      </MarketingSection>
    </MarketingFrame>
  );
}
