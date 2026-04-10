const request = require('supertest');

// Set environment variables before requiring the app
process.env.FRONTEND_URL = 'http://test-frontend.com';
process.env.APP_URL = 'http://test-app.com';
process.env.SUPABASE_URL = 'http://test-supabase.com';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

const app = require('../src/index');

describe('CORS Middleware', () => {
  it('should allow requests from http://localhost:3000', async () => {
    const res = await request(app)
      .options('/api/reviews')
      .set('Origin', 'http://localhost:3000');
    expect(res.status).not.toBe(500);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('should allow requests from FRONTEND_URL', async () => {
    const res = await request(app)
      .options('/api/reviews')
      .set('Origin', 'http://test-frontend.com');
    expect(res.status).not.toBe(500);
    expect(res.headers['access-control-allow-origin']).toBe('http://test-frontend.com');
  });

  it('should allow requests from APP_URL', async () => {
    const res = await request(app)
      .options('/api/reviews')
      .set('Origin', 'http://test-app.com');
    expect(res.status).not.toBe(500);
    expect(res.headers['access-control-allow-origin']).toBe('http://test-app.com');
  });

  it('should allow requests with no origin (e.g. curl, postman)', async () => {
    const res = await request(app).get('/api/reviews');
    expect(res.status).not.toBe(500);
  });

  it('should block requests from disallowed origins by not returning an allow-origin header', async () => {
    const res = await request(app)
      .options('/api/reviews')
      .set('Origin', 'http://malicious.com');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
