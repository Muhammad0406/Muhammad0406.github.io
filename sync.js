/* Cloud sync + push reminders (optional).
   The app is offline-first: it always reads and writes localStorage. This module only copies changes
   to and from your Supabase account, and registers this device for reminder notifications.

   Sections: pure helpers (unit-tested in Node) · engine (sign-in, sync loop, push) */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ pure helpers */
  const iso = (t) => new Date(t).toISOString();
  const ms = (s) => Date.parse(s);

  // local block -> database row
  function toRow(b, userId) {
    return {
      user_id: userId, id: b.id, title: b.title, date: b.date, start_time: b.start, end_time: b.end,
      logo_type: b.logoType, done: !!b.done, repeat: b.repeat || [], done_dates: b.doneDates || [],
      skip_dates: b.skipDates || [], deleted: false, updated_at: iso(b.updatedAt)
    };
  }
  // a deleted block is stored as a tombstone row so the delete reaches other devices
  function tombstoneRow(t, userId) {
    return {
      user_id: userId, id: t.id, title: '(deleted)', date: '2000-01-01', start_time: '00:00', end_time: '00:01',
      logo_type: 'ultraman', done: false, repeat: [], done_dates: [], skip_dates: [], deleted: true, updated_at: iso(t.updatedAt)
    };
  }
  // database row -> local block
  function fromRow(r) {
    return {
      id: r.id, title: r.title, date: r.date, start: r.start_time, end: r.end_time, logoType: r.logo_type,
      done: !!r.done, repeat: (r.repeat || []).map(Number), doneDates: r.done_dates || [], skipDates: r.skip_dates || [],
      updatedAt: ms(r.updated_at)
    };
  }

  /* Merge rows pulled from the server into the local state. Newest edit wins, per block.
     Mutates `state` ({blocks, deleted}); returns true when anything changed locally. */
  function mergeRemote(state, rows) {
    let changed = false;
    for (const r of rows) {
      const remoteTs = ms(r.updated_at);
      const bi = state.blocks.findIndex((b) => b.id === r.id);
      const ti = state.deleted.findIndex((t) => t.id === r.id);
      const localTs = bi >= 0 ? state.blocks[bi].updatedAt : ti >= 0 ? state.deleted[ti].updatedAt : -1;
      if (remoteTs < localTs) continue;                       // our version is newer: it gets pushed instead
      if (remoteTs === localTs) continue;                     // same edit, nothing to do
      if (r.deleted) {
        if (bi >= 0) { state.blocks.splice(bi, 1); changed = true; }
        if (ti >= 0) state.deleted.splice(ti, 1);
      } else {
        const nb = fromRow(r);
        if (bi >= 0) state.blocks[bi] = nb; else state.blocks.push(nb);
        if (ti >= 0) state.deleted.splice(ti, 1);
        changed = true;
      }
    }
    return changed;
  }

  function mergeSettings(state, row) {
    if (!row) return false;
    const remoteTs = ms(row.updated_at);
    if (remoteTs > (state.goalUpdatedAt || 0)) {
      state.dailyGoal = row.daily_goal;
      state.goalUpdatedAt = remoteTs;
      return true;
    }
    return false;
  }

  /* What still needs uploading. lastPushed = 0 means "never synced": send everything. */
  function pending(state, lastPushed) {
    const newer = (x) => lastPushed === 0 || x.updatedAt > lastPushed;
    return {
      blocks: state.blocks.filter(newer),
      tombs: state.deleted.filter(newer),
      goal: (state.goalUpdatedAt || 0) > 0 && (lastPushed === 0 || state.goalUpdatedAt > lastPushed)
    };
  }

  const b64ToU8 = (b64) => {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };

  /* ------------------------------------------------------------------ engine */
  function create(opts) {
    const cfg = opts.config || {};
    const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
    const REMIND_KEY = 'myDailyTimetable.remind';
    let client = null, user = null, timer = null, running = false, rerun = false, pushRefreshed = false;

    const info = { enabled, user: null, syncing: false, lastSync: null, error: null, remind: loadRemind() };
    const emit = () => { if (opts.onStatus) opts.onStatus({ ...info }); };

    function loadRemind() {
      try { return JSON.parse(localStorage.getItem(REMIND_KEY) || 'null') || { minutes: 0 }; } catch (e) { return { minutes: 0 }; }
    }
    function storeRemind(minutes) {
      info.remind = { minutes };
      try { localStorage.setItem(REMIND_KEY, JSON.stringify(info.remind)); } catch (e) { /* ignore */ }
    }
    const metaKey = () => `myDailyTimetable.sync.${user.id}`;
    const readMeta = () => { try { return JSON.parse(localStorage.getItem(metaKey()) || 'null') || { lastPull: null, lastPushed: 0 }; } catch (e) { return { lastPull: null, lastPushed: 0 }; } };
    const writeMeta = (m) => { try { localStorage.setItem(metaKey(), JSON.stringify(m)); } catch (e) { /* ignore */ } };

    function friendly(err) {
      const msg = (err && (err.message || err.error_description)) || String(err);
      if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return 'No internet connection. Changes are saved on this device and will sync later.';
      if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.';
      if (/already registered|already been registered/i.test(msg)) return 'That email already has an account. Try signing in.';
      if (/email not confirmed/i.test(msg)) return 'Please confirm your email first (check your inbox), then sign in.';
      if (/password should be at least/i.test(msg)) return 'Password must be at least 6 characters.';
      if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
      return msg;
    }

    function loadLib() {
      return new Promise((resolve, reject) => {
        if (root.supabase && root.supabase.createClient) return resolve();
        const s = document.createElement('script');
        s.src = 'vendor/supabase.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load the sync library.'));
        document.head.appendChild(s);
      });
    }

    /* ---- sync ---- */
    async function pull(meta) {
      let cursor = meta.lastPull || '1970-01-01T00:00:00Z';
      let all = [];
      for (;;) {
        const { data, error } = await client.from('blocks').select('*').gt('server_ts', cursor).order('server_ts', { ascending: true }).limit(1000);
        if (error) throw error;
        all = all.concat(data);
        if (data.length < 1000) break;
        cursor = data[data.length - 1].server_ts;
      }
      const { data: settings, error: sErr } = await client.from('settings').select('*').maybeSingle();
      if (sErr) throw sErr;
      return { rows: all, settings };
    }

    async function syncNow() {
      if (!client || !user) return;
      if (running) { rerun = true; return; }
      running = true; info.syncing = true; info.error = null; emit();
      try {
        const meta = readMeta();
        const firstSync = !meta.lastPull;
        const { rows, settings } = await pull(meta);

        // merge (synchronously, against the freshest state, in case the user edited while we were waiting)
        let st = opts.getState();
        let changed = false;
        if (st.seeded && firstSync && (rows.length || settings)) { st.blocks = []; st.deleted = []; changed = true; }   // untouched sample data: the account wins
        changed = mergeRemote(st, rows) || changed;
        changed = mergeSettings(st, settings) || changed;
        if (rows.length) meta.lastPull = rows[rows.length - 1].server_ts;

        // push what is newer here
        st = opts.getState();
        const pushStart = Date.now();
        const p = pending(st, meta.lastPushed);
        const out = [...p.blocks.map((b) => toRow(b, user.id)), ...p.tombs.map((t) => tombstoneRow(t, user.id))];
        for (let i = 0; i < out.length; i += 200) {
          const { error } = await client.from('blocks').upsert(out.slice(i, i + 200), { onConflict: 'user_id,id' });
          if (error) throw error;
        }
        if (p.goal) {
          const { error } = await client.from('settings').upsert({ user_id: user.id, daily_goal: st.dailyGoal, updated_at: iso(st.goalUpdatedAt) }, { onConflict: 'user_id' });
          if (error) throw error;
        }
        meta.lastPushed = pushStart;
        // forget tombstones that are old and already uploaded
        const cutoff = pushStart - 30 * 864e5;
        opts.getState().deleted = opts.getState().deleted.filter((t) => t.updatedAt > cutoff);
        writeMeta(meta);

        info.lastSync = Date.now();
        opts.commit(changed);
        if (!pushRefreshed) { pushRefreshed = true; refreshPushRow().catch(() => {}); }
      } catch (err) {
        info.error = friendly(err);
      } finally {
        running = false; info.syncing = false; emit();
        if (rerun) { rerun = false; schedule(); }
      }
    }

    function schedule() {
      if (!client || !user) return;
      clearTimeout(timer);
      timer = setTimeout(syncNow, 1500);       // batch quick edits into one round trip
    }

    /* ---- sign in / out ---- */
    function handleSession(session) {
      const next = session && session.user ? session.user : null;
      if ((next && next.id) === (user && user.id)) { user = next; return; }
      user = next;
      pushRefreshed = false;
      info.user = next ? { id: next.id, email: next.email } : null;
      info.lastSync = null; info.error = null;
      emit();
      if (user) syncNow();
    }

    async function init() {
      if (!enabled) return;
      try {
        await loadLib();
        client = root.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
        });
        client.auth.onAuthStateChange((event, session) => { setTimeout(() => handleSession(session), 0); });
        const { data } = await client.auth.getSession();
        handleSession(data.session);
        emit();
        window.addEventListener('online', schedule);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
        setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
      } catch (err) {
        info.error = friendly(err); emit();
      }
    }

    async function signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(friendly(error));
    }
    async function signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw new Error(friendly(error));
      return { needsConfirm: !data.session };
    }
    async function resetPassword(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw new Error(friendly(error));
    }
    async function signOut() {
      try { await syncNow(); } catch (e) { /* best effort */ }
      await disablePush().catch(() => {});
      await client.auth.signOut();
      try { Object.keys(localStorage).filter((k) => k.startsWith('myDailyTimetable.sync.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
      if (opts.onSignedOut) opts.onSignedOut();
    }

    /* ---- push reminders ---- */
    async function enablePush(minutes) {
      if (!user) throw new Error('Sign in first.');
      if (!cfg.vapidPublicKey) throw new Error('Reminders are not set up yet (missing VAPID key in config.js).');
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        throw new Error('This browser cannot receive reminders. On Android use Chrome. On iPhone, add the app to the Home Screen first.');
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the browser settings, then try again.');
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(cfg.vapidPublicKey) });
      const j = sub.toJSON();
      const { error } = await client.from('push_subscriptions').upsert({
        user_id: user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', remind_minutes: minutes
      }, { onConflict: 'endpoint' });
      if (error) throw new Error(friendly(error));
      storeRemind(minutes); emit();
    }
    async function disablePush() {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          if (client && user) await client.from('push_subscriptions').delete().eq('endpoint', endpoint);
        }
      } catch (e) { /* nothing to remove */ }
      storeRemind(0); emit();
    }
    // keeps the saved time zone / minutes current (e.g. after travelling)
    async function refreshPushRow() {
      if (!info.remind.minutes || !user || !('serviceWorker' in navigator)) return;
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) { storeRemind(0); emit(); return; }                // the browser dropped it
      await client.from('push_subscriptions').update({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', remind_minutes: info.remind.minutes }).eq('endpoint', sub.endpoint);
    }
    async function testPush() {
      const { data } = await client.auth.getSession();
      if (!data.session) throw new Error('Sign in first.');
      let res;
      try {
        res = await fetch(`${cfg.supabaseUrl}/functions/v1/send-reminders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}`, apikey: cfg.supabaseAnonKey },
          body: JSON.stringify({ test: true })
        });
      } catch (e) { throw new Error(friendly(e)); }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Server error ${res.status}`);
      return body;
    }

    return { init, schedule, syncNow, signIn, signUp, signOut, resetPassword, enablePush, disablePush, testPush, info: () => ({ ...info }), enabled };
  }

  const api = { toRow, tombstoneRow, fromRow, mergeRemote, mergeSettings, pending, create };
  root.TimetableSync = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
