# Security policy

LabourNet handles personal data of workers, including phone numbers, ID documents and optional face data. Please take security reports seriously and report them privately.

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's private reporting: go to the repository's **Security** tab and choose **Report a vulnerability**. Include what you found, how to reproduce it, and what you think the impact is.

We will acknowledge your report as soon as we can, keep you updated, and credit you when the fix is released if you want that.

## Things we care most about

- Authentication or authorization bypass (seeing or changing another user's jobs, bids, files or attendance)
- Leaks of phone numbers, documents, photos or face data
- Weaknesses in OTP and session handling
- Ways to fake attendance or check-in that bypass the server-side checks
- Injection, SSRF, or unsafe file upload and download
- The attendance cron endpoint (`/api/cron/attendance`) running without the secret

## Supported versions

The project is an early MVP. Only the latest `main` branch is supported.

## For contributors and deployers

- Never commit `.env`, real API keys, or real user data.
- The dev OTP code (`123456`) must stay disabled in production. It only works when `ALLOW_DEV_OTP=true` and `NODE_ENV` is not `production`.
- Set strong, unique values for `AUTH_SECRET`, `FACE_ENCRYPTION_KEY` and `CRON_SECRET`. Back up `FACE_ENCRYPTION_KEY` safely.
