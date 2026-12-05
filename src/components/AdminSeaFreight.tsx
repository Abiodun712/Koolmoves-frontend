import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import {
  freightTypeFromReceivingWarehouse,
  normalizeWarehouse,
  type Warehouse,
} from '../types/warehouse';
import AdminSeaShipments from './AdminSeaShipments';
import { AdminInsightLinks } from './AdminInsightLinks';
import { parseNonNegativeFeeInput, storedFeeToInput } from '../lib/logisticsSettings';

type VerifiedUser = {
  user_id: string;
  km_id: string;
  full_name: string | null;
  email: string | null;
};

function todayInputValue() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const emptyForm = {
  date_received: todayInputValue(),
  goods_description: '',
  supplier_phone: '',
  tracking_number: '',
  quantity: '',
  cbm: '',
  admin_remarks: '',
};

/**
 * Admin Sea goods receiving at CN-SEA. Parallel to Air receiving; does not
 * change Air costing, payment, storage, or shipment progression.
 */
export default function AdminSeaFreight() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const [kmInput, setKmInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<VerifiedUser | null>(null);

  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [seaChinaWarehouse, setSeaChinaWarehouse] = useState<Warehouse | null>(null);
  const [warehouseLoadError, setWarehouseLoadError] = useState<string | null>(null);

  const [seaFreightFeeInput, setSeaFreightFeeInput] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [rateMessage, setRateMessage] = useState<string | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);

  const [broadcastInput, setBroadcastInput] = useState('');
  const [savingBroadcast, setSavingBroadcast] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState<string | null>(null);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSeaChinaWarehouse = async () => {
      setWarehouseLoadError(null);
      const { data, error } = await supabase
        .from('warehouses')
        .select('*')
        .eq('code', 'CN-SEA')
        .eq('is_active', true)
        .maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        setSeaChinaWarehouse(null);
        setWarehouseLoadError(
          error?.message ||
            'Sea China Warehouse not found. Ensure warehouses are seeded in Supabase.'
        );
        return;
      }

      setSeaChinaWarehouse(normalizeWarehouse(data));
    };

    void loadSeaChinaWarehouse();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadSeaSettings = async () => {
      const { data, error } = await supabase
        .from('site_settings')
        .select('key, value')
        .in('key', ['sea_freight_fee', 'sea_freight_notice']);

      if (cancelled || error || !data) return;

      const map: Record<string, string> = {};
      data.forEach((row: { key: string; value: string }) => {
        map[row.key] = row.value ?? '';
      });
      setSeaFreightFeeInput(storedFeeToInput(map.sea_freight_fee));
      setBroadcastInput(map.sea_freight_notice || '');
    };

    void loadSeaSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  const derivedFreightType = useMemo(() => {
    if (!seaChinaWarehouse) return null;
    try {
      return freightTypeFromReceivingWarehouse(seaChinaWarehouse);
    } catch {
      return null;
    }
  }, [seaChinaWarehouse]);

  const canSave = useMemo(() => {
    return (
      Boolean(verifiedUser) &&
      Boolean(seaChinaWarehouse) &&
      form.goods_description.trim().length > 0 &&
      form.date_received.trim().length > 0 &&
      form.quantity.trim().length > 0 &&
      form.cbm.trim().length > 0 &&
      !saving &&
      !uploadingPhoto
    );
  }, [verifiedUser, seaChinaWarehouse, form, saving, uploadingPhoto]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const saveSeaFreightRate = async () => {
    setRateMessage(null);
    setRateError(null);
    setBroadcastMessage(null);
    setBroadcastError(null);

    const parsed = parseNonNegativeFeeInput(seaFreightFeeInput, 'Sea freight rate');
    if (!parsed.ok) {
      setRateError(parsed.error);
      return;
    }

    setSavingRate(true);
    try {
      const { error } = await supabase.from('site_settings').upsert(
        {
          key: 'sea_freight_fee',
          value: String(parsed.value),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) throw error;
      setRateMessage('Sea Freight rate saved. This does not change existing shipment snapshots.');
    } catch (err: any) {
      setRateError(err?.message || 'Failed to save Sea Freight rate.');
    } finally {
      setSavingRate(false);
    }
  };

  const publishSeaBroadcast = async () => {
    setBroadcastMessage(null);
    setBroadcastError(null);
    setRateMessage(null);
    setRateError(null);

    setSavingBroadcast(true);
    try {
      const { error } = await supabase.from('site_settings').upsert(
        {
          key: 'sea_freight_notice',
          value: broadcastInput.trim(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) throw error;
      setBroadcastMessage(
        broadcastInput.trim()
          ? 'Broadcast published to the Sea Freight page.'
          : 'Broadcast cleared on the Sea Freight page.'
      );
    } catch (err: any) {
      setBroadcastError(err?.message || 'Failed to publish Sea Freight broadcast.');
    } finally {
      setSavingBroadcast(false);
    }
  };

  const verifyKmId = async () => {
    const kmId = kmInput.trim().toUpperCase();
    setVerifyError(null);
    setSaveMessage(null);
    setSaveError(null);
    setVerifiedUser(null);

    if (!kmId) {
      setVerifyError('Enter a KM ID to verify.');
      return;
    }

    setVerifying(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, km_id, full_name, email')
        .eq('km_id', kmId)
        .maybeSingle();

      if (error) {
        setVerifyError(error.message || 'Could not verify KM ID.');
        return;
      }

      if (!data?.user_id || !data?.km_id) {
        setVerifyError(`No user found for KM ID "${kmId}".`);
        return;
      }

      setVerifiedUser({
        user_id: data.user_id,
        km_id: data.km_id,
        full_name: data.full_name ?? null,
        email: data.email ?? null,
      });
      setKmInput(data.km_id);
    } catch (err: any) {
      setVerifyError(err?.message || 'Could not verify KM ID.');
    } finally {
      setVerifying(false);
    }
  };

  const updateField = (key: keyof typeof emptyForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const resetFormKeepUser = () => {
    setForm({ ...emptyForm, date_received: todayInputValue() });
    setPhotoFile(null);
  };

  const uploadPhotoIfNeeded = async (): Promise<string | null> => {
    if (!photoFile) return null;

    setUploadingPhoto(true);
    try {
      const fileExt = photoFile.name.split('.').pop() || 'jpg';
      const fileName = `sea-freight/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('payment-receipts')
        .upload(fileName, photoFile);

      if (uploadError) {
        throw new Error(uploadError.message || 'Photo upload failed.');
      }

      const { data: publicUrlData } = supabase.storage
        .from('payment-receipts')
        .getPublicUrl(fileName);

      return publicUrlData.publicUrl || null;
    } finally {
      setUploadingPhoto(false);
    }
  };

  const saveReceivedGoods = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);
    setSaveError(null);

    if (!verifiedUser) {
      setSaveError('Verify a KM ID before saving.');
      return;
    }

    if (!seaChinaWarehouse || derivedFreightType !== 'sea') {
      setSaveError(
        'Sea China Warehouse is required. Goods are saved as Sea only (freight type is automatic).'
      );
      return;
    }

    const description = form.goods_description.trim();
    if (!description) {
      setSaveError('Goods description is required.');
      return;
    }

    const quantity = Number(form.quantity);
    const cbm = Number(form.cbm);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setSaveError('Quantity must be a number greater than 0.');
      return;
    }
    if (!Number.isFinite(cbm) || cbm <= 0) {
      setSaveError('CBM must be a number greater than 0.');
      return;
    }

    setSaving(true);
    try {
      let photoUrl: string | null = null;
      try {
        photoUrl = await uploadPhotoIfNeeded();
      } catch (uploadErr: any) {
        setSaveError(
          uploadErr?.message ||
            'Photo upload failed. Record was not saved. You can retry without a photo.'
        );
        return;
      }

      const payload = {
        user_id: verifiedUser.user_id,
        km_id: verifiedUser.km_id,
        china_warehouse_id: seaChinaWarehouse.id,
        date_received: form.date_received,
        goods_description: description,
        supplier_phone: form.supplier_phone.trim() || null,
        tracking_number: form.tracking_number.trim() || null,
        quantity,
        cbm,
        photo_url: photoUrl,
        admin_remarks: form.admin_remarks.trim() || null,
        status: 'available',
        created_by: user?.id ?? null,
      };

      const { error } = await supabase.from('sea_freight_goods').insert(payload);

      if (error) {
        setSaveError(
          error.message ||
            'Failed to save received Sea goods. Apply supabase/sea_freight_goods.sql in Supabase.'
        );
        return;
      }

      setSaveMessage(
        `Saved SEA goods for ${verifiedUser.km_id} at ${seaChinaWarehouse.name}. Visible on the user's Sea Freight page.`
      );
      resetFormKeepUser();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save received Sea goods.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 md:p-8 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 min-h-screen text-white rounded-3xl shadow-2xl border border-purple-500/30 my-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-purple-800/60 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-400 bg-clip-text text-transparent">
            Sea Freight — Receive Goods
          </h1>
          <p className="text-xs md:text-sm text-purple-200 mt-1">
            Enter a KM-ID and record goods received at the Sea China Warehouse. Measurement is CBM
            (not KG).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/admin/air-freight"
            className="bg-cyan-800/65 hover:bg-cyan-700 text-cyan-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-cyan-500/30 shadow"
          >
            Air Freight
          </Link>
          <Link
            to="/admin/shipping-requests"
            className="bg-amber-800/65 hover:bg-amber-700 text-amber-100 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-amber-500/30 shadow"
          >
            Shipping Requests
          </Link>
          <AdminInsightLinks />
          <Link
            to="/admin"
            className="inline-flex items-center min-h-11 bg-purple-800/65 hover:bg-purple-700 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-purple-500/30 shadow"
          >
            ← Exchange Admin
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="bg-rose-700/80 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all border border-rose-500/30 shadow"
          >
            Log Out
          </button>
        </div>
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-amber-500/40 shadow-xl space-y-4">
        <div>
          <h2 className="text-sm font-bold text-amber-200 uppercase tracking-wider">
            Sea Freight Rate
          </h2>
          <p className="text-xs text-purple-300/80 mt-1">
            Published Sea Freight rate per CBM in NGN. Users can view this rate but cannot edit it.
            Saving the rate does not broadcast a message and does not change existing shipment
            snapshots.
          </p>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-amber-100/90 mb-1">
            Rate per CBM (NGN)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={seaFreightFeeInput}
            onChange={(e) => setSeaFreightFeeInput(e.target.value)}
            placeholder="e.g. 120000"
            className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-amber-500/40 focus:outline-none focus:border-amber-300 text-sm"
          />
        </div>
        {rateError ? (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {rateError}
          </p>
        ) : null}
        {rateMessage ? (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
            {rateMessage}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void saveSeaFreightRate()}
          disabled={savingRate}
          className="bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-bold"
        >
          {savingRate ? 'Saving...' : 'Save Sea Freight Rate'}
        </button>
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-sky-500/40 shadow-xl space-y-4">
        <div>
          <h2 className="text-sm font-bold text-sky-200 uppercase tracking-wider">
            Sea Freight Broadcast
          </h2>
          <p className="text-xs text-purple-300/80 mt-1">
            Publish an announcement to the user Sea Freight page. This is separate from saving the
            rate.
          </p>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-sky-100/90 mb-1">
            Broadcast message
          </label>
          <textarea
            value={broadcastInput}
            onChange={(e) => setBroadcastInput(e.target.value)}
            rows={4}
            placeholder="Message shown to all Sea Freight users"
            className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-sky-500/40 focus:outline-none focus:border-sky-300 text-sm resize-y min-h-[96px]"
          />
        </div>
        {broadcastError ? (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {broadcastError}
          </p>
        ) : null}
        {broadcastMessage ? (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
            {broadcastMessage}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void publishSeaBroadcast()}
          disabled={savingBroadcast}
          className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-bold"
        >
          {savingBroadcast ? 'Publishing...' : 'Publish Broadcast'}
        </button>
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-cyan-500/40 shadow-xl space-y-2">
        <h2 className="text-sm font-bold text-cyan-200 uppercase tracking-wider">
          Receiving warehouse
        </h2>
        {seaChinaWarehouse && derivedFreightType ? (
          <div className="text-xs space-y-1">
            <p className="font-bold text-white">{seaChinaWarehouse.name}</p>
            <p className="text-cyan-100/90">
              Freight type: <span className="font-extrabold uppercase">{derivedFreightType}</span>{' '}
              (automatic — not selectable)
            </p>
            {seaChinaWarehouse.address && (
              <p className="text-purple-200/80 whitespace-pre-line pt-1">
                {seaChinaWarehouse.address}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {warehouseLoadError || 'Loading Sea China Warehouse...'}
          </p>
        )}
      </div>

      <div className="p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 shadow-xl space-y-4">
        <div>
          <h2 className="text-sm font-bold text-purple-200 uppercase tracking-wider">
            1. Find user by KM ID
          </h2>
          <p className="text-xs text-purple-300/80 mt-1">
            Search and verify before creating a received-goods record.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={kmInput}
            onChange={(e) => {
              setKmInput(e.target.value);
              setVerifiedUser(null);
              setVerifyError(null);
            }}
            placeholder="KM-XXXX"
            className="flex-1 p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400 text-sm font-mono"
          />
          <button
            type="button"
            onClick={verifyKmId}
            disabled={verifying}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-bold"
          >
            {verifying ? 'Verifying...' : 'Verify KM ID'}
          </button>
        </div>
        {verifyError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {verifyError}
          </p>
        )}
        {verifiedUser && (
          <div className="text-xs bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-3 space-y-1">
            <p className="font-bold text-emerald-300">KM ID verified</p>
            <p className="text-emerald-100">
              <span className="font-mono font-bold">{verifiedUser.km_id}</span>
              {verifiedUser.full_name ? ` — ${verifiedUser.full_name}` : ''}
            </p>
            {verifiedUser.email && <p className="text-emerald-200/80">{verifiedUser.email}</p>}
          </div>
        )}
      </div>

      <form
        onSubmit={saveReceivedGoods}
        className={`p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 shadow-xl space-y-4 ${
          !verifiedUser ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <div>
          <h2 className="text-sm font-bold text-purple-200 uppercase tracking-wider">
            2. Received goods details
          </h2>
          <p className="text-xs text-purple-300/80 mt-1">
            {verifiedUser
              ? `Creating record for ${verifiedUser.km_id}`
              : 'Verify a KM ID to enable this form.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-bold text-purple-300">KM-ID</span>
            <input
              type="text"
              value={verifiedUser?.km_id || ''}
              readOnly
              className="w-full p-2.5 rounded-xl bg-slate-800/80 text-emerald-200 border border-purple-500/50 font-mono cursor-not-allowed"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">Date received</span>
            <input
              type="date"
              value={form.date_received}
              onChange={(e) => updateField('date_received', e.target.value)}
              required
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">Quantity</span>
            <input
              type="number"
              min="1"
              step="1"
              value={form.quantity}
              onChange={(e) => updateField('quantity', e.target.value)}
              required
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-bold text-purple-300">Description *</span>
            <textarea
              value={form.goods_description}
              onChange={(e) => updateField('goods_description', e.target.value)}
              required
              rows={3}
              placeholder="Describe the received Sea goods"
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">Supplier phone (optional)</span>
            <input
              type="text"
              value={form.supplier_phone}
              onChange={(e) => updateField('supplier_phone', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">Tracking number (optional)</span>
            <input
              type="text"
              value={form.tracking_number}
              onChange={(e) => updateField('tracking_number', e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">CBM *</span>
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={form.cbm}
              onChange={(e) => updateField('cbm', e.target.value)}
              required
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-bold text-purple-300">Photo upload (optional)</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-purple-200 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-purple-700 file:text-white file:text-xs file:font-semibold"
            />
            <span className="text-[10px] text-purple-400">
              Uses existing storage bucket (payment-receipts / sea-freight/).
            </span>
          </label>
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-bold text-purple-300">Remarks (optional)</span>
            <textarea
              value={form.admin_remarks}
              onChange={(e) => updateField('admin_remarks', e.target.value)}
              rows={2}
              placeholder="Notes visible to the user"
              className="w-full p-2.5 rounded-xl bg-slate-800 text-white border border-purple-500/50 focus:outline-none focus:border-cyan-400"
            />
          </label>
        </div>

        {saveError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {saveError}
          </p>
        )}
        {saveMessage && (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
            {saveMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSave}
          className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl text-xs font-bold"
        >
          {saving || uploadingPhoto ? 'Saving...' : 'Save received Sea goods'}
        </button>
      </form>

      <AdminSeaShipments />
    </div>
  );
}
