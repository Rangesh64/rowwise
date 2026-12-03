# ROWWISE

An interactive 3D stadium booking demo. Northline Park is fictional. The stadium and its 1,024 seats are rendered from geometry. Each seat has its own position, availability, and eye-level view.

## Run locally

Install Node.js 22 or later, then run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Without Supabase configuration, bookings use a browser demo shared by same-origin tabs on that browser. Clear the site's storage to reset it.

## Shared booking and Vercel

1. Create a Supabase project and apply the SQL migration in `supabase/migrations`.
2. Enable anonymous sign-ins in Supabase Auth for the demo. Public clients can read inventory. Only authenticated guests can call booking functions, and ownership is checked in the database.
3. Copy `.env.example` to `.env.local` and supply the project URL and publishable key. Add the same two values to the Vercel project before building.
4. Import this repository in Vercel as a Next.js project. Deploy, then use two separate browser profiles to try holding, releasing, and booking the same seat.

The database locks seats in a consistent order and uses its own clock to expire holds. The public feed exposes seat availability and expiration times. Hold ownership remains in a private schema. Group suggestions rank nearby adjacent seats and prefer similar prices. Checkout simulates a purchase.

## Structure

- `src/app` — application entry point and presentation.
- `src/features/venue` — physical seat layout and 3D renderer.
- `src/features/booking` — booking interface, availability, group recommendations, and data adapter.
- `src/lib` — shared service client.
- `supabase/migrations` — inventory, permissions, realtime publication, and booking transactions.

Before accepting real payments or traffic, configure permanent customer accounts, bot protection, and a payment provider. Replace Northline Park with measured venue geometry if presenting sightlines for a real venue.

## Presentation walkthrough

1. Open the matchday cover, choose a stand, and preview the simulated sightline. Choose seats to continue with that seat focused.
2. Use the arrow keys in the map and press V for the seat view. Find a group, then place a hold. In a second browser profile, inspect the same seat and its countdown.
3. Confirm the demo booking. Open Guest pass and refresh to retrieve tickets belonging to the signed-in guest. Returning to booking restores an unexpired hold from the database.
4. Open Match operations from the cover footer. Select a stand and run a quantity and discount projection. This is a planning simulation. Only the booking functions change inventory.
5. On localhost, start Ollama with llama3.2:3b available (or set OLLAMA_MODEL to another installed text model). Run the projection and choose the local briefing. The hosted site provides deterministic projections without needing a workstation connection.

Apply all SQL migrations in filename order to a new database. Existing Northline deployments need only the guest-pass migration for this release.
