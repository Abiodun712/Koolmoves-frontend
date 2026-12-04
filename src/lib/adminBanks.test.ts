import { describe, expect, it } from 'vitest';
import { adminBankDraft, nextAdminBankStatus, readAdminBank } from './adminBanks';

describe('admin bank pool', () => {
  it('reads an admin_banks row and only accepts active or inactive', () => {
    expect(readAdminBank({
      id: 4,
      bank_name: ' GTBank ',
      account_name: ' KoolMovez ',
      account_number: '0123456789',
      status: 'Active',
    })).toEqual({
      id: '4',
      bankName: 'GTBank',
      accountName: 'KoolMovez',
      accountNumber: '0123456789',
      status: 'active',
    });
    expect(readAdminBank({ id: 1, bank_name: 'A', account_name: 'B', account_number: '1', status: 'hidden' })).toBeNull();
  });

  it('refuses an incomplete draft and switches status without deleting the row', () => {
    expect(adminBankDraft({ bankName: ' ', accountName: 'Name', accountNumber: '1', status: 'active' })).toEqual({
      ok: false,
      message: 'Bank name, account name, and account number are required.',
    });
    expect(adminBankDraft({
      bankName: 'GTBank',
      accountName: 'KoolMovez',
      accountNumber: '0123456789',
      status: 'inactive',
    })).toEqual({
      ok: true,
      row: {
        bank_name: 'GTBank',
        account_name: 'KoolMovez',
        account_number: '0123456789',
        status: 'inactive',
      },
    });
    expect(nextAdminBankStatus('active')).toBe('inactive');
    expect(nextAdminBankStatus('inactive')).toBe('active');
  });
});
