// StoragePanel — exercise lib/db.ts (Dexie factory) and lib/storage.ts.
//
// Defines a tiny `notes` table, exercises makeDatabase, lets the user
// add/clear notes, and round-trips a localStorage key/value below.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { lib } from 'musical-core';
import type Dexie from 'dexie';

interface Note {
  id?: number;
  body: string;
  createdAt: number;
}

interface NotesDb extends Dexie {
  notes: Dexie.Table<Note, number>;
}

export function StoragePanel() {
  const db = useMemo<NotesDb>(() => {
    return lib.makeDatabase('musical-core-playground', {
      1: { notes: '++id, createdAt' },
    }) as NotesDb;
  }, []);

  const [notes, setNotes] = useState<Note[]>([]);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await db.notes.orderBy('createdAt').reverse().toArray();
      setNotes(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [db]);

  useEffect(() => {
    void refresh();
    const interval = setInterval(() => { void refresh(); }, 1500);
    return () => clearInterval(interval);
  }, [refresh]);

  const addNote = async () => {
    if (!body.trim()) return;
    await db.notes.add({ body: body.trim(), createdAt: Date.now() });
    setBody('');
    await refresh();
  };

  const clearAll = async () => {
    await db.notes.clear();
    await refresh();
  };

  // localStorage round-trip
  const [lsKey, setLsKey] = useState('playground_demo_key');
  const [lsValue, setLsValue] = useState('hello musical-core');
  const [lsRead, setLsRead] = useState<string | null>(null);
  const lsGet = () => {
    try { setLsRead(localStorage.getItem(lsKey)); } catch (e) {
      setLsRead(`(error: ${e instanceof Error ? e.message : String(e)})`);
    }
  };
  const lsSet = () => { try { localStorage.setItem(lsKey, lsValue); lsGet(); } catch { /* ignore */ } };
  const lsDel = () => { try { localStorage.removeItem(lsKey); lsGet(); } catch { /* ignore */ } };

  return (
    <div className="panel">
      <h2>StoragePanel — Dexie factory + localStorage</h2>

      <h3>Dexie (via lib.makeDatabase)</h3>
      <div className="row">
        <label>note body<input type="text" value={body} style={{ width: 240 }}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void addNote(); }} /></label>
        <button type="button" onClick={() => void addNote()}>Add note</button>
        <button type="button" onClick={() => void clearAll()}>Clear all</button>
      </div>
      {error && <div className="notice warn">{error}</div>}
      <div className="kv" style={{ marginBottom: 6 }}>
        {notes.length} {notes.length === 1 ? 'row' : 'rows'} (poll every 1.5s)
      </div>
      <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 4 }}>
        {notes.length === 0 ? (
          <div className="kv" style={{ padding: 8 }}>(no notes)</div>
        ) : (
          notes.map((n) => (
            <div key={n.id} className="kv" style={{ padding: '4px 8px', borderBottom: '1px solid #222' }}>
              <strong>#{n.id}</strong> {new Date(n.createdAt).toLocaleTimeString()} — {n.body}
            </div>
          ))
        )}
      </div>

      <h3>localStorage round-trip</h3>
      <div className="row">
        <label>key<input type="text" value={lsKey} onChange={(e) => setLsKey(e.target.value)} /></label>
        <label>value<input type="text" value={lsValue} onChange={(e) => setLsValue(e.target.value)} /></label>
        <button type="button" onClick={lsSet}>Set</button>
        <button type="button" onClick={lsGet}>Get</button>
        <button type="button" onClick={lsDel}>Delete</button>
      </div>
      <div className="kv">read value<strong>{lsRead === null ? '(null)' : lsRead}</strong></div>
    </div>
  );
}
