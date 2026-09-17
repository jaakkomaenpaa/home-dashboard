# Spotify

## Goal

Allow alarm actions to play one specific track on the user's Spotify account/device.

## Authentication

Use the current Spotify-recommended OAuth flow for native/public clients, typically Authorization Code with PKCE if supported/required.

Requirements:

- user signs in interactively;
- store tokens securely;
- refresh automatically;
- show disconnected/re-auth-required state when refresh is no longer possible.

Never put client secrets intended for confidential server apps into the mobile app.

Verify current Spotify scopes and playback requirements during implementation.

### Implemented authorization constraints

Home Hub uses Authorization Code with PKCE. The native redirect URI defaults to
`home-hub://spotify-callback` and may be configured at build time with
`EXPO_PUBLIC_SPOTIFY_REDIRECT_URI`; register the resulting URI exactly in the
Spotify developer dashboard. The public client ID and initial playlist ID may
likewise be supplied by `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` and
`EXPO_PUBLIC_SPOTIFY_DEFAULT_PLAYLIST_ID`. SQLite Settings values override the
client and playlist defaults. The app requests `playlist-read-private`,
`user-read-playback-state`, and `user-modify-playback-state`; it never embeds a
client secret. Public environment variables are embedded in the app and must
not contain secrets. Spotify Development Mode currently requires a Premium account
and is subject to Spotify's development-user and quota restrictions.

## Settings

User configures:

- Spotify connection;
- one playlist ID used for alarm track selection;
- default playback device.

Show available Spotify Connect devices where API permits.

## Track picker

Within alarm editor:

- load/search tracks from the configured playlist only;
- search locally over loaded playlist results or use provider-supported filtering;
- display track name, artist, album/artwork where useful;
- persist Spotify track ID/URI.

If playlist pagination is required, handle it.

The adapter uses the current `GET /playlists/{playlist_id}/items` endpoint and
follows every `next` page. Under current Development Mode rules, the playlist
must be owned by the authenticated user or the user must be a collaborator.
Normalized tracks are cached in SQLite for the alarm editor.

## Playback action

Action config:

- track ID/URI;
- optional device ID override.

If override is null, use configured default device.

Use Spotify player playback endpoint/behavior appropriate to the current API.

Only one track is required.
No v1 requirements for:

- volume;
- shuffle;
- repeat;
- fade.

## Failures

Examples:

- auth expired;
- device unavailable;
- account/playback eligibility;
- rate limit;
- network failure.

Return typed errors to alarm action runner so retryable and non-retryable failures can be distinguished.

## Diagnostics

Show:

- authenticated/disconnected;
- selected default device;
- playlist configured;
- last API success/error.

Do not log tokens.
