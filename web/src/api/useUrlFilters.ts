import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * List filters kept in the page URL (?stage=…&croId=…), so a CRO can bookmark
 * or share a filtered view and Back/Forward work as expected.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const values = {} as Record<K, string>;
    for (const key of keys) values[key] = searchParams.get(key) ?? '';
    return values;
  }, [searchParams, keys]);

  const setFilter = useCallback(
    (key: K, value: string) =>
      setSearchParams(
        current => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true }
      ),
    [setSearchParams]
  );

  const clearFilters = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams]);

  /** "?stage=…&q=…" for the API, without empty values. */
  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    for (const key of keys) if (filters[key]) params.set(key, filters[key]);
    const text = params.toString();
    return text ? `?${text}` : '';
  }, [filters, keys]);

  const activeCount = keys.filter(key => filters[key]).length;
  return { filters, setFilter, clearFilters, queryString, activeCount };
}
