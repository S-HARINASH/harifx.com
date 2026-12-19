# Harifx

Multi-market trading journal and prop account tracker. Includes custom strategies, trade screenshots, position sizing, monthly PNG performance cards, side-by-side comparisons, and separate visitor permissions.

## Hosting

This source runs on Cloudflare Workers with D1 for records and R2 for proof images. GitHub Pages alone cannot run the authenticated API. A fresh installation starts with an empty database. No journal records, login details, images from traders, or production credentials are included.

## First deployment

Use Node.js 22.13 or later. From a clean checkout run these commands.

```sh
npm ci
npx wrangler login
npx wrangler d1 create harifx
npx wrangler r2 bucket create harifx-proof
```

In wrangler.jsonc replace the placeholder database_id with the ID from D1. Keep the DB and BUCKET binding names. If using existing resources, match their names and ID instead. R2 should remain private. Check your hosting plan before enabling any paid services.

```sh
npx wrangler d1 migrations apply DB --remote
npm run deploy
npx wrangler secret put HARIFX_OWNER_KEY
```

Set an independent random activation key of 32–128 characters using the secret prompt. Never put it in Git. On the deployed site choose Owner and enter the activation key to reserve the harifx administrator profile. Choose a different main password, save your single-use recovery codes, then remove the activation key with `npx wrangler secret delete HARIFX_OWNER_KEY`. Public registration cannot claim that username.

## Continuous deployment

Commit the updated database ID and connect this repository's main branch to the harifx Worker through Workers Builds. Use `npm run build` as the build command and `npx wrangler deploy` as the deployment command. Review and apply any future database migrations separately before publishing dependent changes. Configure a custom domain in the Worker's Domains & Routes after verifying DNS ownership.

## Local development

Use a separate local activation key in .dev.vars. Run `npx wrangler d1 migrations apply DB --local` and `npm run dev`. Use `npm run build && npx wrangler deploy --dry-run` to check deployment packaging.

## Journal portability

Use Journal → Import & backup to download a private backup. Restore into the same username on a new deployment. Accounts, permissions, and recovery credentials for signing in are separate between deployments. Never commit backups.

Analytics use recorded closed trades. Returns in R require a recorded risk basis. Prop firm rules are estimates and must be verified against each purchased agreement.
