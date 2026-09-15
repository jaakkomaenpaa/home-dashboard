# Diagnostics

## Goal

Make a permanently mounted personal appliance debuggable without attaching a development computer for every failure.

## Health summary

Show:

- app version/build;
- database schema version;
- internet status;
- local IP if available;
- Spotify: connected, default device, last success/error;
- Motion: listener running, port, last valid event;
- WiZ: reachable/total devices, last refresh;
- Weather: last success, stale/error;
- Transit: last success, stale/error.

## Logs

Bounded in-app log.

Fields:

- timestamp;
- severity;
- category;
- concise message;
- safe details.

Categories:

- system
- database
- motion
- alarm
- wiz
- spotify
- weather
- transit
- backup

## Privacy/security

Never log:

- OAuth access/refresh tokens;
- shared secrets;
- backup passphrases/keys;
- full Authorization headers;
- sensitive provider credentials.

Redact URLs/query parameters if they may contain secrets.

## Retention

Use a bounded policy, e.g.:

- max 2,000–5,000 rows;
- prune older than 14–30 days;
  or an equivalent bounded design.

## User actions

- refresh/run connection tests;
- view/filter logs;
- clear logs;
- copy/export sanitized diagnostics if easy to implement.

Diagnostics export is optional for v1.
