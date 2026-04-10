🎯 **What:**
Removed the usage of `SUPABASE_SERVICE_ROLE_KEY` in `backend/src/routes/reviews.js`. Replaced the static, global Supabase client initialization with a helper function `getSupabaseClient(req)` that uses `SUPABASE_ANON_KEY` and forwards the user's `Authorization` header (`req.headers.authorization`) for each request.

⚠️ **Risk:**
Using the `SUPABASE_SERVICE_ROLE_KEY` in the client context completely bypasses Row Level Security (RLS) policies in Supabase. Any operations routed through the `reviews` endpoint were executing with full admin privileges, which is a critical security vulnerability. An attacker could potentially abuse endpoints (or leverage minor logic bugs) to read, modify, or delete any user's review data, expanding their blast radius across the whole database table.

🛡️ **Solution:**
By initializing `createClient` using `SUPABASE_ANON_KEY` and explicitly passing the `Authorization` header from the incoming request `req.headers.authorization`, all database calls executed within these endpoints now run under the identity of the authenticated user. Supabase will enforce RLS policies correctly for these calls, eliminating the service role bypass vulnerability. Comprehensive tests were added to ensure the `getSupabaseClient` logic acts correctly per request and forwards the necessary credentials securely.
