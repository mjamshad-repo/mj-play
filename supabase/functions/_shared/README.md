# Shared validator

`validate.ts` here is generated from `src/lib/scores/validate.ts` by
`npm run sync:edge`. The rules must be identical on the client and the server:
the client copy gives immediate feedback, and this copy is the one that
actually decides.

Do not edit `validate.ts` in this directory — edit the source and re-run the
sync, which CI checks.
