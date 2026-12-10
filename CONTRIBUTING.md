# Contributing to LabourNet

Thanks for helping. LabourNet is an open-source marketplace for construction labour in Kerala. You don't have to be a programmer to contribute: translations, testing on real phones, and knowledge of how contractors and crews actually work are all valuable.

## Where to start

1. Read the [README](README.md) and [docs/STATUS.md](docs/STATUS.md). The status file lists what is unfinished and has a **good first issues** section.
2. Look at the open issues. If you want to take one, comment first so work isn't duplicated.
3. For anything larger than a small fix, **open an issue to discuss it before writing code**.

## Setting up

Follow [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). In short: Node 22+, PostgreSQL 16, `npm install`, copy `.env.example` to `.env`, then migrate, seed and `npm run dev`.

## Before you open a pull request

Run these. CI runs the first four.

```bash
npm run lint
npm run typecheck
npm test            # needs the labournet_test database; it is reset on every run
npm run build
npm run test:e2e    # browser tests; run these if you touched a user flow
```

- Add or update tests for behaviour you change. Anything touching money, authorization, geofencing or attendance **needs tests**.
- Keep pull requests focused: one change per PR.
- If you change the UI, attach screenshots of a phone-sized screen, in light and dark mode. You can regenerate the committed screenshots with `node scripts/screenshots.mjs`, but please don't commit hundreds of changed images for a small change.
- Update the docs if behaviour or setup changes.
- Write commit messages that say *why*, in the imperative ("Fix geofence check for low GPS accuracy").

## Project conventions

- **This is not the Next.js you may know.** Next.js 16 has breaking changes. Read the matching guide in `node_modules/next/dist/docs/` before using a Next API. (`proxy.ts` replaces `middleware.ts`, for example.) See [AGENTS.md](AGENTS.md).
- **Authorization lives on the server.** Every server action and data loader checks the session and the user's role and ownership. Never rely on hiding a button or on `proxy.ts` alone.
- **Validate all input** with zod at the server-action boundary.
- **Money is stored as integer paise**, never floats.
- **Mobile first.** Design for a 360px-wide Android phone, used outdoors with one hand, then scale up. Tap targets are at least 44px. Test light and dark mode.
- **Use the design system** in `components/ui/` and the tokens in `app/globals.css`. Don't copy another product's branding, icons or copy.
- **Plan for several languages.** Avoid fixed-width text boxes. Malayalam, Hindi and Bengali strings are longer than English.
- **Keep secrets out of the repo.** Use `.env` (gitignored). Never put real keys in tests or screenshots.

## Worker data and privacy

Workers' data, especially face data, is sensitive.

- Collect the minimum, and say plainly what it is used for.
- Consent must be explicit and available in the worker's language, with a non-biometric alternative.
- Never log embeddings, photos, phone numbers or OTP codes in production code paths.
- A face mismatch must never reduce someone's pay on its own. It goes to human review.

Contributions that weaken these rules won't be accepted.

## Reporting bugs and ideas

Use the issue templates. For security problems, don't open a public issue: see [SECURITY.md](SECURITY.md).

## Conduct

Everyone taking part must follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
