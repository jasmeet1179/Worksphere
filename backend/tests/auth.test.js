import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

const person = { name: 'Test User', email: 'test@example.com', password: 'Password123', organizationName: 'Test Org' };

describe('authentication', () => {
  it('signs up, creating an organization with an admin', async () => {
    const res = await request(app).post('/api/auth/signup').send(person);
    expect(res.status).toBe(201);
    expect(res.body.data.organization.role).toBe('ADMIN');
  });

  it('rejects a weak password', async () => {
    const res = await request(app).post('/api/auth/signup').send({ ...person, password: 'short' });
    expect(res.status).toBe(400);
  });

  it('rejects a duplicate email', async () => {
    await request(app).post('/api/auth/signup').send(person);
    const res = await request(app).post('/api/auth/signup').send(person);
    expect(res.status).toBe(409);
  });

  it('logs in and returns a token, but never the password hash', async () => {
    await request(app).post('/api/auth/signup').send(person);
    const res = await request(app).post('/api/auth/login').send({ email: person.email, password: person.password });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('refuses a wrong password with the same message as an unknown email', async () => {
    await request(app).post('/api/auth/signup').send(person);
    const wrong = await request(app).post('/api/auth/login').send({ email: person.email, password: 'WrongPass123' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('/me needs a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('a used refresh token cannot be used again (reuse detection)', async () => {
    await request(app).post('/api/auth/signup').send(person);
    const login = await request(app).post('/api/auth/login').send({ email: person.email, password: person.password });
    const oldCookie = login.headers['set-cookie'][0].split(';')[0];

    const first = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(first.status).toBe(200);

    const replay = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(replay.status).toBe(401);
  });
});