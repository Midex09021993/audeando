# Sound Index

A catalog of shared listening rooms. Browse, observe, and study sound with intention.

## What this is

Sound Index is a React + Vite app where people gather in listening rooms and share
tracks. Rooms have a shared queue, chat, presence, and voice chat; playlists can be
imported, edited, saved, and shared publicly.

## Pages

- `/` — landing
- `/browse`, `/rooms` — discover rooms
- `/rooms/:id` — a live listening room (queue, chat, voice)
- `/playlists` — the signed-in user's playlists
- `/p/:slug` — a public playlist
- `/auth`, `/reset-password` — account access

## Stack

- Vite, TypeScript, React 18
- Tailwind CSS v3 + shadcn/ui
- TanStack Query
- Lovable Cloud (database, auth, storage) and edge functions for YouTube search,
  playlist import, album art, and discovery refresh

## Running locally

```sh
npm install
npm run dev
```

## Checks

```sh
npm run lint
npm run test
```
