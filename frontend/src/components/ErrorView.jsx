function describe(status) {
  if (status === 0) {
    return {
      icon: '📡',
      title: 'Brak połączenia z serwerem',
      hint: 'Sprawdź połączenie z internetem. Dane wczytają się ponownie, gdy sieć wróci.',
    };
  }
  if (status >= 502 && status <= 504) {
    return {
      icon: '🛠️',
      title: 'Usługa jest chwilowo niedostępna',
      hint: 'Serwer API lub baza danych nie odpowiada. Twoje dane są bezpieczne, spróbuj ponownie za chwilę.',
    };
  }
  if (status >= 500) {
    return {
      icon: '⚠️',
      title: 'Wystąpił błąd po stronie serwera',
      hint: 'Nie udało się pobrać danych, możliwa jest awaria bazy danych. Spróbuj ponownie za chwilę.',
    };
  }
  return {
    icon: '❗',
    title: 'Nie udało się pobrać danych',
    hint: 'Odśwież widok, a jeśli problem się powtarza, wróć tu później.',
  };
}

function ErrorView({ error, onRetry, retrying, retryLabel = 'Spróbuj ponownie' }) {
  const status = error?.status ?? -1;
  const { icon, title, hint } = describe(status);

  return (
    <div className="card error-view text-center" role="alert" data-testid="error-view">
      <div className="card-body py-5 px-4">
        <div className="display-5 mb-3" aria-hidden="true">
          {icon}
        </div>
        <h2 className="h5 fw-semibold mb-2">{title}</h2>
        <p className="text-body-secondary mb-3 mx-auto error-view-hint">{hint}</p>
        {error?.message && (
          <p className="small text-body-tertiary mb-4 text-break-any">
            Szczegóły: {error.message}
            {status > 0 && ` (kod ${status})`}
          </p>
        )}
        {onRetry && (
          <button type="button" className="btn btn-primary" onClick={onRetry} disabled={retrying}>
            {retrying && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {retrying ? 'Łączenie…' : retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export default ErrorView;
