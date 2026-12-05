import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { formatVisitDay, groupPageViews, type DayGroup } from '../lib/visitDisplay';
import { AdminInsightLinks } from './AdminInsightLinks';

const WINDOW_DAYS = 30;

function utcDay(offset: number): string {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
  return start.toISOString().slice(0, 10);
}

export default function AdminVisits() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [groups, setGroups] = useState<DayGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = utcDay(0);

  async function load() {
    setLoading(true);
    setError(null);
    const { data, error: readError } = await supabase
      .from('site_page_day_counts')
      .select('view_day, page_path, view_count')
      .gte('view_day', utcDay(WINDOW_DAYS - 1))
      .order('view_day', { ascending: false });
    if (readError) {
      setGroups([]);
      setError('Visits could not be loaded. The database update may not have been applied yet.');
      setLoading(false);
      return;
    }
    setGroups(groupPageViews(Array.isArray(data) ? data : []));
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const todayGroup = groups.find((group) => group.day === today) ?? null;
  const windowTotal = groups.reduce((sum, group) => sum + group.total, 0);

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 md:p-8 bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 min-h-screen text-white rounded-3xl shadow-2xl border border-purple-500/30 my-4 sm:my-8 space-y-6">
      <div className="flex flex-col gap-4 border-b border-purple-800/60 pb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-400 bg-clip-text text-transparent">
            Visits
          </h1>
          <p className="text-xs md:text-sm text-purple-200 mt-1">
            How many times each page was opened, by day. These are totals only. They are not a list of people.
          </p>
          <p className="text-xs text-slate-300 mt-2">
            Opens are not sent to Telegram. There is no daily visit message.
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

      <section className="p-5 bg-slate-900/90 rounded-2xl border border-purple-500/40 space-y-1">
        <h2 className="text-xs uppercase tracking-wider text-purple-300 font-bold">Last {WINDOW_DAYS} days</h2>
        <p className="text-2xl font-extrabold text-white">{windowTotal.toLocaleString('en-GB')} page opens</p>
        <p className="text-sm text-purple-100">
          Today ({formatVisitDay(today)}): {(todayGroup?.total ?? 0).toLocaleString('en-GB')} page opens
        </p>
      </section>

      {error ? (
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>
      ) : null}

      {loading ? (
        <p className="text-xs text-purple-200">Loading visits…</p>
      ) : groups.length === 0 ? (
        <p className="text-xs text-purple-300/80 p-4 rounded-xl border border-purple-500/30 bg-slate-900/80">
          No page opens in the last {WINDOW_DAYS} days.
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.day} className="p-4 rounded-2xl border border-purple-500/30 bg-slate-900/80 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-white">{formatVisitDay(group.day)}</h2>
                <p className="text-sm font-semibold text-cyan-100">{group.total.toLocaleString('en-GB')} page opens</p>
              </div>
              <ul className="space-y-2">
                {group.pages.map((page) => (
                  <li key={page.path} className="flex items-center justify-between gap-3 min-h-11 border-t border-white/10 pt-2">
                    <span className="text-sm break-words">{page.label}</span>
                    <span className="text-sm font-bold tabular-nums shrink-0">{page.count.toLocaleString('en-GB')}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
