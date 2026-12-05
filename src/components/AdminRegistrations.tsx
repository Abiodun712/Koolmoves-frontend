import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { formatRegistrationTime } from '../lib/registrationDisplay';
import { supabase } from '../lib/supabaseClient';
import { AdminInsightLinks } from './AdminInsightLinks';

type RegistrationRow = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  km_id: string | null;
  registered_at: string | null;
};

const LIST_LIMIT = 200;

function text(value: string | null | undefined, empty: string): string {
  const trimmed = value?.trim() ?? '';
  return trimmed || empty;
}

export default function AdminRegistrations() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [rows, setRows] = useState<RegistrationRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    const { data, error: readError } = await supabase
      .from('profiles')
      .select('user_id, full_name, email, phone, km_id, registered_at')
      .order('registered_at', { ascending: false, nullsFirst: false })
      .limit(LIST_LIMIT);
    if (readError) {
      setRows([]);
      setTruncated(false);
      setError('Registrations could not be loaded. The database update may not have been applied yet.');
      setLoading(false);
      return;
    }
    const list = Array.isArray(data) ? (data as RegistrationRow[]) : [];
    setRows(list);
    setTruncated(list.length >= LIST_LIMIT);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => {
      const hay = [row.full_name, row.email, row.phone, row.km_id].join(' ').toLowerCase();
      return hay.includes(needle);
    });
  }, [rows, search]);

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 md:p-8 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 min-h-screen text-white rounded-3xl shadow-2xl border border-purple-500/30 my-4 sm:my-8 space-y-6">
      <div className="flex flex-col gap-4 border-b border-purple-800/60 pb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-400 bg-clip-text text-transparent">
            Registrations
          </h1>
          <p className="text-xs md:text-sm text-purple-200 mt-1">
            Customers who verified their email and saved a profile. Each card shows the name, email, phone, KM ID, and the time the profile was saved.
          </p>
          <p className="text-xs text-slate-300 mt-2">
            A private Telegram alert is sent to the admin chats when that profile is saved. It is not posted to the public channel.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <AdminInsightLinks />
          <Link
            to="/admin"
            className="inline-flex items-center min-h-11 bg-purple-800/65 hover:bg-purple-700 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold border border-purple-500/30"
          >
            ← Exchange Admin
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center min-h-11 bg-purple-800/65 hover:bg-purple-700 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold border border-purple-500/30"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate('/login'));
            }}
            className="inline-flex items-center min-h-11 bg-rose-700/80 hover:bg-rose-600 text-white px-4 py-2 rounded-xl text-xs font-semibold border border-rose-500/30"
          >
            Log Out
          </button>
        </div>
      </div>

      <label className="block space-y-1.5">
        <span className="text-[10px] uppercase tracking-wider text-purple-300 font-bold">Search</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name, email, phone, or KM ID"
          autoComplete="off"
          className="w-full bg-slate-950/60 border border-slate-700 rounded-xl px-4 h-12 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-pink-400"
        />
      </label>

      {error ? (
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>
      ) : null}
      {truncated ? (
        <p className="text-xs text-purple-200">Showing the latest {LIST_LIMIT} registrations.</p>
      ) : null}

      {loading ? (
        <p className="text-xs text-purple-200">Loading registrations…</p>
      ) : visible.length === 0 ? (
        <p className="text-xs text-purple-300/80 p-4 rounded-xl border border-purple-500/30 bg-slate-900/80">
          {rows.length === 0 ? 'No registrations yet.' : 'No registration matches that search.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((row) => {
            const when = formatRegistrationTime(row.registered_at);
            return (
              <li key={row.user_id} className="p-4 rounded-2xl border border-purple-500/30 bg-slate-900/80">
                <dl className="grid grid-cols-1 gap-3 text-sm">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-purple-300">Name</dt>
                    <dd className="font-semibold break-words">{text(row.full_name, 'Name not provided')}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-purple-300">Email</dt>
                    <dd className="break-all">{text(row.email, 'Email not provided')}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-purple-300">Phone</dt>
                    <dd className="break-all">{text(row.phone, 'Phone not provided')}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-purple-300">KM ID</dt>
                    <dd className="font-mono font-bold text-pink-200 break-all">{text(row.km_id, 'KM ID not provided')}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wider text-purple-300">Time</dt>
                    <dd>
                      {row.registered_at ? (
                        <time dateTime={row.registered_at}>{when}</time>
                      ) : (
                        when
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
