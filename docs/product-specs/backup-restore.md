# Backup and Restore

## Goals

- allow recovery from tablet replacement/reset;
- keep app independent from a backend;
- make schema evolution manageable.

## Standard backup

Includes:

- non-secret settings;
- WiZ devices/groups/scenes;
- alarms/actions;
- transit stops/filters;
- Spotify playlist/default-device IDs;
- other durable user configuration.

May optionally include alarm history, but history is not required for configuration recovery.

Does not include:

- access/refresh tokens;
- motion shared secret;
- sensitive API credentials.

## Full backup

Explicit user action.
May include secure-store values.

Preferred: encrypt the secrets/full payload using a user-provided passphrase and a standard authenticated encryption construction available safely on Android/Expo.

If safe encryption is not ready, do not export secrets in plaintext by default. It is acceptable for v1 to ship standard backup first and mark full-secret backup as pending rather than implement insecure cryptography.

Phase 12 ships standard backup only. Full backup remains unavailable because the current Expo/Android architecture does not yet have an approved passphrase-based authenticated-encryption and key-derivation design. Users reconnect Spotify and re-enter local credentials after restore; secrets already present on the same tablet are left unchanged.

## Format

Versioned JSON envelope.

Example:

```json
{
  "format": "home-hub-backup",
  "version": 1,
  "exportedAt": "2026-09-14T17:00:00Z",
  "includesSecrets": false,
  "appVersion": "1.0.0",
  "data": {}
}
```

## Import

1. select file;
2. parse;
3. validate envelope/version;
4. validate every domain object;
5. show summary;
6. confirm replacement/merge behavior;
7. perform transaction;
8. import secrets only after main validation succeeds;
9. report success/failures.

The app stores a best-effort pre-import standard backup in its private document directory before replacement. Restored configuration is applied transactionally, and the app should be reloaded afterward so long-lived integration services pick up every restored setting.

Preferred v1 semantics: replace configuration after explicit confirmation rather than attempting complicated merges.

## Safety

- malformed backup must not corrupt current data;
- unknown newer backup version should be rejected with clear message;
- make a temporary/pre-import backup when practical;
- never log backup secret content.
