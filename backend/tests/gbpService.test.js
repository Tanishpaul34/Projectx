const { fetchNewReviews, postReplyToReview } = require('../src/services/gbpService');

describe('gbpService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('fetchNewReviews', () => {
    it('should return mock reviews after a network delay', async () => {
      const promise = fetchNewReviews();

      // Advance timers by the 1000ms delay used in fetchNewReviews
      jest.advanceTimersByTime(1000);

      const reviews = await promise;

      expect(Array.isArray(reviews)).toBe(true);
      expect(reviews.length).toBe(2);

      expect(reviews[0]).toHaveProperty('google_review_id');
      expect(reviews[0]).toHaveProperty('reviewer_name', 'Alex Johnson');
      expect(reviews[0]).toHaveProperty('rating', 5);
      expect(reviews[0]).toHaveProperty('review_text');
      expect(reviews[0]).toHaveProperty('created_at');

      expect(reviews[1]).toHaveProperty('google_review_id');
      expect(reviews[1]).toHaveProperty('reviewer_name', 'Sam Smith');
      expect(reviews[1]).toHaveProperty('rating', 2);
    });
  });

  describe('postReplyToReview', () => {
    it('should return a success response with a posted_at date after a network delay', async () => {
      const googleReviewId = 'test_review_123';
      const replyText = 'Thank you for your feedback!';

      const promise = postReplyToReview(googleReviewId, replyText);

      // Advance timers by the 500ms delay used in postReplyToReview
      jest.advanceTimersByTime(500);

      const response = await promise;

      expect(response).toEqual({
        success: true,
        posted_at: expect.any(String)
      });

      // Verify posted_at is a valid ISO date string
      const date = new Date(response.posted_at);
      expect(date.toISOString()).toBe(response.posted_at);
    });
  });
});
