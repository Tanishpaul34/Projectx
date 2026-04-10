// Fetcher for Google Business Profile Reviews
const fetchNewReviews = async () => {
  const accountId = process.env.GBP_ACCOUNT_ID;
  const locationId = process.env.GBP_LOCATION_ID;
  const accessToken = process.env.GBP_ACCESS_TOKEN;

  if (!accountId || !locationId || !accessToken) {
    console.warn("Missing GBP credentials. Cannot fetch reviews.");
    return [];
  }

  try {
    const url = `https://mybusiness.googleapis.com/v4/accounts/${accountId}/locations/${locationId}/reviews`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.error(`Failed to fetch GBP reviews: ${response.status} ${response.statusText}`);
      return [];
    }

    const data = await response.json();
    const reviews = data.reviews || [];

    // Map the incoming payload to our expected review structure
    return reviews.map(review => ({
      google_review_id: review.reviewId,
      reviewer_name: review.reviewer?.displayName || "Anonymous",
      rating: review.starRating ? mapStarRating(review.starRating) : 0,
      review_text: review.comment || "",
      created_at: review.createTime || new Date().toISOString()
    }));
  } catch (error) {
    console.error("Error fetching GBP reviews:", error);
    return [];
  }
};

const mapStarRating = (starRating) => {
  const ratings = {
    'ONE': 1,
    'TWO': 2,
    'THREE': 3,
    'FOUR': 4,
    'FIVE': 5
  };
  return ratings[starRating] || 0;
};

// Poster for Google Business Profile Reply
const postReplyToReview = async (googleReviewId, replyText) => {
  const accountId = process.env.GBP_ACCOUNT_ID;
  const locationId = process.env.GBP_LOCATION_ID;
  const accessToken = process.env.GBP_ACCESS_TOKEN;

  if (!accountId || !locationId || !accessToken) {
    console.warn("Missing GBP credentials. Cannot post reply.");
    return { success: false, error: "Missing GBP credentials" };
  }

  try {
    // Determine the review name, full resource name might already be provided or just the ID
    let reviewName = googleReviewId;
    if (!reviewName.startsWith('accounts/')) {
        reviewName = `accounts/${accountId}/locations/${locationId}/reviews/${googleReviewId}`;
    }

    const url = `https://mybusiness.googleapis.com/v4/${reviewName}/reply`;
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        comment: replyText
      })
    });

    if (!response.ok) {
      console.error(`Failed to post reply to GBP: ${response.status} ${response.statusText}`);
      return { success: false, error: `Failed with status ${response.status}` };
    }

    const data = await response.json();
    return { success: true, posted_at: data.updateTime || new Date().toISOString() };
  } catch (error) {
    console.error(`Error posting reply for review ${googleReviewId}:`, error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  fetchNewReviews,
  postReplyToReview
};
