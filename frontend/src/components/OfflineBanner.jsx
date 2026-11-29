import { useOnlineStatus } from '../hooks/useOnlineStatus';

function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div className="container" data-testid="offline-banner">
      <div className="alert alert-warning d-flex align-items-center gap-2 shadow-sm" role="status">
        <span aria-hidden="true">📴</span>
        <span>
          <strong>Brak połączenia z internetem.</strong> Zapisywanie i usuwanie jest wstrzymane, dane odświeżą się
          automatycznie po powrocie sieci.
        </span>
      </div>
    </div>
  );
}

export default OfflineBanner;
