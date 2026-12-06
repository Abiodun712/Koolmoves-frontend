import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { NairaAccountRequest } from './NairaAccountRequest';
import {
  ATTACH_EXCHANGE_NAIRA_ACCOUNT_RPC,
  EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY,
  parseStoredExchangeTransaction,
  readSingleNairaAccount,
  replaceExchangeNairaAccount,
  requestExchangeNairaAccount,
  serializeStoredExchangeTransaction,
  type NairaAccountPhase,
  type NairaAccountSwitchPhase,
  type NairaAccountView,
} from '../lib/exchangeNairaAccount';
import {
  EXCHANGE_SUBMIT_FIELD_ID,
  PAYMENT_PROOF_MISSING,
  checkExchangeSubmit,
  rmbReceivingPayload,
  type ExchangeSubmitIssue,
  type RmbReceiveMethod,
} from '../lib/exchangeSubmitRequirements';
import {
  EXCHANGE_RECEIPT_BUCKET,
  exchangeReceiptFileName,
  exchangeReceiptObjectPath,
  openExchangeReceipts,
} from '../lib/exchangeReceipts';
export default function UserDashboard() {
  const  [currentView, setCurrentView] = useState<string>( 'form');
const [userKmid, setUserKmId] = useState( '');
const [userProfile, setUserProfile] = useState<any>(null);
  const [rmbAmount, setRmbAmount] = useState<string>('');
  const [nairaTotal, setNairaTotal] = useState<number>(0);
  
  const [timeLeft, setTimeLeft] = useState<number>(600);
  const [isLocked, setIsLocked] = useState<boolean>(true);
  
const [nairaPhase, setNairaPhase] = useState<NairaAccountPhase>(() => {
  try {
    const stored = parseStoredExchangeTransaction(
      sessionStorage.getItem(EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY),
    );
    return stored?.revealed ? 'loading' : 'idle';
  } catch {
    return 'idle';
  }
});
  const [nairaAccount, setNairaAccount] = useState<NairaAccountView | null>(null);
  const [nairaSwitchPhase, setNairaSwitchPhase] = useState<NairaAccountSwitchPhase>('idle');
  const [assignedAccounts, setAssignedAccounts] = useState<Record<string, NairaAccountView>>({});
  const transactionKeyRef = useRef('');
  const replacingNairaRef = useRef(false);

  // Admin General System Status State
  const [systemStatus, setSystemStatus] = useState<{ is_online: boolean; notice: string; exchange_rate: number | null}>({
    is_online: true,
    notice: 'All exchange networks are operating smoothly.',
    exchange_rate: null
  });
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);

  const [paymentProof, setPaymentProof] = useState<string>('');
  const [uploadingPayment, setUploadingPayment] = useState<boolean>(false);

  const [receiveMethod, setReceiveMethod] = useState<RmbReceiveMethod | ''>('');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [alipayRecipientName, setAlipayRecipientName] = useState('');
  const [alipayAccount, setAlipayAccount] = useState('');
  const [alipayQr, setAlipayQr] = useState('');
  const [wechatRecipientName, setWechatRecipientName] = useState('');
  const [wechatId, setWechatId] = useState('');
  const [wechatQr, setWechatQr] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrUploadFor, setQrUploadFor] = useState<'alipay' | 'wechat' | ''>('');
  
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string; details?: string } | null>(null);
  const [submitIssues, setSubmitIssues] = useState<ExchangeSubmitIssue[]>([]);

  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [receiptHrefs, setReceiptHrefs] = useState<Record<string, string>>({});
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  const exchangeRate = systemStatus.exchange_rate; 

  useEffect(() => {
    if (timeLeft > 0 && isLocked) {
      const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0) {
      setIsLocked(false);
    }
  }, [timeLeft, isLocked]);

  useEffect(() => {
        fetchUserHistory();
    fetchSystemStatus();
    fetchUserProfile();

  }, []);

  const fetchUserProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (!error && data) {
      setUserProfile(data);
      setUserKmId(data.km_id || '');
    }
  };

  useEffect(() => {
    const stored = parseStoredExchangeTransaction(
      sessionStorage.getItem(EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY),
    );
    const transactionKey = stored?.transactionKey ?? crypto.randomUUID();
    transactionKeyRef.current = transactionKey;
    const revealed = stored?.transactionKey === transactionKey && stored.revealed === true;
    if (!revealed) {
      sessionStorage.setItem(
        EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY,
        serializeStoredExchangeTransaction({ transactionKey, revealed: false }),
      );
      return;
    }

    let cancelled = false;
    void requestExchangeNairaAccount((name, args) => supabase.rpc(name, args), transactionKey).then((outcome) => {
      if (cancelled) return;
      if (outcome.status === 'ready') {
        setNairaAccount(outcome.account);
        setNairaPhase('ready');
        setSubmitIssues((current) => current.filter((issue) => issue.field !== 'nairaAccount'));
        return;
      }
      setNairaAccount(null);
      setNairaPhase(outcome.status === 'empty' ? 'empty' : 'unavailable');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const requestNairaAccount = () => {
    const transactionKey = transactionKeyRef.current;
    if (!transactionKey) return;
    setNairaPhase('loading');
    void requestExchangeNairaAccount((name, args) => supabase.rpc(name, args), transactionKey).then((outcome) => {
      if (outcome.status === 'ready') {
        setNairaAccount(outcome.account);
        setNairaPhase('ready');
        setSubmitIssues((current) => current.filter((issue) => issue.field !== 'nairaAccount'));
        sessionStorage.setItem(
          EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY,
          serializeStoredExchangeTransaction({ transactionKey, revealed: true }),
        );
        return;
      }
      setNairaAccount(null);
      setNairaPhase(outcome.status === 'empty' ? 'empty' : 'unavailable');
    });
  };

  const requestAnotherNairaAccount = () => {
    const transactionKey = transactionKeyRef.current;
    if (!transactionKey || !nairaAccount || replacingNairaRef.current) return;
    replacingNairaRef.current = true;
    setNairaSwitchPhase('switching');
    void replaceExchangeNairaAccount((name, args) => supabase.rpc(name, args), transactionKey).then((outcome) => {
      replacingNairaRef.current = false;
      if (transactionKeyRef.current !== transactionKey) return;
      if (outcome.status === 'ready') {
        setNairaAccount(outcome.account);
        setNairaPhase('ready');
        setNairaSwitchPhase('idle');
        sessionStorage.setItem(
          EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY,
          serializeStoredExchangeTransaction({ transactionKey, revealed: true }),
        );
        return;
      }
      setNairaSwitchPhase(outcome.status === 'no_other' ? 'no_other' : 'unavailable');
    });
  };

const fetchSystemStatus = async () => {
    setLoadingStatus(true);
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value')
        .in('key', ['platform_status', 'exchange_rate', 'offline_msg']);

      if (!error && data) {
        const settingsMap: Record<string, string> = {};
        data.forEach((row: any) => { settingsMap[row.key] = row.value; });

        const status = settingsMap.platform_status || 'active';

        setSystemStatus({
          is_online: status === 'active',
          notice: status === 'active'
            ? 'All exchange networks are operating smoothly.'
            : (settingsMap.offline_msg || 'System is currently offline.'),
          exchange_rate: settingsMap.exchange_rate? parseFloat(settingsMap.exchange_rate)
   : null      
    });
      }
    } catch (err) {
      console.log('Using default system status indicators.');
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchUserHistory = async () => {
    setLoadingHistory(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMyRequests([]);
      setLoadingHistory(false);
      return;
    }

    const { data, error } = await supabase
      .from('exchange_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setMyRequests(data);
      setReceiptHrefs(await openExchangeReceipts(supabase.storage, data.map((row: { receipts?: unknown }) => row.receipts)));
    }

    const { data: assignmentRows, error: assignmentError } = await supabase
      .from('exchange_naira_assignments')
      .select('exchange_reference, bank_name, account_name, account_number')
      .eq('user_id', user.id);

    if (!assignmentError && Array.isArray(assignmentRows)) {
      setAssignedAccounts((current) => {
        const next = { ...current };
        assignmentRows.forEach((row: { exchange_reference?: string }) => {
          const account = readSingleNairaAccount(row);
          const reference = row.exchange_reference;
          if (account && reference) next[reference] = account;
        });
        return next;
      });
    }
    setLoadingHistory(false);
  };

const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRmbChange = (val: string) => {
    const sanitized = val.replace(/[^0-9.]/g, '');
    setRmbAmount(sanitized);
    const num = parseFloat(sanitized);
    if (!isNaN(num) && exchangeRate) {
      setNairaTotal(num * exchangeRate);
    } else {
      setNairaTotal(0);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'payment' | 'alipay-qr' | 'wechat-qr') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size < 1) {
      e.target.value = '';
      if (type === 'payment') {
        setPaymentProof('');
        setSubmitIssues((current) => [
          { field: 'paymentProof', message: PAYMENT_PROOF_MISSING },
          ...current.filter((issue) => issue.field !== 'paymentProof'),
        ]);
        const proofField = document.getElementById(EXCHANGE_SUBMIT_FIELD_ID.paymentProof);
        if (proofField instanceof HTMLElement) proofField.focus();
      }
      return;
    }

    if (type === 'payment') setUploadingPayment(true);
    else {
      setUploadingQr(true);
      setQrUploadFor(type === 'alipay-qr' ? 'alipay' : 'wechat');
    }

    try {
      if (type === 'payment') {
        const { data: { user } } = await supabase.auth.getUser();
        const path = exchangeReceiptObjectPath(user?.id ?? '', 'naira', exchangeReceiptFileName(file.name));
        if (!path) {
          alert('Sign in to upload a payment receipt.');
          return;
        }
        const { error: uploadError } = await supabase.storage
          .from(EXCHANGE_RECEIPT_BUCKET)
          .upload(path, file, { upsert: false });
        if (uploadError) {
          alert('Image upload failed: ' + uploadError.message);
          return;
        }
        setPaymentProof(path);
        setSubmitIssues((current) => current.filter((issue) => issue.field !== 'paymentProof'));
        return;
      }

      const fileExt = file.name.split('.').pop();
      const fileName = Math.random().toString(36).substring(2) + '-' + Date.now() + '.' + fileExt;
      const { error: uploadError } = await supabase.storage
        .from('payment-receipts')
        .upload(fileName, file);
      if (uploadError) {
        alert('Image upload failed: ' + uploadError.message);
        return;
      }
      const { data: publicUrlData } = supabase.storage
        .from('payment-receipts')
        .getPublicUrl(fileName);
      if (type === 'alipay-qr') {
        setAlipayQr(publicUrlData.publicUrl);
        setSubmitIssues((current) => current.filter((issue) => issue.field !== 'alipayQr'));
      } else {
        setWechatQr(publicUrlData.publicUrl);
        setSubmitIssues((current) => current.filter((issue) => issue.field !== 'wechatQr'));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Upload exception:', err);
      alert('File upload error: ' + message);
    } finally {
      if (type === 'payment') setUploadingPayment(false);
      else {
        setUploadingQr(false);
        setQrUploadFor('');
      }
    }
  };

const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rmbAmount) return;

    const receivingDraft = {
      receiveMethod,
      bankName,
      bankAccountName,
      bankAccountNumber,
      alipayRecipientName,
      alipayAccount,
      alipayQrUrl: alipayQr,
      wechatRecipientName,
      wechatId,
      wechatQrUrl: wechatQr,
      qrUploadInProgress: uploadingQr && qrUploadFor === receiveMethod,
    };
    const submitCheck = checkExchangeSubmit({
      nairaAccountShown: Boolean(nairaAccount),
      paymentProofUrl: paymentProof,
      paymentUploadInProgress: uploadingPayment,
      ...receivingDraft,
    });
    if (!submitCheck.ok) {
      setNotification(null);
      setSubmitIssues(submitCheck.issues);
      const firstIssue = submitCheck.issues[0];
      const firstField = firstIssue ? document.getElementById(EXCHANGE_SUBMIT_FIELD_ID[firstIssue.field]) : null;
      if (firstField instanceof HTMLElement) {
        if (typeof firstField.scrollIntoView === 'function') {
          firstField.scrollIntoView({ block: 'center' });
        }
        firstField.focus();
      }
      return;
    }
    setSubmitIssues([]);

    setSubmitting(true);
    setNotification(null);

    const referenceNumber = 'KMX-' + Math.floor(100000 + Math.random() * 900000);

    const { data: { user } } = await supabase.auth.getUser();

    try {
      if (!user) {
        throw new Error("User not logged in");
      }

      if (!userProfile) {
        throw new Error("KM ID not found");
      }

      const payload: any = {
        user_id: user.id,
        transaction_key: transactionKeyRef.current,
        km_id: userKmid,
        user_email: userProfile.email,
        user_phone: userProfile.phone,
        reference_number: referenceNumber,
        rmb_amount: parseFloat(rmbAmount),
        naira_amount: nairaTotal,
        total_to_pay: nairaTotal,
        exchange_rate_used: exchangeRate,
        status: 'pending'
      };

      if (paymentProof) payload.receipts = paymentProof;
      Object.assign(payload, rmbReceivingPayload(receivingDraft));

      const { error } = await supabase
        .from('exchange_requests')
        .insert([payload]);


      if (error) {
        console.error('Supabase DB Insert Error:', error);
        const errString = error.message || JSON.stringify(error);
        setNotification({
          type: 'error',
          message: 'Database insertion rejected.',
          details: errString
        });
        alert('Submission Error: ' + errString);
      } else {
        const revealedAccount = nairaAccount;
        const transactionKey = transactionKeyRef.current;
        if (revealedAccount && transactionKey) {
          setAssignedAccounts((current) => ({ ...current, [referenceNumber]: revealedAccount }));
          void supabase.rpc(ATTACH_EXCHANGE_NAIRA_ACCOUNT_RPC, {
            p_transaction_key: transactionKey,
            p_reference: referenceNumber,
          });
        }
        const nextKey = crypto.randomUUID();
        transactionKeyRef.current = nextKey;
        sessionStorage.setItem(
          EXCHANGE_NAIRA_TRANSACTION_STORAGE_KEY,
          serializeStoredExchangeTransaction({ transactionKey: nextKey, revealed: false }),
        );
        setNairaAccount(null);
        setNairaPhase('idle');
        setNairaSwitchPhase('idle');
        replacingNairaRef.current = false;
        const successText = `Exchange request submitted successfully! Tracking Ref: ${referenceNumber}`;
        setNotification({
          type: 'success',
          message: successText
        });
        
        window.alert(successText);

        setRmbAmount('');
        setReceiveMethod('');
        setBankName('');
        setBankAccountName('');
        setBankAccountNumber('');
        setAlipayRecipientName('');
        setAlipayAccount('');
        setAlipayQr('');
        setWechatRecipientName('');
        setWechatId('');
        setWechatQr('');
        setPaymentProof('');
        setNairaTotal(0);
        fetchUserHistory();
        setCurrentView('history');
      }
    } catch (err: any) {
      console.error('Unexpected submission exception:', err);
      const errString = err?.message || 'Unknown error';
      setNotification({
        type: 'error',
        message: 'An unexpected runtime error occurred.',
        details: errString
      });
      alert('Error: ' + errString);
    } finally {
      setSubmitting(false);
    }
  };

  const issueMessage = (field: ExchangeSubmitIssue['field']) =>
    submitIssues.find((issue) => issue.field === field)?.message ?? '';
  const clearIssue = (field: ExchangeSubmitIssue['field']) => {
    setSubmitIssues((current) => current.filter((issue) => issue.field !== field));
  };
  const selectReceiveMethod = (method: RmbReceiveMethod) => {
    setReceiveMethod(method);
    setSubmitIssues((current) =>
      current.filter((issue) => issue.field === 'nairaAccount' || issue.field === 'paymentProof'),
    );
  };
  const nairaAccountError = issueMessage('nairaAccount');
  const paymentProofError = issueMessage('paymentProof');
  const rmbReceivingError = submitIssues.some(
    (issue) => issue.field !== 'nairaAccount' && issue.field !== 'paymentProof',
  );
  const fieldClass = 'w-full p-2.5 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#10B981]';

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* HEADER & TOP BAR */}
      <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">Exchange</h2>
          <p className="text-xs text-gray-500 mt-0.5">Submit, pay, and track Naira to RMB exchange requests.</p>
        </div>
        <div className="flex items-center gap-2">
  <div className="bg-gray-900 text-white px-3 py-1.5 rounded-xl text-xs font-bold">
    ID: {userKmid || 'Loading...'}
  </div>
</div>      </div>

      {/* ADMIN GENERAL SYSTEM STATUS BANNER */}
      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-sm transition-all ${
        systemStatus.is_online 
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' 
          : 'bg-amber-50/80 border-amber-200 text-amber-900'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full animate-pulse ${systemStatus.is_online ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider">Admin System Status:</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                systemStatus.is_online ? 'bg-emerald-200 text-emerald-800' : 'bg-amber-200 text-amber-800'
              }`}>
                {systemStatus.is_online ? ' ONLINE / PROCESSING' : ' MAINTENANCE / DELAYED'}
              </span>
            </div>
            <p className="text-xs mt-0.5 font-medium opacity-90">{systemStatus.notice}</p>
          </div>
        </div>
        <button 
          type="button"
          onClick={fetchSystemStatus}
          className="text-[10px] bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 font-bold px-2.5 py-1 rounded-lg shadow-xs"
        >
          Refresh Status
        </button>
      </div>

      {/* FULL NAVIGATION TAB BAR */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setCurrentView('form')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            currentView === 'form' 
              ? 'bg-[#10B981] text-white shadow-sm' 
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <span> </span> New Exchange
        </button>

        <button
          type="button"
          onClick={() => {
            setCurrentView('history');
            fetchUserHistory();
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            currentView === 'history' 
              ? 'bg-[#10B981] text-white shadow-sm' 
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <span> </span> My Requests ({myRequests.length})
        </button>
      </div>

      {/* VIEW 1: HOME / NEW EXCHANGE REQUEST FORM */}
      {currentView === 'form' && (
        <div className="p-5 bg-white rounded-2xl border border-[#E5E7EB] shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <span> </span> New RMB Exchange Request
            </h3>
            <p className="text-xs text-gray-600 mt-1">Fill out the details below to complete your exchange request.</p>
          </div>

          {notification && (
            <div className={`p-4 rounded-xl border text-xs flex flex-col gap-1.5 shadow-sm transition-all ${
              notification.type === 'success' 
                ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#065F46]' 
                : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                <span>{notification.type === 'success' ? ' ' : ' '}</span>
                <span>{notification.type === 'success' ? 'Success Notification' : 'Action Required / Error Notice'}</span>
              </div>
              <p className="font-semibold">{notification.message}</p>
              {notification.details && (
                <p className="font-mono text-[11px] bg-white/80 p-2 rounded border border-current/20 overflow-x-auto mt-1">
                  {notification.details}
                </p>
              )}
            </div>
          )}

          {/* RATE LOCKER & COUNTDOWN BANNER */}
          <div className="p-3 bg-[#0F172A] text-white rounded-xl flex flex-col sm:flex-row justify-between items-center gap-2 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span> </span> 
              <span>Exchange Rate Locked: <strong className="text-[#10B981]">1 RMB = ₦{exchangeRate}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-lg text-xs font-mono font-bold">
              <span> </span> 
              {isLocked ? <span>Expires in: {formatTime(timeLeft)}</span> : <span className="text-red-400">Rate Expired</span>}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* SECTION 1: AMOUNT */}
            <div className="p-4 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] space-y-3">
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <span> </span> Enter Amount
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700">RMB Amount (¥)</label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. 1000"
                    value={rmbAmount}
                    onChange={(e) => handleRmbChange(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E5E7EB] rounded-xl text-xs font-bold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700">Total Naira to Pay (₦)</label>
                  <input 
                    type="text"
                    disabled
                    value={`₦${nairaTotal.toLocaleString()}`}
                    className="w-full p-3 bg-gray-100 border border-[#E5E7EB] rounded-xl text-xs font-bold text-[#10B981] cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

          {/* SECTION 2: NAIRA ACCOUNT */}
          <div className="space-y-3">
            {nairaAccount ? (
              <p className="text-[11px] text-gray-600" data-testid="naira-payment-guidance">
                Transfer{' '}
                <strong className="text-[#10B981]">₦{nairaTotal.toLocaleString()}</strong>{' '}
                to the account shown below: {nairaAccount.bankName} {nairaAccount.accountNumber} ({nairaAccount.accountName}).
                Upload the payment receipt for that account before you submit.
              </p>
            ) : exchangeRate ? (
              <p className="text-[11px] text-gray-600" data-testid="naira-payment-guidance">
                Request the Naira account for this exchange before you submit. Then transfer{' '}
                <strong className="text-[#10B981]">₦{nairaTotal.toLocaleString()}</strong>{' '}
                to that account and upload the payment receipt.
              </p>
            ) : null}
            {!exchangeRate && (
              <p className="text-[11px] text-gray-600">
                <strong className="text-red-500">
                  Exchange rate temporarily unavailable. Please try again.
                </strong>
              </p>
            )}
            <NairaAccountRequest
              phase={nairaPhase}
              account={nairaAccount}
              onRequest={requestNairaAccount}
              onRequestAnother={requestAnotherNairaAccount}
              switchPhase={nairaSwitchPhase}
              error={nairaAccountError}
            />
          </div>

{/* SECTION 3: PAYMENT PROOF */}
            <div id="exchange-payment-section" className={`p-4 bg-[#F8FAFC] rounded-2xl border space-y-3 ${paymentProofError ? 'border-red-400' : 'border-[#E5E7EB]'}`}>
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <span> </span> Upload Proof of Payment
              </h4>
              <div className="space-y-2">
                <label htmlFor="exchange-payment-proof" className="text-[11px] font-bold text-gray-700">Upload Receipt Image / File <span className="text-red-600">Required</span></label>
                <input 
                  type="file"
                  accept="image/*"
                  id="exchange-payment-proof"
                  data-testid="exchange-payment-proof"
                  aria-invalid={Boolean(paymentProofError)}
                  aria-describedby={paymentProofError ? 'exchange-payment-proof-error' : undefined}
                  onChange={(e) => handleFileUpload(e, 'payment')}
                  className="w-full p-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#0F172A] file:text-white hover:file:bg-[#1E293B]"
                />
                {paymentProofError && (
                  <p id="exchange-payment-proof-error" role="alert" data-testid="exchange-payment-error" className="text-[11px] font-semibold text-red-700">{paymentProofError}</p>
                )}
                {uploadingPayment && <p className="text-[11px] text-blue-600 font-semibold">Uploading payment proof image...</p>}
                {paymentProof && (
                  <div className="space-y-1">
                    <p className="text-[11px] text-emerald-600 font-bold"> Receipt image uploaded successfully!</p>
                    
                  </div>
                )}
              </div>
            </div>

            {/* SECTION 4: RMB RECEIVING METHOD */}
            <div id="exchange-rmb-receiving" className={`p-4 bg-[#F8FAFC] rounded-2xl border space-y-3 ${rmbReceivingError ? 'border-red-400' : 'border-[#E5E7EB]'}`}>
              <h4 className="text-xs font-bold text-[#0F172A]">How you receive RMB</h4>
              <p className="text-[11px] text-gray-600">Choose Bank account, Alipay, or WeChat. Only the fields for that method are sent.</p>
              <fieldset className="space-y-2">
                <legend className="text-[11px] text-gray-600 font-medium">Receiving method <span className="text-red-600 font-semibold">Required</span></legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([
                    ['bank', 'Bank account'],
                    ['alipay', 'Alipay'],
                    ['wechat', 'WeChat'],
                  ] as const).map(([value, label]) => (
                    <label key={value} className={`flex items-center gap-2 p-2.5 bg-white border rounded-xl text-xs font-semibold text-[#111827] cursor-pointer ${receiveMethod === value ? 'border-[#10B981] ring-2 ring-[#10B981]' : 'border-[#E5E7EB]'}`}>
                      <input
                        type="radio"
                        name="rmb-receive-method"
                        id={`exchange-rmb-method-${value}`}
                        data-testid={`exchange-rmb-method-${value}`}
                        value={value}
                        checked={receiveMethod === value}
                        aria-invalid={Boolean(issueMessage('receiveMethod'))}
                        aria-describedby={issueMessage('receiveMethod') ? 'exchange-rmb-method-error' : undefined}
                        onChange={() => selectReceiveMethod(value)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                {issueMessage('receiveMethod') && (
                  <p id="exchange-rmb-method-error" role="alert" data-testid="exchange-rmb-method-error" className="text-[11px] font-semibold text-red-700">{issueMessage('receiveMethod')}</p>
                )}
              </fieldset>

              {receiveMethod === 'bank' && (
                <div className="space-y-3" data-testid="exchange-rmb-bank-fields">
                  <div className="space-y-1">
                    <label htmlFor="exchange-bank-name" className="text-[11px] text-gray-600 font-medium">Bank name <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-bank-name"
                      data-testid="exchange-bank-name"
                      aria-invalid={Boolean(issueMessage('bankName'))}
                      aria-describedby={issueMessage('bankName') ? 'exchange-bank-name-error' : undefined}
                      placeholder="ICBC, Bank of China"
                      value={bankName}
                      onChange={(e) => { setBankName(e.target.value); clearIssue('bankName'); }}
                      className={fieldClass}
                    />
                    {issueMessage('bankName') && (
                      <p id="exchange-bank-name-error" role="alert" data-testid="exchange-bank-name-error" className="text-[11px] font-semibold text-red-700">{issueMessage('bankName')}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="exchange-bank-account-name" className="text-[11px] text-gray-600 font-medium">Account name <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-bank-account-name"
                      data-testid="exchange-bank-account-name"
                      aria-invalid={Boolean(issueMessage('bankAccountName'))}
                      aria-describedby={issueMessage('bankAccountName') ? 'exchange-bank-account-name-error' : undefined}
                      placeholder="Name on the bank account"
                      value={bankAccountName}
                      onChange={(e) => { setBankAccountName(e.target.value); clearIssue('bankAccountName'); }}
                      className={fieldClass}
                    />
                    {issueMessage('bankAccountName') && (
                      <p id="exchange-bank-account-name-error" role="alert" data-testid="exchange-bank-account-name-error" className="text-[11px] font-semibold text-red-700">{issueMessage('bankAccountName')}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="exchange-bank-account-number" className="text-[11px] text-gray-600 font-medium">Account number <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-bank-account-number"
                      data-testid="exchange-bank-account-number"
                      aria-invalid={Boolean(issueMessage('bankAccountNumber'))}
                      aria-describedby={issueMessage('bankAccountNumber') ? 'exchange-bank-account-number-error' : undefined}
                      placeholder="Bank account number"
                      value={bankAccountNumber}
                      onChange={(e) => { setBankAccountNumber(e.target.value.replace(/[^a-zA-Z0-9\s]/g, '')); clearIssue('bankAccountNumber'); }}
                      className={fieldClass}
                    />
                    {issueMessage('bankAccountNumber') && (
                      <p id="exchange-bank-account-number-error" role="alert" data-testid="exchange-bank-account-number-error" className="text-[11px] font-semibold text-red-700">{issueMessage('bankAccountNumber')}</p>
                    )}
                  </div>
                </div>
              )}

              {receiveMethod === 'alipay' && (
                <div className="space-y-3" data-testid="exchange-rmb-alipay-fields">
                  <div className="space-y-1">
                    <label htmlFor="exchange-alipay-recipient" className="text-[11px] text-gray-600 font-medium">Recipient name <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-alipay-recipient"
                      data-testid="exchange-alipay-recipient"
                      aria-invalid={Boolean(issueMessage('alipayRecipientName'))}
                      aria-describedby={issueMessage('alipayRecipientName') ? 'exchange-alipay-recipient-error' : undefined}
                      placeholder="Name on the Alipay account"
                      value={alipayRecipientName}
                      onChange={(e) => { setAlipayRecipientName(e.target.value); clearIssue('alipayRecipientName'); }}
                      className={fieldClass}
                    />
                    {issueMessage('alipayRecipientName') && (
                      <p id="exchange-alipay-recipient-error" role="alert" data-testid="exchange-alipay-recipient-error" className="text-[11px] font-semibold text-red-700">{issueMessage('alipayRecipientName')}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="exchange-alipay-account" className="text-[11px] text-gray-600 font-medium">Alipay account <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-alipay-account"
                      data-testid="exchange-alipay-account"
                      aria-invalid={Boolean(issueMessage('alipayAccount'))}
                      aria-describedby={issueMessage('alipayAccount') ? 'exchange-alipay-account-error exchange-alipay-account-hint' : 'exchange-alipay-account-hint'}
                      placeholder="Phone, email, or Alipay ID"
                      value={alipayAccount}
                      onChange={(e) => { setAlipayAccount(e.target.value); clearIssue('alipayAccount'); }}
                      className={fieldClass}
                    />
                    <p id="exchange-alipay-account-hint" className="text-[11px] text-gray-500">This can be a phone number, an email, or an Alipay ID.</p>
                    {issueMessage('alipayAccount') && (
                      <p id="exchange-alipay-account-error" role="alert" data-testid="exchange-alipay-account-error" className="text-[11px] font-semibold text-red-700">{issueMessage('alipayAccount')}</p>
                    )}
                  </div>
                  <div className="space-y-2 pt-1">
                    <label htmlFor="exchange-alipay-qr" className="text-[11px] text-gray-600 font-medium">Alipay QR code <span className="text-gray-500 font-semibold">Optional</span></label>
                    <p className="text-[11px] text-gray-500">A QR code does not replace the Alipay account.</p>
                    <input
                      type="file"
                      accept="image/*"
                      id="exchange-alipay-qr"
                      data-testid="exchange-alipay-qr"
                      aria-invalid={Boolean(issueMessage('alipayQr'))}
                      aria-describedby={issueMessage('alipayQr') ? 'exchange-alipay-qr-error' : undefined}
                      onChange={(e) => handleFileUpload(e, 'alipay-qr')}
                      className="w-full p-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#0F172A] file:text-white hover:file:bg-[#1E293B]"
                    />
                    {issueMessage('alipayQr') && (
                      <p id="exchange-alipay-qr-error" role="alert" className="text-[11px] font-semibold text-red-700">{issueMessage('alipayQr')}</p>
                    )}
                    {uploadingQr && qrUploadFor === 'alipay' && <p className="text-[11px] text-blue-600 font-semibold">Uploading QR code image...</p>}
                    {alipayQr && (
                      <div className="space-y-1">
                        <p className="text-[11px] text-emerald-600 font-bold">QR Code image uploaded successfully!</p>
                        <input type="text" readOnly value={alipayQr} className="w-full p-2 bg-gray-50 border border-[#E5E7EB] rounded-lg text-[10px] text-gray-500 truncate" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {receiveMethod === 'wechat' && (
                <div className="space-y-3" data-testid="exchange-rmb-wechat-fields">
                  <div className="space-y-1">
                    <label htmlFor="exchange-wechat-recipient" className="text-[11px] text-gray-600 font-medium">Recipient name <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-wechat-recipient"
                      data-testid="exchange-wechat-recipient"
                      aria-invalid={Boolean(issueMessage('wechatRecipientName'))}
                      aria-describedby={issueMessage('wechatRecipientName') ? 'exchange-wechat-recipient-error' : undefined}
                      placeholder="Name on the WeChat account"
                      value={wechatRecipientName}
                      onChange={(e) => { setWechatRecipientName(e.target.value); clearIssue('wechatRecipientName'); }}
                      className={fieldClass}
                    />
                    {issueMessage('wechatRecipientName') && (
                      <p id="exchange-wechat-recipient-error" role="alert" data-testid="exchange-wechat-recipient-error" className="text-[11px] font-semibold text-red-700">{issueMessage('wechatRecipientName')}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="exchange-wechat-id" className="text-[11px] text-gray-600 font-medium">WeChat ID or phone <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="text"
                      id="exchange-wechat-id"
                      data-testid="exchange-wechat-id"
                      aria-invalid={Boolean(issueMessage('wechatId'))}
                      aria-describedby={issueMessage('wechatId') ? 'exchange-wechat-id-error' : undefined}
                      placeholder="WeChat ID or phone number"
                      value={wechatId}
                      onChange={(e) => { setWechatId(e.target.value); clearIssue('wechatId'); }}
                      className={fieldClass}
                    />
                    {issueMessage('wechatId') && (
                      <p id="exchange-wechat-id-error" role="alert" data-testid="exchange-wechat-id-error" className="text-[11px] font-semibold text-red-700">{issueMessage('wechatId')}</p>
                    )}
                  </div>
                  <div className="space-y-2 pt-1">
                    <label htmlFor="exchange-wechat-qr" className="text-[11px] text-gray-600 font-medium">WeChat QR code <span className="text-red-600 font-semibold">Required</span></label>
                    <input
                      type="file"
                      accept="image/*"
                      id="exchange-wechat-qr"
                      data-testid="exchange-wechat-qr"
                      aria-invalid={Boolean(issueMessage('wechatQr'))}
                      aria-describedby={issueMessage('wechatQr') ? 'exchange-wechat-qr-error' : undefined}
                      onChange={(e) => handleFileUpload(e, 'wechat-qr')}
                      className="w-full p-2 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827] file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#0F172A] file:text-white hover:file:bg-[#1E293B]"
                    />
                    {issueMessage('wechatQr') && (
                      <p id="exchange-wechat-qr-error" role="alert" data-testid="exchange-wechat-qr-error" className="text-[11px] font-semibold text-red-700">{issueMessage('wechatQr')}</p>
                    )}
                    {uploadingQr && qrUploadFor === 'wechat' && <p className="text-[11px] text-blue-600 font-semibold">Uploading QR code image...</p>}
                    {wechatQr && (
                      <div className="space-y-1">
                        <p className="text-[11px] text-emerald-600 font-bold">QR Code image uploaded successfully!</p>
                        <input type="text" readOnly value={wechatQr} className="w-full p-2 bg-gray-50 border border-[#E5E7EB] rounded-lg text-[10px] text-gray-500 truncate" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

 {submitIssues.length > 0 && (
              <div role="alert" data-testid="exchange-submit-blocked" className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-800 text-xs space-y-1">
                <p className="font-bold">This exchange was not submitted.</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {submitIssues.map((issue) => (
                    <li key={issue.field}>{issue.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* SUBMIT BUTTON */}
            <button 
              type="submit"
              disabled={submitting}
              className="w-full bg-[#10B981] hover:bg-[#059669] text-white py-3.5 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <span> </span> {submitting ? 'Submitting...' : 'Submit Exchange Request'}
            </button>

          </form>
        </div>
      )}

      {/* VIEW 2: REQUEST HISTORY */}
      {currentView === 'history' && (
        <div className="p-5 bg-white rounded-2xl border border-[#E5E7EB] shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <span> </span> Your Exchange Request History
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">Track the status of all your submitted currency exchange transactions.</p>
            </div>
            <button 
              type="button" 
              onClick={fetchUserHistory}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all"
            >
              Refresh
            </button>
          </div>

          {loadingHistory ? (
            <p className="text-xs text-gray-500 py-8 text-center">Loading your requests...</p>
          ) : myRequests.length === 0 ? (
            <div className="p-8 text-center space-y-3 bg-[#F8FAFC] rounded-2xl border border-dashed border-gray-300">
              <p className="text-xs text-gray-600">No exchange requests found yet.</p>
              <button 
                type="button"
                onClick={() => setCurrentView('form')}
                className="px-4 py-2 bg-[#10B981] text-white rounded-xl text-xs font-bold shadow-sm"
              >
                Create Your First Request
              </button>
            </div>
          ) : (
            <div className="space-y-3 overflow-x-auto">
              {myRequests.map((req, index) => (
                <div key={index} className="p-4 bg-[#F8FAFC] rounded-xl border border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-gray-900">{req.reference_number}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        req.status === 'completed' || req.status === 'approved' 
                          ? 'bg-emerald-100 text-emerald-700' 
                          : req.status === 'rejected' 
                          ? 'bg-red-100 text-red-700' 
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {req.status || 'pending'}
                      </span>
                    </div>
                    <p className="text-gray-600">
                      RMB: <strong className="text-gray-900">¥{req.rmb_amount}</strong> | Naira: <strong className="text-[#10B981]">₦{req.naira_amount?.toLocaleString()}</strong>
                    </p>
                    <p className="text-[10px] text-gray-400">Submitted: {new Date(req.created_at || Date.now()).toLocaleString()}</p>
                    {assignedAccounts[req.reference_number] && (
                      <p className="text-[11px] text-gray-600" data-testid="history-naira-account">
                        Naira account: {assignedAccounts[req.reference_number].bankName} · {assignedAccounts[req.reference_number].accountName} · {assignedAccounts[req.reference_number].accountNumber}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {req.receipts && receiptHrefs[req.receipts] ? (
                      <a
                        href={receiptHrefs[req.receipts]}
                        target="_blank"
                        rel="noreferrer"
                        data-testid="customer-naira-receipt"
                        className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-bold"
                      >
                        View Receipt
                      </a>
                    ) : req.receipts ? (
                      <span className="text-[11px] text-gray-500">Receipt link unavailable</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
