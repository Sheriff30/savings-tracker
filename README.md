# Savings Tracker

Goals to save for, alone or together, and an honest word on whether you will make it.

**Live:** https://savings-tracker-mu-henna.vercel.app

## What it does

- Goals with a target and a deadline, deposits with a note, and money taken out when life happens
- What a year of months brought, every goal by how far it has come, filtered and sorted in the address
- **Will you make it?** The pace of the last months, the day it leads to, and a slider for "what if it were more"
- A sum that goes in by itself every week or month, and stops when the goal is reached
- **Save together:** send a link, and each puts in what they can. Everybody sees who gave what; only the owner can change the goal

## How it is built

- Angular 22 without zones: standalone components, signals, `resource`, signal forms
- Supabase for accounts and data. The key in `environment.ts` is the project's public one, made to be seen: Row Level Security is what protects the data.
- Angular CDK for dialogs and menus, Tailwind CSS 4, Transloco in English and Arabic, light and dark
- **Money is whole cents,** in the browser and in the database, and an amount is read without ever becoming a fraction
- **Never less than nothing:** a trigger adds up the goal under a lock, so two people can't take out the same dollar
- **What goes in by itself needs no server of its own:** a visit adds what came due since the last one, each on its own day
- **A link is not a key to the database:** the tables are closed, and a function lets in whoever has the code
- **The design** is a Frontend Mentor challenge, followed closely; the plan, the withdrawals and saving together are ours

## Run it

```bash
pnpm install
pnpm dev
```

Put your Supabase project's URL and publishable key in `src/environments`. Run `supabase/migrations` on the project, add the `savings` schema under **Settings → Data API → Exposed schemas**, and turn on **Authentication → Sign In / Up → Allow anonymous sign-ins** for the demo.

`pnpm check` runs the formatting, lint, tests and the build.
