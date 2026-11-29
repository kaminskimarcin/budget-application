import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, transactionsApi } from './client';

function stubNetwork({ online = true, fetchImpl }) {
  vi.stubGlobal('navigator', { onLine: online });
  vi.stubGlobal('fetch', vi.fn(fetchImpl));
}

describe('api client - odporność na błędy sieci', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('zgłasza czytelny błąd, gdy serwer nie odpowiada w limicie czasu', async () => {
    stubNetwork({ fetchImpl: () => Promise.reject(new DOMException('timeout', 'TimeoutError')) });
    await expect(transactionsApi.list()).rejects.toMatchObject({ status: 0, message: 'Serwer nie odpowiedział w ciągu 15 s.' });
  });

  it('rozpoznaje brak internetu', async () => {
    stubNetwork({ online: false, fetchImpl: () => Promise.reject(new TypeError('Failed to fetch')) });
    await expect(transactionsApi.list()).rejects.toMatchObject({ status: 0, message: 'Brak połączenia z internetem.' });
  });

  it('dla odpowiedzi 503 bez JSON zwraca komunikat o niedostępności usługi', async () => {
    stubNetwork({ fetchImpl: () => Promise.resolve(new Response('<html>Service Unavailable</html>', { status: 503 })) });
    const error = await transactionsApi.list().catch((err) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(503);
    expect(error.message).toBe('Serwer API jest niedostępny. Spróbuj ponownie za chwilę.');
  });

  it('przekazuje komunikat i błędy pól z odpowiedzi 400', async () => {
    const body = { message: 'Niepoprawne dane wejściowe', fieldErrors: { description: 'Opis może mieć maksymalnie 255 znaków' } };
    stubNetwork({ fetchImpl: () => Promise.resolve(Response.json(body, { status: 400 })) });
    await expect(transactionsApi.create({})).rejects.toMatchObject({ status: 400, fieldErrors: body.fieldErrors });
  });
});
