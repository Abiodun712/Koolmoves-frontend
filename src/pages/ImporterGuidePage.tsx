import { Link } from 'react-router-dom';
import { MarketingFrame, MarketingSection } from '../components/MarketingFrame';
import { publicPage } from '../seo/publicSite';

const page = publicPage('/importer-guide');

export default function ImporterGuidePage() {
  return (
    <MarketingFrame>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">
        Importer guide
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.1]">
        {page.h1}
      </h1>
      <p className="mt-5 max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
        This is a plain guide to ship from China to Nigeria and import from China to Nigeria with
        KoolMovez. It is written for people doing China importation who need a clear path from paying
        a supplier to shipping goods to Nigeria. It covers the warehouse handover, air versus sea, and
        pickup in Nigeria. It does not state rates or transit times.
      </p>

      <MarketingSection title="Warehouse handover in China">
        <p>
          Create a KoolMovez account. You receive a KM ID, and that ID is how goods are identified
          after they arrive. Your supplier delivers the cargo to the KoolMovez warehouse in China
          for the mode you are using. Air goods use the air warehouse (CN-AIR). Sea goods use the
          sea warehouse (CN-SEA). The address to give your supplier is shown in your account. You
          do not pick a different China warehouse.
        </p>
      </MarketingSection>

      <MarketingSection title="Air versus sea">
        <p>
          After the goods have a warehouse to go to, compare air vs sea freight Nigeria routes. Air
          freight is weight-based and is the mode when you prefer air over sea. Sea freight is
          CBM-based and is the mode for larger or less urgent shipments. Neither mode on this site
          states a number of days. Paying for a Naira to RMB exchange does not by itself create a
          shipment. You choose each service.
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <Link className="font-semibold text-emerald-800" to="/naira-to-rmb">
              Naira to RMB
            </Link>{' '}
            for paying suppliers in China.
          </li>
          <li>
            <Link className="font-semibold text-emerald-800" to="/air-freight-china-to-nigeria">
              Air freight from China to Nigeria
            </Link>
            .
          </li>
          <li>
            <Link className="font-semibold text-emerald-800" to="/sea-freight-china-to-nigeria">
              Sea freight from China to Nigeria
            </Link>
            .
          </li>
        </ul>
      </MarketingSection>

      <MarketingSection title="Pickup in Nigeria">
        <p>
          When your goods are in the account, select them, choose a Nigeria pickup warehouse that
          supports that freight type, and request packing. After the shipment is finalized, the
          pickup address is shown in your account. You collect the goods there. KoolMovez does not
          publish pickup street addresses on this guide.
        </p>
        <p>
          To ask about a handover or a pickup, email{' '}
          <a className="font-semibold text-emerald-800" href="mailto:support@koolmovez.com">
            support@koolmovez.com
          </a>
          . To begin,{' '}
          <Link className="font-semibold text-emerald-800" to="/signup">
            create an account
          </Link>
          .
        </p>
      </MarketingSection>
    </MarketingFrame>
  );
}
