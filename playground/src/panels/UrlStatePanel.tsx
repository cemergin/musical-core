// UrlStatePanel — exercise lib.readUrlState's generic Tab parameter.
//
// Defines a tiny TabUnion `'a' | 'b' | 'c'`, supplies an isTab
// predicate + tabAliases (mapping 'home' → 'a'), and re-parses the
// current URL search whenever the user clicks a button to set tab.

import { useCallback, useEffect, useState } from 'react';
import { lib } from 'musical-core';

type TabUnion = 'a' | 'b' | 'c';

const isTab = (v: string): v is TabUnion => v === 'a' || v === 'b' || v === 'c';
const tabAliases: Readonly<Record<string, TabUnion>> = {
  home: 'a',
  about: 'b',
};
// All "ids" are valid seeds in this demo so the pattern field round-trips.
const seedExists = (_id: string) => true;

export function UrlStatePanel() {
  const [search, setSearch] = useState(() => window.location.search);
  const [parsed, setParsed] = useState(() =>
    lib.readUrlState<TabUnion>(window.location.search, { isTab, tabAliases, seedExists })
  );

  const refresh = useCallback(() => {
    const s = window.location.search;
    setSearch(s);
    setParsed(lib.readUrlState<TabUnion>(s, { isTab, tabAliases, seedExists }));
  }, []);

  // popstate so back/forward updates display.
  useEffect(() => {
    const fn = () => refresh();
    window.addEventListener('popstate', fn);
    return () => window.removeEventListener('popstate', fn);
  }, [refresh]);

  const setUrl = (qs: string) => {
    const url = new URL(window.location.href);
    url.search = qs;
    window.history.pushState({}, '', url.toString());
    refresh();
  };

  const setTab = (tab: TabUnion) => {
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    setUrl(`?${params.toString()}`);
  };

  const setAlias = () => {
    const params = new URLSearchParams(window.location.search);
    params.set('tab', 'home');
    setUrl(`?${params.toString()}`);
  };

  const setPattern = (p: string) => {
    const params = new URLSearchParams(window.location.search);
    if (p === '') params.delete('pattern'); else params.set('pattern', p);
    setUrl(`?${params.toString()}`);
  };

  const clear = () => setUrl('');

  return (
    <div className="panel">
      <h2>UrlStatePanel — readUrlState&lt;TabUnion&gt;</h2>
      <p className="kv">
        Generic Tab type = <code>'a' | 'b' | 'c'</code>; alias map
        rewrites <code>tab=home</code> → <code>'a'</code>; unknown
        tab values fall through to null.
      </p>

      <h3>Buttons</h3>
      <div className="row">
        <button type="button" onClick={() => setTab('a')}>Set tab=a</button>
        <button type="button" onClick={() => setTab('b')}>Set tab=b</button>
        <button type="button" onClick={() => setTab('c')}>Set tab=c</button>
        <button type="button" onClick={() => setAlias()}>Set tab=home (alias→a)</button>
        <button type="button" onClick={() => setUrl('?tab=invalid')}>Set tab=invalid (→null)</button>
        <button type="button" onClick={() => setPattern('seed-1')}>Set pattern=seed-1</button>
        <button type="button" onClick={() => setPattern('')}>Clear pattern</button>
        <button type="button" onClick={clear}>Clear all</button>
      </div>

      <h3>Live state</h3>
      <div className="kv">window.location.search<strong>{search || '(empty)'}</strong></div>
      <div className="kv">parsed.tab<strong>{parsed.tab ?? '(null)'}</strong></div>
      <div className="kv">parsed.pattern<strong>{parsed.pattern ?? '(null)'}</strong></div>
      <div className="kv">parsed.detail<strong>{parsed.detail ?? '(null)'}</strong></div>
    </div>
  );
}
