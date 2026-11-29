import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

const API_URL = process.env.LIVE_APP_URL || 'http://localhost:8080';
const api = () => request(API_URL);

const today = new Date().toISOString().slice(0, 10);
const newTransaction = {
  date: today,
  description: `Test API ${Date.now()}`,
  category: 'Testy API',
  amount: -12.5,
  type: 'EXPENSE',
};

let createdId;

afterAll(async () => {
  if (createdId) {
    await api().delete(`/api/transactions/${createdId}`);
  }
});

describe('Integracja REST API - /api/transactions', () => {
  it('GET zwraca listę transakcji (200, application/json)', async () => {
    const response = await api()
      .get('/api/transactions')
      .expect('Content-Type', /application\/json/)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    for (const transaction of response.body.slice(0, 5)) {
      expect(transaction).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          description: expect.any(String),
          category: expect.any(String),
          amount: expect.any(Number),
          type: expect.stringMatching(/^(INCOME|EXPENSE)$/),
        }),
      );
    }
  });

  it('POST tworzy transakcję (201, nagłówek Location, id w odpowiedzi)', async () => {
    const response = await api()
      .post('/api/transactions')
      .send(newTransaction)
      .expect('Content-Type', /application\/json/)
      .expect(201);

    expect(response.headers.location).toMatch(/\/api\/transactions\/\d+$/);
    expect(response.body).toHaveProperty('id');
    expect(typeof response.body.id).toBe('number');
    expect(response.body.description).toBe(newTransaction.description);
    expect(response.body.amount).toBe(newTransaction.amount);
    createdId = response.body.id;
  });

  it('GET /{id} zwraca utworzony rekord (200)', async () => {
    const response = await api()
      .get(`/api/transactions/${createdId}`)
      .expect('Content-Type', /application\/json/)
      .expect(200);

    expect(response.body).toMatchObject({ ...newTransaction, id: createdId });
  });

  it('PUT aktualizuje transakcję (200)', async () => {
    const changed = { ...newTransaction, description: `${newTransaction.description} (edycja)`, amount: -20 };
    const response = await api().put(`/api/transactions/${createdId}`).send(changed).expect(200);

    expect(response.body.description).toBe(changed.description);
    expect(response.body.amount).toBe(-20);
  });

  it('POST z pustym body zwraca 400 i listę błędów pól', async () => {
    const response = await api()
      .post('/api/transactions')
      .send({})
      .expect('Content-Type', /application\/json/)
      .expect(400);

    expect(response.body.status).toBe(400);
    expect(response.body.fieldErrors).toEqual(
      expect.objectContaining({
        date: expect.any(String),
        description: expect.any(String),
        category: expect.any(String),
        amount: expect.any(String),
        type: expect.any(String),
      }),
    );
  });

  it('POST wydatku z dodatnią kwotą zwraca 400 (walidacja biznesowa)', async () => {
    const response = await api()
      .post('/api/transactions')
      .send({ ...newTransaction, amount: 10 })
      .expect(400);

    expect(response.body.fieldErrors).toHaveProperty('amount');
  });

  it('DELETE usuwa transakcję (204), a ponowny GET zwraca 404', async () => {
    await api().delete(`/api/transactions/${createdId}`).expect(204);
    const response = await api()
      .get(`/api/transactions/${createdId}`)
      .expect('Content-Type', /application\/json/)
      .expect(404);

    expect(response.body.status).toBe(404);
    createdId = undefined;
  });
});
