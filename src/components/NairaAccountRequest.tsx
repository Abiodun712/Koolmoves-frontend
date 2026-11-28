import { useEffect, useState } from 'react';
import type { NairaAccountPhase, NairaAccountSwitchPhase, NairaAccountView } from '../lib/exchangeNairaAccount';

export function NairaAccountRequest({
  phase,
  account,
  onRequest,
  onRequestAnother,
  switchPhase = 'idle',
  error = '',
}: {
  phase: NairaAccountPhase;
  account: NairaAccountView | null;
  onRequest: () => void;
  onRequestAnother: () => void;
  switchPhase?: NairaAccountSwitchPhase;
  error?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const revealed = phase === 'ready' && account;
  const switching = switchPhase === 'switching';
  const accountMissing = Boolean(error) && !revealed;

  useEffect(() => {
    setConfirming(false);
    setCopied(false);
  }, [account?.accountNumber]);

  const copyNumber = () => {
    if (!account) return;
    void navigator.clipboard.writeText(account.accountNumber).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      setCopied(false);
    });
  };

  const askForAnother = () => {
    if (switching) return;
    setConfirming(true);
  };

  const confirmAnother = () => {
    if (switching) return;
    setConfirming(false);
    onRequestAnother();
  };

  return (
    <div
      className={`p-4 bg-[#F8FAFC] rounded-2xl border space-y-3 ${accountMissing ? 'border-red-400' : 'border-[#E5E7EB]'}`}
      data-testid="naira-account-request"
    >
      <h4 className="text-xs font-bold text-[#0F172A]">
        Naira payment account <span className="text-red-600">Required</span>
      </h4>
      {revealed ? (
        <div className="space-y-2" data-testid="naira-account-details">
          <p className="text-[11px] text-gray-600">
            Pay this exchange into the account shown here. Refreshing the page keeps this account.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 p-3 bg-white rounded-xl border border-[#E5E7EB] space-y-2 shadow-sm">
              <div className="flex justify-between items-center gap-2">
                <span className="text-[10px] bg-[#0F172A] text-white px-2 py-0.5 rounded font-bold">Naira account</span>
                <button
                  type="button"
                  onClick={copyNumber}
                  className="text-[10px] bg-gray-100 hover:bg-[#10B981] hover:text-white text-gray-700 font-bold px-2.5 py-1 rounded-lg"
                >
                  {copied ? 'Copied!' : 'Copy Number'}
                </button>
              </div>
              <p className="text-xs font-extrabold text-[#111827]">{account.bankName}</p>
              <p className="text-xs font-mono font-bold text-[#10B981] tracking-wider" data-testid="naira-account-number">
                {account.accountNumber}
              </p>
              <p className="text-[11px] text-gray-500">{account.accountName}</p>
            </div>
            <div className="sm:max-w-[240px] space-y-2">
              {confirming ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2" data-testid="replace-naira-confirm">
                  <p className="text-[11px] text-amber-950">
                    Do not use this if you have already paid the account on screen. Continue only when that account is not accepting the payment.
                  </p>
                  <button
                    type="button"
                    onClick={confirmAnother}
                    disabled={switching}
                    data-testid="confirm-another-naira-account"
                    className="w-full bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white px-3 py-2 rounded-xl text-xs font-bold"
                  >
                    Yes, request a different account
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={switching}
                    data-testid="cancel-another-naira-account"
                    className="w-full bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 px-3 py-2 rounded-xl text-xs font-bold"
                  >
                    Keep this account
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={askForAnother}
                  disabled={switching}
                  data-testid="request-another-naira-account"
                  className="w-full bg-white hover:bg-gray-50 border border-[#0F172A] text-[#0F172A] disabled:opacity-60 px-3 py-2 rounded-xl text-xs font-bold"
                >
                  {switching ? 'Requesting another account...' : 'Request another account'}
                </button>
              )}
            </div>
          </div>
          {!confirming && switchPhase === 'no_other' && (
            <p className="text-[11px] font-semibold text-amber-800" data-testid="naira-account-no-other" role="alert">
              No other company Naira account is available. Contact support. This account is unchanged.
            </p>
          )}
          {!confirming && switchPhase === 'unavailable' && (
            <p className="text-[11px] font-semibold text-amber-800" data-testid="naira-account-replace-unavailable" role="alert">
              A different account could not be assigned. This account is unchanged.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-gray-600">
            Required before you submit. Account details stay hidden until you request them for this exchange.
          </p>
          {phase === 'empty' && (
            <p className="text-[11px] font-semibold text-amber-800" data-testid="naira-account-empty">
              No company Naira account is available right now.
            </p>
          )}
          {phase === 'unavailable' && (
            <p className="text-[11px] font-semibold text-amber-800" data-testid="naira-account-unavailable">
              Naira account details could not be loaded. They stay hidden.
            </p>
          )}
          <button
            type="button"
            id="request-naira-account"
            onClick={onRequest}
            disabled={phase === 'loading'}
            data-testid="request-naira-account"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'request-naira-account-error' : undefined}
            className="bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white px-3 py-2 rounded-xl text-xs font-bold"
          >
            {phase === 'loading' ? 'Requesting account...' : 'Request Naira account'}
          </button>
          {error && (
            <p id="request-naira-account-error" role="alert" data-testid="naira-account-error" className="text-[11px] font-semibold text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
