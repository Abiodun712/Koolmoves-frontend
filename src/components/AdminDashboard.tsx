import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  ASSIGNMENT_SELECT_WITHOUT_REPLACED,
  ASSIGNMENT_SELECT_WITH_REPLACED,
  assignmentForRequest,
  exchangeRequestNairaAmount,
  formatExchangeNairaAmount,
  indexAdminNairaAssignments,
  mergeExchangeRequestUpdate,
  type AdminNairaAssignment,
  type AdminNairaAssignmentIndex,
} from '../lib/exchangeAdminRequest';
import {
  EXCHANGE_RECEIPT_BUCKET,
  exchangeReceiptFileName,
  exchangeReceiptObjectPath,
  openExchangeReceipt,
  openExchangeReceipts,
} from '../lib/exchangeReceipts';
import {
  RATE_SAVE_IN_FLIGHT,
  RATE_SAVE_NOT_DELIVERED,
  RATE_SAVE_NOT_STARTED,
  RATE_SAVE_REFUSED,
  RATE_SAVE_SENT,
  parsePublishedExchangeRate,
  shouldPostSavedRate,
  unchangedRateSaveNotice,
} from '../lib/publishedExchangeRate';
import { rmbReceivingSearchText } from '../lib/rmbReceivingDetails';
import { supabase } from '../lib/supabaseClient';
import { telegramAdmin } from '../lib/telegramAdminClient';
import { AdminInsightLinks } from './AdminInsightLinks';
import { RmbReceivingDetails, RmbReceivingQrLink } from './RmbReceivingDetails';

type ExchangeRequestRow = Record<string, unknown>;

const emptyAssignments = (): AdminNairaAssignmentIndex => ({
  byReference: new Map(),
  byTransaction: new Map(),
});

function textField(row: ExchangeRequestRow, key: string, fallback = 'Not provided'): string {
  const value = row[key];
  if (typeof value === 'string' && value.trim()) return value.trim();
  return fallback;
}

function firstSavedRow(data: unknown): Record<string, unknown> | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  return row as Record<string, unknown>;
}

function formatCompletedAt(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Singapore',
  });
}

function ReceiptAnchor({
  stored,
  hrefs,
  label,
  testId,
  className,
  missingLabel,
}: {
  stored: unknown;
  hrefs: Record<string, string>;
  label: string;
  testId: string;
  className: string;
  missingLabel: string;
}) {
  if (typeof stored !== 'string' || !stored.trim()) {
    if (!missingLabel) return null;
    return <span className="text-gray-400">{missingLabel}</span>;
  }
  const href = hrefs[stored];
  if (!href) return <span className="text-gray-400">Receipt link unavailable</span>;
  return (
    <a href={href} target="_blank" rel="noreferrer" data-testid={testId} className={className}>
      {label}
    </a>
  );
}

function AssignedCompanyAccount({ assignment }: { assignment: AdminNairaAssignment | null }) {
  return (
    <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="assigned-naira-account">
      <span className="text-[10px] text-purple-400 block">Assigned company Naira account</span>
      {assignment ? (
        <div className="mt-1 space-y-1">
          <div>
            <span className="text-purple-300">Bank: </span>
            <span className="font-bold text-white">{assignment.bankName}</span>
          </div>
          <div>
            <span className="text-purple-300">Account name: </span>
            <span className="font-bold text-white">{assignment.accountName}</span>
          </div>
          <div>
            <span className="text-purple-300">Account number: </span>
            <span className="font-mono font-bold text-emerald-300">{assignment.accountNumber}</span>
          </div>
          <div data-testid="assigned-naira-replaced">
            <span className="text-purple-300">Replaced: </span>
            <span className="font-bold text-white">{assignment.replaced ? 'Yes' : 'No'}</span>
          </div>
        </div>
      ) : (
        <span className="font-bold text-white mt-0.5 block">No assigned company Naira account</span>
      )}
    </div>
  );
}

function RequestContact({ request }: { request: ExchangeRequestRow }) {
  return (
    <>
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="request-reference">
        <span className="text-[10px] text-purple-400 block">Transaction Reference</span>
        <span className="font-mono font-bold text-yellow-300 mt-0.5 block">
          {textField(request, 'reference_number', 'Not Provided')}
        </span>
      </div>
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="request-naira-amount">
        <span className="text-[10px] text-purple-400 block">Amount To Pay</span>
        <span className="font-bold text-emerald-300 text-lg mt-0.5 block">
          {formatExchangeNairaAmount(exchangeRequestNairaAmount(request))}
        </span>
      </div>
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="request-user-email">
        <span className="text-[10px] text-purple-400 block">User Email</span>
        <span className="font-bold text-cyan-300 mt-0.5 block">{textField(request, 'user_email')}</span>
      </div>
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="request-user-phone">
        <span className="text-[10px] text-purple-400 block">User Phone</span>
        <span className="font-bold text-cyan-300 mt-0.5 block">{textField(request, 'user_phone')}</span>
      </div>
      <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="request-km-id">
        <span className="text-[10px] text-purple-400 block">KoolMovez User ID</span>
        <span className="font-mono font-bold text-pink-300 mt-0.5 block">{textField(request, 'km_id', 'Not Generated')}</span>
      </div>
    </>
  );
}

export default function AdminDashboard() {
  const [requests, setRequests] = useState<ExchangeRequestRow[]>([]);
  const [assignments, setAssignments] = useState<AdminNairaAssignmentIndex>(emptyAssignments);
  const [receiptHrefs, setReceiptHrefs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [rejectModal, setRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectRequest, setRejectRequest] = useState<ExchangeRequestRow | null>(null);
  const [platformStatus, setPlatformStatus] = useState('active');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [exchangeRate, setExchangeRate] = useState('');
  const [exchangeRateLoaded, setExchangeRateLoaded] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const savingRateRef = useRef(false);
  const [uploadingRmbProof, setUploadingRmbProof] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ExchangeRequestRow | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<ExchangeRequestRow | null>(null);
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const saveExchangeRate = async () => {
    if (savingRateRef.current) return;
    const previousRate = exchangeRateLoaded;
    const nextRate = exchangeRate.trim();
    if (parsePublishedExchangeRate(nextRate).status !== 'ready') {
      alert(RATE_SAVE_REFUSED);
      return;
    }
    savingRateRef.current = true;
    setSavingRate(true);
    let saved = false;
    try {
      const { error } = await supabase.from('site_settings').upsert(
        {
          key: 'exchange_rate',
          value: nextRate,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' },
      );
      if (error) throw error;
      saved = true;
      setExchangeRate(nextRate);
      setExchangeRateLoaded(nextRate);
      if (!shouldPostSavedRate(previousRate, nextRate)) {
        alert(unchangedRateSaveNotice(nextRate));
        return;
      }
      const result = await telegramAdmin<{
        broadcasts?: Array<{ status?: string; delivered?: boolean; lastError?: string | null }>;
        inFlight?: boolean;
        error?: string;
      }>({ op: 'publish-saved-rate', previous: previousRate });
      const broadcast = result.body.broadcasts?.[0];
      if (result.body.inFlight && !broadcast) {
        alert(RATE_SAVE_IN_FLIGHT);
      } else if (result.status >= 400 || !broadcast) {
        alert(RATE_SAVE_NOT_STARTED);
      } else if (broadcast.delivered && broadcast.status === 'sent' && broadcast.lastError !== 'marked_by_admin') {
        alert(RATE_SAVE_SENT);
      } else {
        alert(RATE_SAVE_NOT_DELIVERED);
      }
    } catch (error) {
      console.error(error);
      alert(saved ? RATE_SAVE_NOT_STARTED : 'Failed to update exchange rate.');
    } finally {
      savingRateRef.current = false;
      setSavingRate(false);
    }
  };

  const fetchAdminData = async () => {
    setLoading(true);
    const { data: reqData, error: reqError } = await supabase
      .from('exchange_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (!reqError && Array.isArray(reqData)) {
      const nextRequests = reqData as ExchangeRequestRow[];
      setRequests(nextRequests);
      const storedReceipts = nextRequests.flatMap((row) => [row.receipts, row.rmb_payment_proof]);
      setReceiptHrefs(await openExchangeReceipts(supabase.storage, storedReceipts));
    }

    const withReplaced = await supabase
      .from('exchange_naira_assignments')
      .select(ASSIGNMENT_SELECT_WITH_REPLACED);
    const assignmentRows = withReplaced.error
      ? await supabase.from('exchange_naira_assignments').select(ASSIGNMENT_SELECT_WITHOUT_REPLACED)
      : withReplaced;
    setAssignments(
      assignmentRows.error ? emptyAssignments() : indexAdminNairaAssignments(assignmentRows.data),
    );

    const { data: settingsData, error: settingsError } = await supabase
      .from('site_settings')
      .select('*')
      .eq('key', 'platform_status')
      .single();
    if (!settingsError && settingsData) setPlatformStatus(settingsData.value || 'active');

    const { data: rateData } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'exchange_rate')
      .single();
    if (rateData) {
      setExchangeRate(String(rateData.value ?? ''));
      setExchangeRateLoaded(String(rateData.value ?? ''));
    }
    setLoading(false);
  };

  useEffect(() => {
    // Load the exchange queue once when this screen opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchAdminData();
  }, []);

  const handleTogglePlatformStatus = async (newStatus: string) => {
    setUpdatingStatus(true);
    const { error } = await supabase.from('site_settings').upsert(
      [{ key: 'platform_status', value: newStatus, updated_at: new Date().toISOString() }],
      { onConflict: 'key' },
    );
    if (!error) {
      setPlatformStatus(newStatus);
    } else {
      const { error: updateError } = await supabase
        .from('site_settings')
        .update({ value: newStatus })
        .eq('key', 'platform_status');
      if (!updateError) setPlatformStatus(newStatus);
      else alert('Failed to update platform status. Please check your Supabase site_settings table.');
    }
    setUpdatingStatus(false);
  };

  const rememberSavedRequest = (referenceNumber: string, next: ExchangeRequestRow) => {
    setRequests((current) =>
      current.map((row) => (row.reference_number === referenceNumber ? next : row)),
    );
    setSelectedRequest((prev) => (prev && prev.reference_number === referenceNumber ? next : prev));
    setSelectedProfile((prev) => (prev && prev.reference_number === referenceNumber ? next : prev));
  };

  const updateStatus = async (referenceNumber: string, newStatus: string, adminNote = '') => {
    const written: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'completed') written.completed_at = new Date().toISOString();
    if (newStatus === 'rejected') written.admin_note = adminNote;

    const { data, error } = await supabase
      .from('exchange_requests')
      .update(written)
      .eq('reference_number', referenceNumber)
      .select();

    const saved = firstSavedRow(data);
    if (error || !saved) {
      alert('Failed to update status. No matching request found.');
      return;
    }

    const current = requests.find((row) => row.reference_number === referenceNumber) ?? { reference_number: referenceNumber };
    rememberSavedRequest(referenceNumber, mergeExchangeRequestUpdate(current, written, saved));
  };

  const handleAdminReceiptUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    referenceNumber: string,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const current = requests.find((row) => row.reference_number === referenceNumber) ?? selectedRequest;
    const owner = typeof current?.user_id === 'string' && current.user_id.trim() ? current.user_id.trim() : 'admin';
    const path = exchangeReceiptObjectPath(owner, 'rmb', exchangeReceiptFileName(file.name));
    if (!path) {
      alert('Could not store that receipt.');
      return;
    }

    setUploadingRmbProof(true);
    try {
      const { error: uploadError } = await supabase.storage
        .from(EXCHANGE_RECEIPT_BUCKET)
        .upload(path, file, { upsert: false });
      if (uploadError) {
        alert(`Upload failed: ${uploadError.message}`);
        return;
      }

      const written = {
        rmb_payment_proof: path,
        status: 'completed',
        completed_at: new Date().toISOString(),
      };
      const { data, error } = await supabase
        .from('exchange_requests')
        .update(written)
        .eq('reference_number', referenceNumber)
        .select();
      const saved = firstSavedRow(data);
      if (error || !saved) {
        alert('Failed to update request status.');
        return;
      }

      const next = mergeExchangeRequestUpdate(current ?? { reference_number: referenceNumber }, written, saved);
      rememberSavedRequest(referenceNumber, next);
      const storedProof = typeof next.rmb_payment_proof === 'string' ? next.rmb_payment_proof : path;
      const href = await openExchangeReceipt(supabase.storage, storedProof);
      if (href) setReceiptHrefs((links) => ({ ...links, [storedProof]: href }));
      alert('Payment receipt uploaded — request marked as completed!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      alert(`Error: ${message}`);
    } finally {
      setUploadingRmbProof(false);
    }
  };

  const filteredRequests = requests.filter((req) => {
    const status = typeof req.status === 'string' ? req.status : '';
    const matchesStatus = filterStatus === 'all' || status.toLowerCase() === filterStatus.toLowerCase();
    const needle = searchTerm.toLowerCase();
    const reference = typeof req.reference_number === 'string' ? req.reference_number : '';
    const matchesSearch = !needle
      || reference.toLowerCase().includes(needle)
      || rmbReceivingSearchText(req).toLowerCase().includes(needle);
    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: unknown) => {
    const value = typeof status === 'string' ? status.toLowerCase() : '';
    switch (value) {
      case 'completed':
        return <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full text-xs font-semibold">Completed</span>;
      case 'processing':
        return <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-2.5 py-1 rounded-full text-xs font-semibold">Processing</span>;
      case 'rejected':
        return <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2.5 py-1 rounded-full text-xs font-semibold">Rejected</span>;
      default:
        return <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full text-xs font-semibold">Pending</span>;
    }
  };

  const profileAssignment = assignmentForRequest(selectedProfile, assignments);
  const processAssignment = assignmentForRequest(selectedRequest, assignments);
  const processCompletedAt = selectedRequest ? formatCompletedAt(selectedRequest.completed_at) : null;

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 min-h-screen text-white rounded-3xl shadow-2xl border border-purple-500/30 my-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-purple-800/60 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-400 bg-clip-text text-transparent">
            Koolmovez Admin Dashboard
          </h1>
          <p className="text-xs md:text-sm text-purple-200 mt-1">Manage exchange requests, review user profiles, and control online availability status.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/admin/banks" className="bg-emerald-800/65 hover:bg-emerald-700 text-emerald-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-emerald-500/30 shadow">
            Naira Accounts
          </Link>
          <Link to="/admin/shipping-requests" className="bg-amber-800/65 hover:bg-amber-700 text-amber-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-amber-500/30 shadow">
            Shipping Requests
          </Link>
          <Link to="/admin/air-freight" className="bg-cyan-800/65 hover:bg-cyan-700 text-cyan-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-cyan-500/30 shadow">
            Air Freight
          </Link>
          <Link to="/admin/sea-freight" className="bg-sky-800/65 hover:bg-sky-700 text-sky-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-sky-500/30 shadow">
            Sea Freight
          </Link>
          <Link to="/admin/telegram" className="bg-emerald-800/65 hover:bg-emerald-700 text-emerald-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-emerald-500/30 shadow">
            Telegram
          </Link>
          <AdminInsightLinks />
          <button type="button" onClick={() => void fetchAdminData()} className="bg-purple-800/65 hover:bg-purple-700 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-purple-500/30 shadow">
            Refresh Data
          </button>
          <button type="button" onClick={() => void handleLogout()} className="bg-rose-700/80 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-rose-500/30 shadow">
            Log Out
          </button>
        </div>
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 shadow-xl">
        <div className="text-xs uppercase tracking-wider text-purple-300 font-bold">Current Exchange Rate</div>
        <div className="mt-3 flex items-center gap-3">
          <input
            type="number"
            value={exchangeRate}
            onChange={(event) => setExchangeRate(event.target.value)}
            className="p-2 w-40 rounded-lg bg-slate-800 text-white border border-purple-500 focus:outline-none"
            placeholder="Enter rate"
          />
          <button
            type="button"
            onClick={() => void saveExchangeRate()}
            disabled={savingRate}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50"
          >
            {savingRate ? 'Saving...' : 'Save Rate'}
          </button>
        </div>
        <p className="text-xs text-purple-200 mt-3">
          Saving a different rate updates the website and posts that rate to the Telegram channel immediately. Each change is posted, including several times in one day. Saving the same rate again does not post. A blank, zero, or other value that is not a positive rate is not saved.
        </p>
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 shadow-xl flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="space-y-1 text-center md:text-left">
          <div className="text-xs uppercase tracking-wider text-purple-300 font-bold">Platform Availability Status Controller</div>
          <div className="flex items-center justify-center md:justify-start gap-2 pt-1">
            {platformStatus === 'active' ? (
              <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1 rounded-full text-xs font-bold">
                Admin Online (Processing Payments Normally)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 px-3 py-1 rounded-full text-xs font-bold">
                Admin Currently Offline (Delayed Verification Mode)
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={updatingStatus}
            onClick={() => void handleTogglePlatformStatus('active')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow ${platformStatus === 'active' ? 'bg-emerald-600 text-white ring-2 ring-emerald-400' : 'bg-slate-950 text-slate-400 hover:bg-slate-800'}`}
          >
            Set Active
          </button>
          <button
            type="button"
            disabled={updatingStatus}
            onClick={() => void handleTogglePlatformStatus('inactive')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow ${platformStatus === 'inactive' ? 'bg-rose-600 text-white ring-2 ring-rose-400' : 'bg-slate-950 text-slate-400 hover:bg-slate-800'}`}
          >
            Set Not Active
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-900/80 p-4 rounded-2xl border border-purple-500/30">
        <input
          type="text"
          placeholder="Search by ref, method, or account"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          className="w-full md:w-80 p-2.5 bg-slate-950 border border-purple-500/40 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
        />
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {['all', 'pending', 'processing', 'completed', 'rejected'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all border ${filterStatus === status ? 'bg-purple-700 text-cyan-200 border-cyan-400/50 shadow' : 'bg-slate-950 text-purple-300 border-purple-900/50 hover:bg-purple-950'}`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-slate-900/80 rounded-2xl border border-purple-500/30 overflow-hidden shadow-xl">
        <div className="p-4 bg-slate-950/60 border-b border-purple-800/40 font-bold text-xs uppercase tracking-wider text-purple-300 flex justify-between items-center">
          <span>Incoming Exchange Requests</span>
          <span className="text-cyan-300 font-mono text-[11px]">{filteredRequests.length} Records</span>
        </div>
        {loading ? (
          <div className="p-16 text-center text-purple-300 animate-pulse text-sm">Loading admin requests...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-16 text-center text-purple-400 text-sm">No exchange requests found.</div>
        ) : (
          <div className="divide-y divide-purple-900/40 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/40 text-[11px] text-purple-400 uppercase">
                  <th className="p-4">Reference</th>
                  <th className="p-4">Amounts</th>
                  <th className="p-4">User Profile</th>
                  <th className="p-4">Destination</th>
                  <th className="p-4">Proofs</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-900/30 text-xs">
                {filteredRequests.map((req) => {
                  const reference = typeof req.reference_number === 'string' ? req.reference_number : '';
                  const createdAt = typeof req.created_at === 'string' ? req.created_at : '';
                  const status = typeof req.status === 'string' ? req.status : '';
                  return (
                    <tr key={String(req.id || reference)} className="hover:bg-slate-950/50 transition-all">
                      <td className="p-4 font-mono font-bold text-cyan-300">
                        {reference}
                        <span className="block text-[10px] text-purple-400 font-normal">
                          {createdAt ? new Date(createdAt).toLocaleDateString() : ''}
                        </span>
                      </td>
                      <td className="p-4 font-semibold">
                        <span className="text-white">¥{Number(req.rmb_amount || 0).toLocaleString()}</span>
                        <span className="block text-emerald-300">{formatExchangeNairaAmount(exchangeRequestNairaAmount(req))}</span>
                        {req.exchange_rate_used != null && req.exchange_rate_used !== '' && (
                          <span className="block text-cyan-300 text-[10px] mt-1">
                            Rate: ₦{Number(req.exchange_rate_used).toLocaleString()} / RMB
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(req)}
                          className="bg-indigo-950 border border-indigo-500/40 text-cyan-300 hover:bg-indigo-900 px-3 py-1.5 rounded-xl font-medium transition-all shadow"
                        >
                          View Profile
                        </button>
                      </td>
                      <td className="p-4">
                        <RmbReceivingDetails request={req} variant="table" />
                      </td>
                      <td className="p-4 space-x-2">
                        <ReceiptAnchor
                          stored={req.receipts}
                          hrefs={receiptHrefs}
                          label="Naira Proof"
                          testId="table-naira-proof"
                          className="text-cyan-300 underline text-[11px]"
                          missingLabel=""
                        />
                        <RmbReceivingQrLink request={req} className="text-pink-300 underline text-[11px]" />
                      </td>
                      <td className="p-4">{getStatusBadge(status)}</td>
                      <td className="p-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedRequest(req)}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 rounded-lg font-semibold text-[11px] shadow transition-all"
                        >
                          Process
                        </button>
                        <button
                          type="button"
                          disabled={status === 'completed' || status === 'rejected'}
                          onClick={() => {
                            setRejectRequest(req);
                            setRejectModal(true);
                          }}
                          className="bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-3 py-1 rounded-lg font-semibold text-[11px] shadow transition-all"
                        >
                          Reject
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

      {selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4" data-testid="profile-modal">
          <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-purple-800/60 pb-3">
              <h3 className="text-base font-bold text-cyan-300">Attached User Profile</h3>
              <button type="button" onClick={() => setSelectedProfile(null)} className="text-purple-400 hover:text-white font-bold text-lg">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
                <span className="text-[10px] text-purple-400 block">Account Holder / Name</span>
                <span className="font-bold text-white text-sm mt-0.5 block">
                  {textField(selectedProfile, 'account_name', '') || textField(selectedProfile, 'full_name')}
                </span>
              </div>
              <RequestContact request={selectedProfile} />
              <AssignedCompanyAccount assignment={profileAssignment} />
              <RmbReceivingDetails request={selectedProfile} variant="panel" />
            </div>
            <button type="button" onClick={() => setSelectedProfile(null)} className="w-full py-2.5 bg-purple-700 hover:bg-purple-600 text-white font-bold rounded-xl text-xs shadow transition-all">
              Close Profile
            </button>
          </div>
        </div>
      )}

      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" data-testid="process-modal">
          <div className="bg-slate-900 border border-purple-500/40 rounded-3xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center border-b border-purple-800/50 pb-3 mb-5">
              <h2 className="text-lg font-bold text-cyan-300">Process Exchange Request</h2>
              <button type="button" onClick={() => setSelectedRequest(null)} className="text-purple-400 hover:text-white text-xl">✕</button>
            </div>
            <div className="space-y-3 text-sm">
              <RequestContact request={selectedRequest} />
              <AssignedCompanyAccount assignment={processAssignment} />
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
                <span className="text-xs text-purple-400 block">RMB Amount</span>
                <span className="font-bold text-cyan-300 text-lg">¥{Number(selectedRequest.rmb_amount || 0).toLocaleString()}</span>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
                <span className="text-xs text-purple-400 block">Exchange Rate</span>
                <span className="font-bold text-white">₦{Number(selectedRequest.exchange_rate_used || 0).toLocaleString()} / RMB</span>
              </div>
              <RmbReceivingDetails request={selectedRequest} variant="panel" />
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
                <span className="text-xs text-purple-400 block">Status</span>
                {getStatusBadge(selectedRequest.status)}
              </div>
              {processCompletedAt && (
                <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50" data-testid="process-completed-at">
                  <span className="text-xs text-purple-400 block">Completed At</span>
                  <span className="font-bold text-white">{processCompletedAt}</span>
                </div>
              )}
              {selectedRequest.status === 'rejected' && typeof selectedRequest.admin_note === 'string' && selectedRequest.admin_note && (
                <div className="p-3 bg-slate-950 rounded-xl border border-red-900/50" data-testid="process-admin-note">
                  <span className="text-xs text-red-400 block">Rejection Reason</span>
                  <span className="font-bold text-white">{selectedRequest.admin_note}</span>
                </div>
              )}
              <div className="p-3 bg-slate-950 rounded-xl border border-purple-900/50">
                <span className="text-xs text-purple-400 block mb-1">Payment Receipt</span>
                <ReceiptAnchor
                  stored={selectedRequest.receipts}
                  hrefs={receiptHrefs}
                  label="View Receipt"
                  testId="process-naira-proof"
                  className="text-cyan-300 underline font-semibold"
                  missingLabel="No receipt uploaded"
                />
              </div>
              {selectedRequest.status === 'processing' && (
                <div className="p-3 bg-slate-950 rounded-xl border border-emerald-900/50 space-y-2">
                  <span className="text-xs text-emerald-400 block">Upload RMB Payment Receipt to Mark as Completed</span>
                  <input
                    type="file"
                    accept="image/*"
                    data-testid="rmb-proof-upload"
                    onChange={(event) => void handleAdminReceiptUpload(event, String(selectedRequest.reference_number ?? ''))}
                    className="w-full p-2 bg-white border border-slate-700 rounded-lg text-xs text-slate-900 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-700 file:text-white hover:file:bg-emerald-600"
                  />
                  {uploadingRmbProof && <p className="text-[11px] text-cyan-300 font-semibold">Uploading receipt...</p>}
                </div>
              )}
              {selectedRequest.status === 'completed' && selectedRequest.rmb_payment_proof ? (
                <div className="p-3 bg-slate-950 rounded-xl border border-emerald-900/50">
                  <span className="text-xs text-emerald-400 block mb-1">RMB Payment Receipt (Admin Upload)</span>
                  <ReceiptAnchor
                    stored={selectedRequest.rmb_payment_proof}
                    hrefs={receiptHrefs}
                    label="View Uploaded Receipt"
                    testId="process-rmb-proof"
                    className="text-emerald-300 underline font-semibold"
                    missingLabel="Receipt link unavailable"
                  />
                </div>
              ) : null}
            </div>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                disabled={selectedRequest.status !== 'pending'}
                onClick={() => void updateStatus(String(selectedRequest.reference_number ?? ''), 'processing')}
                className={`flex-1 py-2 rounded-xl font-bold text-sm ${selectedRequest.status !== 'pending' ? 'bg-gray-600 text-gray-300 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-500 text-white'}`}
              >
                {selectedRequest.status === 'pending'
                  ? 'Mark as Processing'
                  : selectedRequest.status === 'processing'
                    ? 'Processing'
                    : selectedRequest.status === 'completed'
                      ? 'Completed'
                      : 'Rejected'}
              </button>
              <button
                type="button"
                disabled={selectedRequest.status === 'completed' || selectedRequest.status === 'rejected'}
                onClick={() => {
                  setRejectRequest(selectedRequest);
                  setRejectModal(true);
                }}
                className={`flex-1 py-2 rounded-xl font-bold text-sm ${selectedRequest.status === 'completed' || selectedRequest.status === 'rejected' ? 'bg-gray-600 text-gray-300 cursor-not-allowed' : 'bg-rose-600 hover:bg-rose-500 text-white'}`}
              >
                {selectedRequest.status === 'completed' ? 'Completed' : selectedRequest.status === 'rejected' ? 'Rejected' : 'Reject'}
              </button>
            </div>
            <button type="button" onClick={() => setSelectedRequest(null)} className="w-full mt-3 bg-slate-700 hover:bg-slate-600 text-white py-2 rounded-xl font-bold text-sm">
              Close
            </button>
          </div>
        </div>
      )}

      {rejectModal && rejectRequest && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" data-testid="reject-modal">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-rose-300 mb-4">Reject Exchange Request</h2>
            <textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full bg-slate-950 border border-purple-700 rounded-xl p-3 text-white h-28"
            />
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => {
                  const reference = typeof rejectRequest.reference_number === 'string' ? rejectRequest.reference_number : '';
                  void updateStatus(reference, 'rejected', rejectReason);
                  setRejectModal(false);
                  setRejectReason('');
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white py-2 rounded-xl font-bold"
              >
                Confirm Reject
              </button>
              <button type="button" onClick={() => setRejectModal(false)} className="flex-1 bg-slate-700 text-white py-2 rounded-xl font-bold">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
