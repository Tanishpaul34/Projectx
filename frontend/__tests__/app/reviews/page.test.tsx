import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Reviews from '@/app/reviews/page';
import { createClient } from '@/utils/supabase/client';

// Mock Supabase client
jest.mock('@/utils/supabase/client', () => ({
  createClient: jest.fn(),
}));

const mockGetUser = jest.fn();
(createClient as jest.Mock).mockReturnValue({
  auth: {
    getUser: mockGetUser,
  },
});

// Mock fetch
global.fetch = jest.fn();

describe('Reviews Page', () => {
  const mockUser = { id: 'test-user-id' };
  const mockReviews = [
    {
      id: 'review-1',
      reviewer_name: 'John Doe',
      rating: 5,
      created_at: '2023-01-01T00:00:00.000Z',
      sentiment: 'Positive',
      review_text: 'Great experience!',
      key_topics: ['service', 'quality'],
      ai_suggested_response: 'Thank you for your feedback!',
      status: 'Pending',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock implementation
    mockGetUser.mockResolvedValue({ data: { user: mockUser } });
    (global.fetch as jest.Mock).mockImplementation((_url: string) => {
      if (_url.includes(`/api/reviews/${mockUser.id}`)) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockReviews),
        });
      }
      if (_url.includes('/api/reviews/post/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ review: { ...mockReviews[0], status: 'Posted' } }),
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    // Mock window.alert
    window.alert = jest.fn();
  });

  it('renders loading state initially', async () => {
    let resolveGetUser: (value: unknown) => void;
    mockGetUser.mockReturnValue(new Promise((resolve) => {
      resolveGetUser = resolve;
    }));

    const { asFragment } = render(<Reviews />);
    expect(screen.getByText('Loading reviews...')).toBeInTheDocument();
    expect(asFragment()).toMatchSnapshot();

    resolveGetUser({ data: { user: mockUser } });
    await waitFor(() => expect(screen.queryByText('Loading reviews...')).not.toBeInTheDocument());
  });

  it('renders empty state when no reviews are found', async () => {
    (global.fetch as jest.Mock).mockImplementationOnce((_url) => {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
    });

    const { asFragment } = render(<Reviews />);

    await waitFor(() => {
      expect(screen.getByText('No reviews found. The background worker will fetch them automatically.')).toBeInTheDocument();
    });

    expect(asFragment()).toMatchSnapshot();
  });

  it('renders a list of reviews', async () => {
    const { asFragment } = render(<Reviews />);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    expect(screen.getByText('"Great experience!"')).toBeInTheDocument();
    expect(screen.getByText('Positive')).toBeInTheDocument();
    expect(asFragment()).toMatchSnapshot();
  });

  it('handles sending a response successfully', async () => {
    render(<Reviews />);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    const sendButton = screen.getByText('Send Response');

    // Mock the textarea value since it's read directly from DOM in handleSendResponse
    const textarea = document.getElementById(`response-review-1`) as HTMLTextAreaElement;
    expect(textarea).toBeInTheDocument();
    fireEvent.change(textarea, { target: { value: 'Thank you for your feedback!' } });

    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reviews/post/review-1'),
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ replyText: 'Thank you for your feedback!' }),
        })
      );
    });

    await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Response posted successfully!');
    });
  });

  it('handles API error when sending a response', async () => {
     (global.fetch as jest.Mock).mockImplementation((_url: string) => {
      if (_url.includes(`/api/reviews/${mockUser.id}`)) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockReviews),
        });
      }
      if (_url.includes('/api/reviews/post/')) {
        return Promise.resolve({
          ok: false,
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(<Reviews />);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    const sendButton = screen.getByText('Send Response');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reviews/post/review-1'),
        expect.anything()
      );
    });

    await waitFor(() => {
        expect(window.alert).toHaveBeenCalledWith('Failed to post response');
    });
  });
});
