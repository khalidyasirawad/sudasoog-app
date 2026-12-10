# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Privacy policy

The privacy policy for the current app prototype is published at
[https://khalidyasirawad.github.io/sudasoog-app/](https://khalidyasirawad.github.io/sudasoog-app/).
The source page is in `docs/index.html`.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Feed ranking (demo)

The shared ranking core is in `src/lib/ranking.ts`. It combines relevance (30%), seven-day
popularity (20%), personalization (20%), proximity (10%), freshness (10%), and store quality
(10%). Seven-day popularity normalizes views, saves, and contacts against the current candidate
set, weighting them 20%, 35%, and 45%. Freshness uses a seven-day half-life. Missing location data
receives a neutral proximity score.

When a user has no saved-item affinity data, the score falls back to popularity (50%), proximity
(25%), and freshness (25%), so the feed remains populated. Paid items are only eligible for every
fifth position; when there are not enough organic candidates to fill the preceding positions, a
boosted item is held back rather than breaking the cap.

`src/lib/demo-ranking.ts` contains fixture metrics used by Home and Explore. Favorites currently
provide in-memory affinity only. These fixtures are not production analytics: this project does not
yet collect ranking events, persist affinities, refresh a scheduled Edge Function, or cache feed
scores. Production ranking should run server-side against verified event aggregates and return
RLS-protected feed results.

Run `node scripts/test-ranking.js` for focused score, cold-start, contact-order, boost-cap, and
Arabic-normalization checks. Run `node scripts/check-core-migration.js` to check RLS coverage and
critical migration safeguards.

## Database roles and core schema

The initial Supabase migration is `supabase/migrations/20261026130000_core_roles_and_schema.sql`.
It creates the buyer, store-owner, and admin roles; public/private user data; store applications;
stores, categories, products, ad plans, payments and an append-only credits ledger; analytics
events and daily store aggregates; favorites, saved searches and follows; conversations and
messages; reviews, reports, notifications, and banners. RLS is enabled for each created table.

New auth users receive a buyer profile. Store applications can only be submitted by buyers; an
admin approval promotes the applicant to store owner. Store owners can only manage their own store
and listings, cannot approve or boost listings, cannot change pricing/verification/ratings, and do
not have access to other stores' private data or analytics. Admin role and store/product approval
fields are protected by database triggers as well as RLS. Payment receipts remain pending until an
admin verifies them; credit changes are ledger inserts, never balance edits.

Client sessions cannot write raw ranking events or ledger entries. Send validated event ingestion,
ad purchases, credits, and approved listing/boost changes through trusted Edge Functions using the
service role; never ship the service-role key in the app. Event ingestion still needs rate limits
and server-side validation before it can power rankings. Store document paths also need a private
Storage bucket with matching owner/admin policies.

Apply the migration in the Supabase SQL Editor, or initialize/link the Supabase CLI project before
running `supabase db push`. Review the policies and grants against the project's actual Supabase
configuration and Storage buckets before exposing production data. This repository does not include
Supabase credentials or a local database, so the migration still needs to be applied and
integration-tested in a Supabase environment.

Account deletion needs a trusted server workflow that removes private contact data and deliberately
retains, anonymizes, transfers, or removes store, chat, review, and financial records. Restrictive
foreign keys prevent deleting an auth account while referenced operational records remain; do not
delete auth users directly until that retention workflow is implemented.

After creating the first administrator account, bootstrap its role once from the Supabase SQL
Editor (replace the placeholder, confirm exactly one matching account, and never run this from the
client):

```sql
update public.users
set role = 'admin'
where id = (
  select id
  from auth.users
  where email = 'ADMIN_EMAIL'
);
```
