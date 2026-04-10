🎯 **What:** Removed commented-out `cron.schedule` and the unused `node-cron` import in `backend/src/worker.js`.

💡 **Why:** The comment is unused and duplicated logic from `index.js`. Removing dead code improves code readability, maintainability, and overall code health.

✅ **Verification:** Verified the removal by reading the updated file and successfully ran the backend test suite (`npm run test --prefix backend`) which passed, proving no functionality is broken.

✨ **Result:** A cleaner, more maintainable `worker.js` with no dead code or unused dependencies.
