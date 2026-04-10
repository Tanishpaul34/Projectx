const cron = require('node-cron');
const { fetchNewReviews, postReplyToReview } = require('./services/gbpService');
const { analyzeReviewAndDraftResponse } = require('./services/aiService');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const processReviews = async () => {
  console.log('Running background job to process reviews...');
  try {
    // 1. Fetch businesses/users that have active profiles
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('id, brand_voice, approval_mode');

    if (profileError) {
      console.error('Error fetching profiles:', profileError);
      return;
    }

    if (!profiles || profiles.length === 0) {
      console.log('No profiles found to process reviews for.');
      return;
    }

    // 2. Fetch new reviews for each business
    for (const profile of profiles) {
      console.log(`Processing reviews for user: ${profile.id}`);
      const newReviews = await fetchNewReviews();

      if (!newReviews || newReviews.length === 0) {
        continue;
      }

      // Check which reviews already exist in a single query
      const reviewIds = newReviews.map(r => r.google_review_id);
      const { data: existingReviews, error: existingError } = await supabase
        .from('reviews')
        .select('google_review_id')
        .in('google_review_id', reviewIds);

      if (existingError) {
        console.error('Error fetching existing reviews:', existingError);
        continue;
      }

      const existingReviewIds = new Set(existingReviews.map(r => r.google_review_id));

      const reviewsToProcess = newReviews.filter(r => {
        if (existingReviewIds.has(r.google_review_id)) {
          console.log(`Review ${r.google_review_id} already exists. Skipping.`);
          return false;
        }
        return true;
      });

      if (reviewsToProcess.length === 0) {
        continue;
      }

      console.log(`Analyzing ${reviewsToProcess.length} reviews concurrently...`);

      // 3. Analyze sentiment and generate a response concurrently
      const analysisPromises = reviewsToProcess.map(async (review) => {
        const analysis = await analyzeReviewAndDraftResponse(review.review_text, profile.brand_voice);

        let status = 'Pending';
        if (profile.approval_mode === 'Fully Autonomous') {
          const postResult = await postReplyToReview(review.google_review_id, analysis.drafted_response);
          if (postResult.success) {
            status = 'Posted';
          }
        }

        return {
          user_id: profile.id,
          google_review_id: review.google_review_id,
          review_text: review.review_text,
          reviewer_name: review.reviewer_name,
          rating: review.rating,
          sentiment: analysis.sentiment,
          sentiment_score: analysis.sentiment_score,
          key_topics: analysis.key_topics,
          urgency: analysis.urgency,
          ai_suggested_response: analysis.drafted_response,
          status: status
        };
      });

      const processedReviews = await Promise.all(analysisPromises);

      // 4. Bulk save reviews and AI analysis to database
      if (processedReviews.length > 0) {
        const { error: insertError } = await supabase
          .from('reviews')
          .insert(processedReviews);

        if (insertError) {
          console.error(`Error bulk saving ${processedReviews.length} reviews:`, insertError);
        } else {
          console.log(`Successfully bulk saved ${processedReviews.length} reviews.`);
        }
      }
    }

    console.log('Finished processing reviews.');
  } catch (err) {
    console.error('Error in review processing job:', err);
  }
};

// Run the job every 30 minutes
// cron.schedule('*/30 * * * *', processReviews);

module.exports = {
  processReviews
};
