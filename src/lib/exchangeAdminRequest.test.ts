import { describe, expect, it } from 'vitest';
import {
  assignmentForRequest,
  assignmentWasReplaced,
  exchangeRequestNairaAmount,
  formatExchangeNairaAmount,
  indexAdminNairaAssignments,
  mergeExchangeRequestUpdate,
} from './exchangeAdminRequest';

describe('exchangeRequestNairaAmount', () => {
  it('prefers total_to_pay, then naira_amount, then total_naira', () => {
    expect(exchangeRequestNairaAmount({ total_to_pay: 2000, naira_amount: 1, total_naira: 9 })).toBe(2000);
    expect(exchangeRequestNairaAmount({ total_to_pay: null, naira_amount: 1500, total_naira: 9 })).toBe(1500);
    expect(exchangeRequestNairaAmount({ total_naira: '1,200' })).toBe(1200);
    expect(exchangeRequestNairaAmount({ total_to_pay: 0, naira_amount: '', total_naira: 80 })).toBe(80);
    expect(exchangeRequestNairaAmount({})).toBeNull();
    expect(formatExchangeNairaAmount(null)).toBe('Not provided');
    expect(formatExchangeNairaAmount(1500)).toBe('₦1,500');
  });
});

describe('admin Naira assignment display', () => {
  const rows = [
    {
      exchange_reference: 'KMX-100001',
      user_id: 'user-9',
      transaction_key: '11111111-1111-4111-8111-111111111111',
      bank_name: 'GTBank',
      account_name: 'KoolMovez Collections',
      account_number: '0123456789',
      previous_admin_bank_ids: [4],
    },
    {
      exchange_reference: '',
      user_id: 'user-8',
      transaction_key: '22222222-2222-4222-8222-222222222222',
      bank_name: 'Access',
      account_name: 'KoolMovez Sea',
      account_number: '9988776655',
      previous_admin_bank_ids: '{}',
    },
  ];

  it('shows whether the stored account replaced an earlier one', () => {
    expect(assignmentWasReplaced([4])).toBe(true);
    expect(assignmentWasReplaced([])).toBe(false);
    expect(assignmentWasReplaced('{7,8}')).toBe(true);
    expect(assignmentWasReplaced('{}')).toBe(false);
    const index = indexAdminNairaAssignments(rows);
    const replaced = assignmentForRequest({ reference_number: 'KMX-100001' }, index);
    expect(replaced).toMatchObject({
      bankName: 'GTBank',
      accountName: 'KoolMovez Collections',
      accountNumber: '0123456789',
      replaced: true,
    });
    const byTransaction = assignmentForRequest(
      { user_id: 'user-8', transaction_key: '22222222-2222-4222-8222-222222222222' },
      index,
    );
    expect(byTransaction?.replaced).toBe(false);
    expect(byTransaction?.accountNumber).toBe('9988776655');
  });
});

describe('mergeExchangeRequestUpdate', () => {
  it('keeps the saved note and completion time on the open row', () => {
    const current = {
      reference_number: 'KMX-1',
      status: 'pending',
      admin_note: null as string | null,
      completed_at: null as string | null,
      rmb_payment_proof: null as string | null,
    };
    const rejected = mergeExchangeRequestUpdate(
      current,
      { status: 'rejected', admin_note: 'Wrong account' },
      { status: 'rejected', admin_note: 'Wrong account', completed_at: null },
    );
    expect(rejected.admin_note).toBe('Wrong account');
    expect(rejected.status).toBe('rejected');
    expect(rejected.reference_number).toBe('KMX-1');

    const completed = mergeExchangeRequestUpdate(
      current,
      { status: 'completed', completed_at: '2026-12-04T08:00:00.000Z', rmb_payment_proof: 'user-9/rmb/proof.png' },
      { status: 'completed' },
    );
    expect(completed.completed_at).toBe('2026-12-04T08:00:00.000Z');
    expect(completed.rmb_payment_proof).toBe('user-9/rmb/proof.png');
  });
});
