import { summarizeRmbReceiving } from '../lib/rmbReceivingDetails';

function QrValue({ url, label }: { url: string; label: string }) {
  if (!url) {
    return (
      <span className="text-gray-400" data-testid="rmb-receiving-qr-missing">
        No QR code uploaded
      </span>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-pink-300 underline font-semibold"
      data-testid="rmb-receiving-qr"
    >
      {label}
    </a>
  );
}

export function RmbReceivingDetails({
  request,
  variant,
}: {
  request: Record<string, unknown>;
  variant: 'table' | 'panel';
}) {
  const summary = summarizeRmbReceiving(request);

  if (variant === 'table') {
    return (
      <div data-testid="rmb-receiving-details">
        <div className="font-bold text-white" data-testid="rmb-receiving-method">
          {summary.methodLabel}
        </div>
        {summary.lines.map((item) => (
          <div key={item.label} className="text-[11px] text-purple-200">
            <span className="text-purple-400">{item.label}: </span>
            <span className="font-mono">{item.value}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="rmb-receiving-details">
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
        <span className="text-xs text-purple-400 block">Receiving method</span>
        <span className="font-bold text-white" data-testid="rmb-receiving-method">
          {summary.methodLabel}
        </span>
      </div>
      {summary.lines.map((item) => (
        <div key={item.label} className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
          <span className="text-xs text-purple-400 block">{item.label}</span>
          <span className="font-bold text-white">{item.value}</span>
        </div>
      ))}
      {summary.showQr && (
        <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
          <span className="text-xs text-purple-400 block mb-1">{summary.qrLabel}</span>
          <QrValue url={summary.qrUrl} label={summary.qrLabel} />
        </div>
      )}
    </div>
  );
}

export function RmbReceivingQrLink({
  request,
  className,
}: {
  request: Record<string, unknown>;
  className?: string;
}) {
  const summary = summarizeRmbReceiving(request);
  if (!summary.showQr || !summary.qrUrl) return null;
  return (
    <a
      href={summary.qrUrl}
      target="_blank"
      rel="noreferrer"
      className={className}
      data-testid="rmb-receiving-qr-link"
    >
      {summary.qrLabel}
    </a>
  );
}
