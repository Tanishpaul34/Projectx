const request = require('supertest');
const express = require('express');

let mockOrder;
let mockUpdateSelect;

// We need to differentiate between the select/eq/order chain and the update/eq/select chain
jest.mock('@supabase/supabase-js', () => {
  return {
    createClient: () => ({
      from: jest.fn().mockImplementation((table) => ({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            order: (...args) => mockOrder(...args),
          }),
        }),
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            select: (...args) => mockUpdateSelect(...args),
          }),
        }),
      })),
    }),
  };
});


// Mock GBP service
jest.mock('../../src/services/gbpService', () => ({
  postReplyToReview: jest.fn()
}));

// Set env vars before requiring the router
process.env.SUPABASE_URL = 'http://mock.supabase';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-key';

const reviewsRouter = require('../../src/routes/reviews');
const { postReplyToReview } = require('../../src/services/gbpService');

const app = express();
app.use(express.json());
app.use('/api/reviews', reviewsRouter);

describe('Reviews API', () => {
  beforeEach(() => {
    mockOrder = jest.fn();
    mockUpdateSelect = jest.fn();
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  describe('GET /api/reviews/:userId', () => {
    it('should return 500 when Supabase query returns an error object', async () => {
      mockOrder.mockResolvedValueOnce({
        data: null,
        error: { message: 'Database query failed' }
      });

      const res = await request(app).get('/api/reviews/123');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Failed to fetch reviews' });
      expect(console.error).toHaveBeenCalled();
    });

    it('should return 500 when Supabase query throws an exception', async () => {
      mockOrder.mockRejectedValueOnce(new Error('Network error'));

      const res = await request(app).get('/api/reviews/123');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
      expect(console.error).toHaveBeenCalled();
    });

    it('should return 200 and reviews when query is successful', async () => {
      const mockReviews = [{ id: 1, text: 'Great service' }];
      mockOrder.mockResolvedValueOnce({
        data: mockReviews,
        error: null
      });

      const res = await request(app).get('/api/reviews/123');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(mockReviews);
    });
  });

  describe('POST /api/reviews/post/:reviewId', () => {
    it('should return 400 when replyText is missing', async () => {
      const res = await request(app).post('/api/reviews/post/123').send({});
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Review ID and replyText are required' });
    });

    it('should return 500 when GBP service fails to post reply', async () => {
      postReplyToReview.mockResolvedValueOnce({ success: false });

      const res = await request(app).post('/api/reviews/post/123').send({ replyText: 'Thanks' });

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Failed to post reply to GBP' });
    });

    it('should return 500 when Supabase update returns an error', async () => {
      postReplyToReview.mockResolvedValueOnce({ success: true });
      mockUpdateSelect.mockResolvedValueOnce({
        data: null,
        error: { message: 'DB Update failed' }
      });

      const res = await request(app).post('/api/reviews/post/123').send({ replyText: 'Thanks' });

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Failed to update review status' });
      expect(console.error).toHaveBeenCalled();
    });

    it('should return 500 when Supabase update throws an exception', async () => {
      postReplyToReview.mockResolvedValueOnce({ success: true });
      mockUpdateSelect.mockRejectedValueOnce(new Error('Network timeout'));

      const res = await request(app).post('/api/reviews/post/123').send({ replyText: 'Thanks' });

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
      expect(console.error).toHaveBeenCalled();
    });

    it('should return 200 and success message when everything succeeds', async () => {
      postReplyToReview.mockResolvedValueOnce({ success: true });
      mockUpdateSelect.mockResolvedValueOnce({
        data: [{ id: '123', status: 'Posted', ai_suggested_response: 'Thanks' }],
        error: null
      });

      const res = await request(app).post('/api/reviews/post/123').send({ replyText: 'Thanks' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        message: 'Response posted successfully',
        review: { id: '123', status: 'Posted', ai_suggested_response: 'Thanks' }
      });
    });
  });
});
