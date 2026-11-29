import { useCallback, useEffect, useState } from 'react';

export function useApiData(loader) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    () =>
      loader()
        .then((result) => {
          setData(result);
          setError(null);
        })
        .catch((err) => setError({ status: err.status ?? -1, message: err.message }))
        .finally(() => setLoading(false)),
    [loader],
  );

  useEffect(() => {
    load();
  }, [load]);

  const reload = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  useEffect(() => {
    if (!error) return undefined;
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, [error, reload]);

  return { data, error, loading, reload };
}
