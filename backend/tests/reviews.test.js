const request = require('supertest');
const express = require('express');

let mockOrder;
let mockEqGet;
let mockSelectGet;

let mockSelectPost;
let mockEqPost;
let mockUpdate;

let mockFrom;

jest.mock('@supabase/supabase-js', () => {
  return {
    createClient: jest.fn(() => ({
      from: (table) => mockFrom ? mockFrom(table) : {}
    }))
  };
});

let mockPostReplyToReview;
jest.mock('../src/services/gbpService', () => {
  return {
    postReplyToReview: (...args) => mockPostReplyToReview(...args)
  };
});

// Mock console.error to keep test output clean
let consoleSpy;

const reviewsRouter = require('../src/routes/reviews');

const app = express();
app.use(express.json());
app.use('/api/reviews', reviewsRouter);

describe('Reviews API', () => {
  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockOrder = jest.fn();
    mockEqGet = jest.fn(() => ({ order: mockOrder }));
    mockSelectGet = jest.fn(() => ({ eq: mockEqGet }));

    mockSelectPost = jest.fn();
    mockEqPost = jest.fn(() => ({ select: mockSelectPost }));
    mockUpdate = jest.fn(() => ({ eq: mockEqPost }));

    mockFrom = jest.fn(() => ({
      select: mockSelectGet,
      update: mockUpdate
    }));

    mockPostReplyToReview = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
    consoleSpy.mockRestore();
  });

  describe('GET /:userId', () => {
    it('should return 200 and reviews for a specific user', async () => {
      mockOrder.mockResolvedValue({ data: [{ id: 1, text: 'Great' }], error: null });

      const res = await request(app).get('/api/reviews/user123');

      expect(res.statusCode).toEqual(200);
      expect(res.body).toEqual([{ id: 1, text: 'Great' }]);
      expect(mockFrom).toHaveBeenCalledWith('reviews');
      expect(mockSelectGet).toHaveBeenCalledWith('*');
      expect(mockEqGet).toHaveBeenCalledWith('user_id', 'user123');
      expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false });
    });

    it('should return 500 if there is a database error', async () => {
      mockOrder.mockResolvedValue({ data: null, error: new Error('DB Error') });

      const res = await request(app).get('/api/reviews/user123');

      expect(res.statusCode).toEqual(500);
      expect(res.body).toEqual({ error: 'Failed to fetch reviews' });
    });

    it('should return 500 on internal server error', async () => {
      mockOrder.mockRejectedValue(new Error('Internal'));

      const res = await request(app).get('/api/reviews/user123');

      expect(res.statusCode).toEqual(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
    });
  });

  describe('POST /post/:reviewId', () => {
    it('should return 400 if replyText is missing', async () => {
      const res = await request(app)
        .post('/api/reviews/post/review123')
        .send({});

      expect(res.statusCode).toEqual(400);
      expect(res.body).toEqual({ error: 'Review ID and replyText are required' });
    });

    it('should return 200 and success message on successful post', async () => {
      mockPostReplyToReview.mockResolvedValue({ success: true });
      mockSelectPost.mockResolvedValue({ data: [{ id: 'review123', status: 'Posted' }], error: null });

      const res = await request(app)
        .post('/api/reviews/post/review123')
        .send({ replyText: 'Thank you!' });

      expect(res.statusCode).toEqual(200);
      expect(res.body.message).toEqual('Response posted successfully');
      expect(res.body.review).toEqual({ id: 'review123', status: 'Posted' });

      expect(mockPostReplyToReview).toHaveBeenCalledWith('review123', 'Thank you!');
      expect(mockFrom).toHaveBeenCalledWith('reviews');
      expect(mockUpdate).toHaveBeenCalledWith({ status: 'Posted', ai_suggested_response: 'Thank you!' });
      expect(mockEqPost).toHaveBeenCalledWith('id', 'review123');
      expect(mockSelectPost).toHaveBeenCalled();
    });

    it('should return 500 if GBP API fails', async () => {
      mockPostReplyToReview.mockResolvedValue({ success: false });

      const res = await request(app)
        .post('/api/reviews/post/review123')
        .send({ replyText: 'Thank you!' });

      expect(res.statusCode).toEqual(500);
      expect(res.body).toEqual({ error: 'Failed to post reply to GBP' });
    });

    it('should return 500 if updating Supabase fails', async () => {
      mockPostReplyToReview.mockResolvedValue({ success: true });
      mockSelectPost.mockResolvedValue({ data: null, error: new Error('DB Update Error') });

      const res = await request(app)
        .post('/api/reviews/post/review123')
        .send({ replyText: 'Thank you!' });

      expect(res.statusCode).toEqual(500);
      expect(res.body).toEqual({ error: 'Failed to update review status' });
    });

    it('should return 500 on internal server error', async () => {
      mockPostReplyToReview.mockRejectedValue(new Error('Internal'));

      const res = await request(app)
        .post('/api/reviews/post/review123')
        .send({ replyText: 'Thank you!' });

      expect(res.statusCode).toEqual(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
    });
  });
});
