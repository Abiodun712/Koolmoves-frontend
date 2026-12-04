import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ADMIN_BANKS_TABLE,
  adminBankDraft,
  nextAdminBankStatus,
  readAdminBank,
  type AdminBankAccount,
  type AdminBankStatus,
} from '../lib/adminBanks';
import { supabase } from '../lib/supabaseClient';

const emptyForm = {
  bankName: '',
  accountName: '',
  accountNumber: '',
  status: 'active' as AdminBankStatus,
};

export default function AdminBanks() {
  const [accounts, setAccounts] = useState<AdminBankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  async function loadAccounts() {
    setLoading(true);
    setError(null);
    const { data, error: loadError } = await supabase
      .from(ADMIN_BANKS_TABLE)
      .select('id, bank_name, account_name, account_number, status')
      .order('id', { ascending: true });
    if (loadError) {
      setAccounts([]);
      setError(loadError.message || 'Could not load company Naira accounts.');
      setLoading(false);
      return;
    }
    setAccounts(
      (Array.isArray(data) ? data : [])
        .map(readAdminBank)
        .filter((row): row is AdminBankAccount => row != null),
    );
    setLoading(false);
  }

  useEffect(() => {
    // Load the company account pool once when this screen opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAccounts();
  }, []);

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function beginEdit(account: AdminBankAccount) {
    setEditingId(account.id);
    setForm({
      bankName: account.bankName,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      status: account.status,
    });
    setNotice(null);
    setError(null);
  }

  async function saveAccount(event: React.FormEvent) {
    event.preventDefault();
    const draft = adminBankDraft(form);
    if (!draft.ok) {
      setError(draft.message);
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    const write = editingId
      ? supabase.from(ADMIN_BANKS_TABLE).update(draft.row).eq('id', editingId)
      : supabase.from(ADMIN_BANKS_TABLE).insert(draft.row);
    const { error: saveError } = await write;
    setSaving(false);
    if (saveError) {
      setError(saveError.message || 'Could not save that account.');
      return;
    }
    setNotice(editingId ? 'Company Naira account updated.' : 'Company Naira account added.');
    resetForm();
    await loadAccounts();
  }

  async function setStatus(account: AdminBankAccount, status: AdminBankStatus) {
    setError(null);
    setNotice(null);
    const { error: updateError } = await supabase
      .from(ADMIN_BANKS_TABLE)
      .update({ status })
      .eq('id', account.id);
    if (updateError) {
      setError(updateError.message || 'Could not change that account status.');
      return;
    }
    setNotice(status === 'active' ? 'Account set to active.' : 'Account set to inactive.');
    await loadAccounts();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-8 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 min-h-screen text-white rounded-3xl shadow-2xl border border-purple-500/30 my-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-purple-800/60">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-cyan-200">Company Naira accounts</h1>
          <p className="text-xs md:text-sm text-purple-200 mt-1">
            This is the live pool in admin_banks. Customers still see only the one account assigned to their exchange.
          </p>
        </div>
        <Link
          to="/admin"
          className="bg-purple-800/65 hover:bg-purple-700 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold border border-purple-500/30"
        >
          Back to exchange admin
        </Link>
      </div>

      <form onSubmit={saveAccount} className="p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 space-y-3">
        <h2 className="text-sm font-bold text-purple-200">{editingId ? 'Edit account' : 'Add account'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs text-purple-300 space-y-1 block">
            Bank name
            <input
              value={form.bankName}
              onChange={(event) => setForm((current) => ({ ...current, bankName: event.target.value }))}
              className="w-full p-2 rounded-lg bg-slate-800 text-white border border-purple-500"
              data-testid="admin-bank-name"
            />
          </label>
          <label className="text-xs text-purple-300 space-y-1 block">
            Account name
            <input
              value={form.accountName}
              onChange={(event) => setForm((current) => ({ ...current, accountName: event.target.value }))}
              className="w-full p-2 rounded-lg bg-slate-800 text-white border border-purple-500"
              data-testid="admin-bank-account-name"
            />
          </label>
          <label className="text-xs text-purple-300 space-y-1 block">
            Account number
            <input
              value={form.accountNumber}
              onChange={(event) => setForm((current) => ({ ...current, accountNumber: event.target.value }))}
              className="w-full p-2 rounded-lg bg-slate-800 text-white border border-purple-500"
              data-testid="admin-bank-account-number"
            />
          </label>
          <label className="text-xs text-purple-300 space-y-1 block">
            Status
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({ ...current, status: event.target.value === 'inactive' ? 'inactive' : 'active' }))
              }
              className="w-full p-2 rounded-lg bg-slate-800 text-white border border-purple-500"
              data-testid="admin-bank-status"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-semibold"
          >
            {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add account'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-xs font-semibold"
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      {notice && <p className="text-sm text-emerald-300" data-testid="admin-banks-notice">{notice}</p>}
      {error && <p className="text-sm text-rose-300" role="alert" data-testid="admin-banks-error">{error}</p>}

      <div className="bg-slate-900/80 rounded-2xl border border-purple-500/30 overflow-hidden">
        <div className="p-4 border-b border-purple-800/40 text-xs uppercase tracking-wider text-purple-300 font-bold">
          Pool ({accounts.length})
        </div>
        {loading ? (
          <p className="p-8 text-sm text-purple-300">Loading company Naira accounts...</p>
        ) : accounts.length === 0 ? (
          <p className="p-8 text-sm text-purple-300">No company Naira accounts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-purple-400 uppercase">
                  <th className="p-4">Bank</th>
                  <th className="p-4">Account name</th>
                  <th className="p-4">Account number</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  const nextStatus = nextAdminBankStatus(account.status);
                  return (
                    <tr key={account.id} className="border-t border-purple-900/40" data-testid={`admin-bank-row-${account.id}`}>
                      <td className="p-4 font-semibold">{account.bankName}</td>
                      <td className="p-4">{account.accountName}</td>
                      <td className="p-4 font-mono">{account.accountNumber}</td>
                      <td className="p-4 capitalize">{account.status}</td>
                      <td className="p-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => beginEdit(account)}
                          className="bg-indigo-700 hover:bg-indigo-600 text-white px-3 py-1 rounded-lg font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void setStatus(account, nextStatus)}
                          className="bg-slate-700 hover:bg-slate-600 text-white px-3 py-1 rounded-lg font-semibold"
                        >
                          {nextStatus === 'active' ? 'Set active' : 'Set inactive'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
