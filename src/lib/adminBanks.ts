/** Company Naira accounts in public.admin_banks. Customers never read this table. */

export const ADMIN_BANKS_TABLE = 'admin_banks';

export type AdminBankStatus = 'active' | 'inactive';

export type AdminBankAccount = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  status: AdminBankStatus;
};

export type AdminBankWrite = {
  bank_name: string;
  account_name: string;
  account_number: string;
  status: AdminBankStatus;
};

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

export function parseAdminBankStatus(value: unknown): AdminBankStatus | null {
  if (typeof value !== 'string') return null;
  const status = value.trim().toLowerCase();
  if (status === 'active' || status === 'inactive') return status;
  return null;
}

export function readAdminBank(row: unknown): AdminBankAccount | null {
  if (!row || typeof row !== 'object') return null;
  const record = row as Record<string, unknown>;
  const id = text(record.id);
  const bankName = text(record.bank_name);
  const accountName = text(record.account_name);
  const accountNumber = text(record.account_number);
  const status = parseAdminBankStatus(typeof record.status === 'string' ? record.status : '');
  if (!id || !bankName || !accountName || !accountNumber || !status) return null;
  return { id, bankName, accountName, accountNumber, status };
}

export function adminBankDraft(input: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  status: string;
}): { ok: true; row: AdminBankWrite } | { ok: false; message: string } {
  const bankName = input.bankName.trim();
  const accountName = input.accountName.trim();
  const accountNumber = input.accountNumber.trim();
  const status = parseAdminBankStatus(input.status);
  if (!bankName || !accountName || !accountNumber) {
    return { ok: false, message: 'Bank name, account name, and account number are required.' };
  }
  if (!status) return { ok: false, message: 'Status must be active or inactive.' };
  return {
    ok: true,
    row: {
      bank_name: bankName,
      account_name: accountName,
      account_number: accountNumber,
      status,
    },
  };
}

export function nextAdminBankStatus(status: AdminBankStatus): AdminBankStatus {
  return status === 'active' ? 'inactive' : 'active';
}
