import { Link } from 'react-router-dom';
import { MarketingFrame, MarketingSection } from '../components/MarketingFrame';
import { SEA_PATH, loginPathFor } from '../lib/customerRoutes';
import { publicPage } from '../seo/publicSite';

const page = publicPage('/sea-freight-china-to-nigeria');

export default function SeaFreightMarketingPage() {
  return (
    <MarketingFrame>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">
        Sea freight
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.1]">
        {page.h1}
      </h1>
      <p className="mt-5 max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
        Choose sea freight China to Nigeria for a larger or less urgent shipment when you want to
        ship from China to Nigeria by sea. It starts with a China warehouse handover at the
        KoolMovez sea warehouse. This page does not promise a number of transit days or a freight
        price.
      </p>

      <MarketingSection title="Who sea freight is for">
        <p>
          Sea freight is for Nigerian importers sending larger shipments, or shipments that are less
          urgent than the ones they would move by air. On KoolMovez, sea freight is CBM-based. Air
          freight remains the weight-based option when you prefer air over sea.
        </p>
      </MarketingSection>

      <MarketingSection title="How cargo is received in China">
        <p>
          Create a KoolMovez account and receive your KM ID. Your supplier hands the goods to the
          KoolMovez sea warehouse in China. The address is shown in your account on the sea freight
          screen, under the sea warehouse code CN-SEA. You do not choose a different China warehouse
          for sea. When the goods are recorded, they are tied to your KM ID.
        </p>
      </MarketingSection>

      <MarketingSection title="What happens at pickup in Nigeria">
        <p>
          In your account, select the sea goods, choose a Nigeria pickup warehouse that supports sea,
          and request packing. Sea progress can show the shipment in transit. After the shipment is
          finalized, the Nigeria pickup address is shown in your account. You collect the goods from
          that location. The address is not listed on this public page.
        </p>
      </MarketingSection>

      <MarketingSection title="How to start">
        <p>
          Create an account, then open Sea Freight and use your KM ID. Exchange, if you need RMB for
          the supplier, stays a separate request. For help with a China warehouse handover or a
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
            to={loginPathFor(SEA_PATH)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Sign in to sea freight
          </Link>
          <Link
            to="/air-freight-china-to-nigeria"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Compare air freight
          </Link>
        </div>
      </MarketingSection>
    </MarketingFrame>
  );
}
