import { useEffect, useRef, useState } from 'react';
import type { Position, RiskLevel } from '@/core/domain/types';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { POSITIONS, RISKS, SORTS, type AthleteQuery, type AthleteSort } from '../lib/searchQuery';

export const SEARCH_DEBOUNCE_MS = 300;

const RISK_LABELS: Record<RiskLevel, string> = {
  high: 'High risk',
  elevated: 'Elevated',
  optimal: 'Optimal',
  low: 'Under-training',
  unknown: 'No data',
};

const SORT_LABELS: Record<AthleteSort, string> = {
  number: 'Shirt number',
  name: 'Name',
  acwr: 'ACWR (highest first)',
  age: 'Age',
};

interface AthleteSearchToolbarProps {
  query: AthleteQuery;
  onChange: (patch: Partial<AthleteQuery>, options?: { replace?: boolean }) => void;
}

/**
 * Presenter with one piece of local state: the text being typed.
 * The text reaches the URL (and therefore the API) only after the user has
 * stopped typing for 300 ms - the equivalent of RxJS debounceTime(300).
 */
export function AthleteSearchToolbar({ query, onChange }: AthleteSearchToolbarProps) {
  const [text, setText] = useState(query.q);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);

  // The latest props in a ref: the effect below must run only when the
  // debounced text changes, not when the URL (and with it `onChange`) changes.
  const latest = useRef({ query, onChange });
  latest.current = { query, onChange };

  // typed text -> URL (replace: one history entry per search, not per key)
  useEffect(() => {
    const { query: current, onChange: change } = latest.current;
    if (debounced !== current.q) change({ q: debounced }, { replace: true });
  }, [debounced]);

  // URL -> text (Back/Forward, a shared link, "Clear filters")
  useEffect(() => {
    setText(query.q);
  }, [query.q]);

  const hasFilters = query.q || query.position || query.risk || query.sort !== 'number';

  return (
    <div className="filters filters--wrap">
      <input
        className="filters__search"
        type="search"
        placeholder="Search by name or shirt number…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Search athletes"
      />
      <select
        value={query.position}
        onChange={(e) => onChange({ position: e.target.value as Position | '' })}
        aria-label="Filter by position"
      >
        <option value="">All positions</option>
        {POSITIONS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <select
        value={query.risk}
        onChange={(e) => onChange({ risk: e.target.value as RiskLevel | '' })}
        aria-label="Filter by risk"
      >
        <option value="">Any risk</option>
        {RISKS.map((r) => (
          <option key={r} value={r}>
            {RISK_LABELS[r]}
          </option>
        ))}
      </select>
      <select
        value={query.sort}
        onChange={(e) => onChange({ sort: e.target.value as AthleteSort })}
        aria-label="Sort by"
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>
            Sort: {SORT_LABELS[s]}
          </option>
        ))}
      </select>
      {hasFilters && (
        <button
          type="button"
          className="button button--ghost"
          onClick={() => {
            setText('');
            onChange({ q: '', position: '', risk: '', sort: 'number' });
          }}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
