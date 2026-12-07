# Admin is a role on the user's MongoDB document

A user is an Admin when their document in the `users` collection has `role: 'admin'`, set by running `npm run make-admin <email>` on the server. After checking the Firebase ID token, Express loads the user document and rejects Admin routes for anyone without the role. We chose this over Firebase custom claims because revoking takes effect on the next request, not after a token refresh (up to an hour), and because the user document is loaded anyway for the profile. Supersedes ADR-0002.
