import { Link } from 'react-router-dom';
import { MarketingFrame, MarketingSection } from '../components/MarketingFrame';
import { EXCHANGE_PATH, loginPathFor } from '../lib/customerRoutes';
import { publicPage } from '../seo/publicSite';

const page = publicPage('/naira-to-rmb');

export default function NairaToRmbPage() {
  return (
    <MarketingFrame>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">
        Naira to RMB
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] leading-[1.1]">
        {page.h1}
      </h1>
      <p className="mt-5 max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
        Nigerian importers pay suppliers in China with a Naira to RMB exchange, also called Naira to
        yuan. KoolMovez is that RMB exchange Nigeria buyers open from their account. An exchange does
        not ship the goods unless you also choose air freight or sea freight.
      </p>

      <MarketingSection title="Who it is for">
        <p>
          It is for Nigerian importers paying suppliers in China. You exchange Naira, and the RMB is
          sent using the receiving details you enter.
        </p>
      </MarketingSection>

      <MarketingSection title="What you exchange">
        <p>
          You exchange Naira to RMB, also called yuan. In the exchange form you choose how you want
          to receive RMB: bank account, Alipay, or WeChat. Only the fields for that method are sent.
          Alipay asks for the recipient name and the Alipay account, which can be a phone number, an
          email, or an Alipay ID. WeChat asks for the recipient name, the WeChat ID or phone, and the
          WeChat QR code.
        </p>
      </MarketingSection>

      <MarketingSection title="How the process works">
        <ol className="list-decimal pl-5 space-y-2">
          <li>Create a KoolMovez account. The account includes your KM ID.</li>
          <li>
            Open Exchange and enter the RMB amount. The Naira total uses the rate locked when you
            create that exchange request. A rate shown on the public homepage is indicative only.
          </li>
          <li>
            Request the Naira account for this exchange. Transfer the Naira total to the account
            shown on the form, then upload proof of payment.
          </li>
          <li>Choose bank account, Alipay, or WeChat, and enter the details that method asks for.</li>
          <li>Submit the request and follow it from My Requests in your account.</li>
        </ol>
      </MarketingSection>

      <MarketingSection title="What you need to start">
        <p>
          You need a KoolMovez account, the RMB amount, and the receiving details for the supplier.
          The Naira account you pay is shown on the exchange form after you request it. It is not
          published on this page. Questions go to{' '}
          <a className="font-semibold text-emerald-800" href="mailto:support@koolmovez.com">
            support@koolmovez.com
          </a>
          .
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            to="/signup"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700"
          >
            Create Account
          </Link>
          <Link
            to={loginPathFor(EXCHANGE_PATH)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Sign in to the exchange form
          </Link>
        </div>
      </MarketingSection>

      <MarketingSection title="Questions importers ask">
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A]">Is RMB the same as yuan?</h3>
          <p className="mt-1">Yes. On KoolMovez, Naira to RMB and Naira to yuan mean the same exchange.</p>
        </div>
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A]">Is the homepage calculator the rate I pay?</h3>
          <p className="mt-1">
            No. That calculator shows the current published rate as an indication. The rate is locked
            when you create an exchange request inside your account.
          </p>
        </div>
        <div>
          <h3 className="text-base font-extrabold text-[#0F172A]">Does an exchange also ship my goods?</h3>
          <p className="mt-1">
            No. Exchange and logistics are separate. You choose the service you need. Freight is
            described on the air freight, sea freight, and importer guide pages.
          </p>
        </div>
      </MarketingSection>
    </MarketingFrame>
  );
}
