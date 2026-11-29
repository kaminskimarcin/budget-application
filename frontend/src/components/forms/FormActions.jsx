import { useOnlineStatus } from '../../hooks/useOnlineStatus';

function FormActions({ saving, editing, onCancel }) {
  const online = useOnlineStatus();

  return (
    <div className="col-12 d-flex gap-2 justify-content-end">
      <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={saving}>
        Anuluj
      </button>
      <button
        type="submit"
        className="btn btn-primary"
        disabled={saving || !online}
        title={online ? undefined : 'Brak połączenia z internetem'}
        data-testid="submit-btn"
      >
        {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
        {saving ? 'Zapisywanie…' : !online ? 'Brak sieci' : editing ? 'Zapisz zmiany' : 'Dodaj'}
      </button>
    </div>
  );
}

export default FormActions;
