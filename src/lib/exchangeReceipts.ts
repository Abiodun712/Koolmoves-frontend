/**
 * Private exchange receipt files.
 * Customer Naira proof and admin RMB proof both live in one bucket.
 * Older rows may still store a public https URL; those keep opening as stored.
 * New uploads store an object path and are opened with a one-hour signed URL.
 */

export const EXCHANGE_RECEIPT_BUCKET = 'exchange-payment-receipts';
export const EXCHANGE_RECEIPT_SIGNED_SECONDS = 60 * 60;

const PUBLIC_URL = /^https?:\/\//i;
const OWNER = /^[A-Za-z0-9-]{1,80}$/;
const FILE_NAME = /^[A-Za-z0-9._-]{1,120}$/;
const OBJECT_PATH = /^[A-Za-z0-9-]{1,80}\/(naira|rmb)\/[A-Za-z0-9._-]{1,120}$/;

export type ClassifiedExchangeReceipt =
  | { kind: 'public-url'; href: string }
  | { kind: 'object-path'; path: string };

export function classifyExchangeReceipt(stored: unknown): ClassifiedExchangeReceipt | null {
  if (typeof stored !== 'string') return null;
  const value = stored.trim();
  if (!value) return null;
  if (PUBLIC_URL.test(value)) return { kind: 'public-url', href: value };
  if (!OBJECT_PATH.test(value) || value.includes('..')) return null;
  return { kind: 'object-path', path: value };
}

export function exchangeReceiptFileName(originalName: string, now = Date.now(), random = Math.random()): string {
  const rawExt = originalName.includes('.') ? originalName.split('.').pop() || 'jpg' : 'jpg';
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'jpg';
  const unit = Number.isFinite(random) ? Math.min(Math.max(random, 0), 0.999999999999) : 0;
  const suffix = Math.floor(unit * 1e9).toString(36);
  return `${now}-${suffix}.${ext}`;
}

export function exchangeReceiptObjectPath(
  ownerId: string,
  kind: 'naira' | 'rmb',
  fileName: string,
): string | null {
  const owner = ownerId.trim();
  const file = fileName.trim();
  if (!OWNER.test(owner) || !FILE_NAME.test(file) || file.includes('..')) return null;
  const path = `${owner}/${kind}/${file}`;
  return OBJECT_PATH.test(path) ? path : null;
}

type SignedUrlResult = {
  data: { signedUrl?: string | null } | null;
  error: { message?: string } | null;
};

export type ExchangeReceiptStorage = {
  from: (bucket: string) => {
    createSignedUrl: (path: string, expiresIn: number) => PromiseLike<SignedUrlResult>;
  };
};

/** Public legacy URLs pass through. Private paths become a short-lived signed link. */
export async function openExchangeReceipt(
  storage: ExchangeReceiptStorage,
  stored: unknown,
): Promise<string | null> {
  const classified = classifyExchangeReceipt(stored);
  if (!classified) return null;
  if (classified.kind === 'public-url') return classified.href;
  try {
    const { data, error } = await storage
      .from(EXCHANGE_RECEIPT_BUCKET)
      .createSignedUrl(classified.path, EXCHANGE_RECEIPT_SIGNED_SECONDS);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function openExchangeReceipts(
  storage: ExchangeReceiptStorage,
  storedValues: readonly unknown[],
): Promise<Record<string, string>> {
  const hrefs: Record<string, string> = {};
  const unique = [
    ...new Set(
      storedValues.filter((value): value is string => typeof value === 'string' && value.trim() !== ''),
    ),
  ];
  await Promise.all(
    unique.map(async (stored) => {
      const href = await openExchangeReceipt(storage, stored);
      if (href) hrefs[stored] = href;
    }),
  );
  return hrefs;
}
