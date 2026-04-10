const request = require('supertest');
const express = require('express');

let mockOrder;
let mockSelect;

jest.mock('@supabase/supabase-js', () => {
  const mSupabase = {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockImplementation(() => mockOrder ? mockOrder() : { data: [], error: null }),
    update: jest.fn().mockReturnThis(),
  };

  // For the POST route, the chain is update -> eq -> select
  mSupabase.update.mockReturnValue({
    eq: jest.fn().mockReturnValue({
      select: jest.fn().mockImplementation(() => mockSelect ? mockSelect() : { data: [], error: null })
    })
  });

  const createClientMock = jest.fn(() => mSupabase);
  return {
    createClient: createClientMock,
    _getMockClient: () => createClientMock
  };
});

jest.mock('../src/services/gbpService', () => ({
  postReplyToReview: jest.fn().mockResolvedValue({ success: true })
}));

const reviewsRouter = require('../src/routes/reviews');
const { _getMockClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());
app.use('/reviews', reviewsRouter);

describe('Reviews Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOrder = undefined;
    mockSelect = undefined;
  });

  it('GET /:userId uses anon key and auth header', async () => {
    mockOrder = () => Promise.resolve({ data: [{ id: 1, user_id: '123' }], error: null });

    const res = await request(app)
      .get('/reviews/123')
      .set('Authorization', 'Bearer fake-token');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1, user_id: '123' }]);

    const createClientMock = _getMockClient();
    expect(createClientMock).toHaveBeenCalledTimes(1);
    const args = createClientMock.mock.calls[0];

    expect(args[1]).toBe(process.env.SUPABASE_ANON_KEY || 'anon_key');
    expect(args[2].global.headers.Authorization).toBe('Bearer fake-token');
  });

  it('POST /post/:reviewId uses anon key and auth header', async () => {
    mockSelect = () => Promise.resolve({ data: [{ id: '456', status: 'Posted' }], error: null });

    const res = await request(app)
      .post('/reviews/post/456')
      .set('Authorization', 'Bearer fake-token')
      .send({ replyText: 'Thanks for the review!' });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Response posted successfully');

    const createClientMock = _getMockClient();
    expect(createClientMock).toHaveBeenCalledTimes(1);
    const args = createClientMock.mock.calls[0];
    expect(args[1]).toBe(process.env.SUPABASE_ANON_KEY || 'anon_key');
    expect(args[2].global.headers.Authorization).toBe('Bearer fake-token');
  });
});
