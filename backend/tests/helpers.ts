import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../src/app';

export const app = createApp();
export const api = () => request(app);

let counter = 0;

/** Registers a fresh user and returns a helper that sends authenticated requests. */
export async function signUp(name = 'Test User') {
  counter += 1;
  const email = `user${counter}-${Date.now()}@test.dev`;
  const res = await api().post('/api/auth/register').send({ name, email, password: 'secret123' }).expect(201);
  const token: string = res.body.token;
  const auth = { Authorization: `Bearer ${token}` };
  return {
    token,
    email,
    user: res.body.user as { id: string; name: string; email: string },
    get: (url: string) => api().get(url).set(auth),
    post: (url: string, body?: object) => api().post(url).set(auth).send(body),
    put: (url: string, body?: object) => api().put(url).set(auth).send(body),
    del: (url: string) => api().delete(url).set(auth),
  };
}

export const expense = (overrides: Record<string, unknown> = {}) => ({
  type: 'expense',
  amount: 250,
  category: 'Food',
  note: 'Lunch',
  date: Date.now(),
  ...overrides,
});

export const uuid = () => randomUUID();
