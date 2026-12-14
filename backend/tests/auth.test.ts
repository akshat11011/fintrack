import { describe, expect, it } from 'vitest';
import { api, signUp } from './helpers';

describe('auth', () => {
  it('registers a user and never returns the password hash', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' })
      .expect(201);

    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: expect.any(String), name: 'Asha', email: 'asha@example.com', currency: 'INR' });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('rejects a duplicate email with 409', async () => {
    const u = await signUp();
    const res = await api().post('/api/auth/register').send({ name: 'Again', email: u.email, password: 'secret123' });
    expect(res.status).toBe(409);
  });

  it('validates input with readable messages', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/name/);
    expect(res.body.message).toMatch(/email/);
    expect(res.body.message).toMatch(/password/);
  });

  it('logs in with the right password (email is case-insensitive)', async () => {
    const u = await signUp();
    const res = await api().post('/api/auth/login').send({ email: u.email.toUpperCase(), password: 'secret123' }).expect(200);
    expect(res.body.user.email).toBe(u.email);
  });

  it('gives the same error for wrong password and unknown email', async () => {
    const u = await signUp();
    const wrong = await api().post('/api/auth/login').send({ email: u.email, password: 'nope' });
    const unknown = await api().post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('protects routes: no token or a bad token gets 401', async () => {
    await api().get('/api/auth/me').expect(401);
    await api().get('/api/transactions').set('Authorization', 'Bearer garbage').expect(401);
  });

  it('returns the current user from /me', async () => {
    const u = await signUp('Ravi Kumar');
    const res = await u.get('/api/auth/me').expect(200);
    expect(res.body.user.name).toBe('Ravi Kumar');
  });
});
