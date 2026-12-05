/** Fields an admin needs while working one exchange request. */

const NAIRA_AMOUNT_KEYS = ['total_to_pay', 'naira_amount', 'total_naira'] as const;

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function finiteAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const numeric = value.trim().replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(numeric)) return null;
  const amount = Number(numeric);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * First usable Naira figure. Current submits write `total_to_pay` and
 * `naira_amount`. Older rows may only have `total_naira`. Zero and blank
 * values fall through to the next column.
 */
export function exchangeRequestNairaAmount(row: object | null | undefined): number | null {
  if (!row) return null;
  const record = row as Record<string, unknown>;
  for (const key of NAIRA_AMOUNT_KEYS) {
    const amount = finiteAmount(record[key]);
    if (amount != null && amount !== 0) return amount;
  }
  return null;
}

export function formatExchangeNairaAmount(amount: number | null): string {
  if (amount == null) return 'Not provided';
  return `₦${amount.toLocaleString('en-US')}`;
}

export type AdminNairaAssignment = {
  reference: string;
  userId: string;
  transactionKey: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  replaced: boolean;
};

/** True when this assignment row replaced an earlier company account. */
export function assignmentWasReplaced(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => item != null && String(item).trim() !== '');
  }
  if (typeof value !== 'string') return false;
  const inner = value.trim().replace(/^\{/, '').replace(/\}$/, '').trim();
  if (!inner) return false;
  return inner.split(',').some((part) => {
    const token = part.trim();
    return token !== '' && token.toLowerCase() !== 'null';
  });
}

export function readAdminNairaAssignment(row: unknown): AdminNairaAssignment | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const bankName = text(record.bank_name);
  const accountName = text(record.account_name);
  const accountNumber = text(record.account_number);
  if (!bankName || !accountName || !accountNumber) return null;
  return {
    reference: text(record.exchange_reference),
    userId: text(record.user_id),
    transactionKey: text(record.transaction_key),
    bankName,
    accountName,
    accountNumber,
    replaced: assignmentWasReplaced(record.previous_admin_bank_ids),
  };
}

export type AdminNairaAssignmentIndex = {
  byReference: Map<string, AdminNairaAssignment>;
  byTransaction: Map<string, AdminNairaAssignment>;
};

export function indexAdminNairaAssignments(rows: unknown): AdminNairaAssignmentIndex {
  const byReference = new Map<string, AdminNairaAssignment>();
  const byTransaction = new Map<string, AdminNairaAssignment>();
  if (!Array.isArray(rows)) return { byReference, byTransaction };
  rows.forEach((row) => {
    const assignment = readAdminNairaAssignment(row);
    if (!assignment) return;
    if (assignment.reference) byReference.set(assignment.reference, assignment);
    if (assignment.userId && assignment.transactionKey) {
      byTransaction.set(`${assignment.userId}:${assignment.transactionKey}`, assignment);
    }
  });
  return { byReference, byTransaction };
}

export function assignmentForRequest(
  request: { reference_number?: unknown; user_id?: unknown; transaction_key?: unknown } | null | undefined,
  index: AdminNairaAssignmentIndex,
): AdminNairaAssignment | null {
  if (!request) return null;
  const reference = text(request.reference_number);
  if (reference) {
    const byReference = index.byReference.get(reference);
    if (byReference) return byReference;
  }
  const userId = text(request.user_id);
  const transactionKey = text(request.transaction_key);
  if (!userId || !transactionKey) return null;
  return index.byTransaction.get(`${userId}:${transactionKey}`) ?? null;
}

const REFRESHED_KEYS = ['status', 'admin_note', 'completed_at', 'rmb_payment_proof'] as const;

/**
 * Apply the row returned by the status update. A field we just wrote is kept
 * when the returned row omits it, so the open modal shows the new note and time.
 */
export function mergeExchangeRequestUpdate<T extends Record<string, unknown>>(
  current: T,
  written: Record<string, unknown>,
  saved: Record<string, unknown> | null | undefined,
): T {
  const next: Record<string, unknown> = { ...current, ...written, ...(saved ?? {}) };
  REFRESHED_KEYS.forEach((key) => {
    const returned = saved?.[key];
    if (returned != null && returned !== '') {
      next[key] = returned;
      return;
    }
    if (written[key] != null && written[key] !== '') next[key] = written[key];
  });
  if (typeof current.reference_number === 'string' && current.reference_number) {
    next.reference_number = current.reference_number;
  }
  return next as T;
}

export const ASSIGNMENT_SELECT_WITH_REPLACED =
  'exchange_reference, user_id, transaction_key, bank_name, account_name, account_number, previous_admin_bank_ids';

export const ASSIGNMENT_SELECT_WITHOUT_REPLACED =
  'exchange_reference, user_id, transaction_key, bank_name, account_name, account_number';
