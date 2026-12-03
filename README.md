# ROWWISE

A demonstration event discovery and seat-booking product. The venues and event names are illustrative; seat layouts and sightlines are simulated, not official venue data. Demo checkout collects no payment.

## Run locally

Use Node 22 or later. Copy `.env.example` to `.env.local`, set the two public Supabase values for a project with the migrations in `supabase/migrations`, then run `npm install` and `npm run dev`.

`npm run typecheck`, `npm test`, and `npm run build` verify the project. The venue migration seeds five event inventories, including the original Northline football demonstration. Apply migrations in numerical order to a new database. Existing Northline bookings are retained when the event inventory migration is applied to the original project.

The local itinerary uses `OLLAMA_URL` and `OLLAMA_MODEL`. A hosted deployment needs a secured, reachable model endpoint. Without one, the itinerary page reports that generation is unavailable; seat booking continues normally.

## Demonstration

Start at `/`, select Cricket, open Bengaluru under lights, choose a group, hold seats for five minutes, and finish demo checkout. The booking appears in `/bookings`. Visit `/organizer/studio` to play the isolated release timeline. The public `/organizer` page is a read-only report and offer projection; it does not modify inventory. Organizer write permissions and production release scheduling are not included.

The database holds and confirms groups atomically and requires an authenticated Supabase identity. The browser obtains an anonymous identity for the fast guest booking flow. Email and Google account screens are available; provider configuration and session transfer should be checked for each deployment.
