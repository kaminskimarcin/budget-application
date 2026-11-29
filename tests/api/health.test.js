import request from 'supertest';
import { describe, expect, it } from 'vitest';

const API_URL = process.env.LIVE_APP_URL || 'http://localhost:8080';

describe('Integracja REST API - health, budżety i cele', () => {
  it('GET /health zwraca status UP aplikacji i bazy danych', async () => {
    const response = await request(API_URL)
      .get('/health')
      .expect('Content-Type', /application\/json/)
      .expect(200);

    expect(response.body.status).toBe('UP');
    expect(response.body.database.status).toBe('UP');
    expect(typeof response.body.version).toBe('string');
  });

  it.each(['/api/budgets', '/api/goals'])('GET %s zwraca tablicę JSON (200)', async (path) => {
    const response = await request(API_URL)
      .get(path)
      .expect('Content-Type', /application\/json/)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    for (const item of response.body) {
      expect(typeof item.id).toBe('number');
    }
  });

  it('GET nieistniejącego zasobu zwraca 404 w formacie JSON', async () => {
    const response = await request(API_URL)
      .get('/api/transactions/999999999')
      .expect('Content-Type', /application\/json/)
      .expect(404);

    expect(response.body).toEqual(expect.objectContaining({ status: 404, message: expect.any(String) }));
  });
});
