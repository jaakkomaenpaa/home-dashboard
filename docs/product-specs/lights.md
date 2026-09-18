# Lights

## Goal

Provide reliable LAN control of manually configured WiZ bulbs, app-defined groups, and scenes.

## Device setup

Add bulb:

- name;
- IPv4/hostname as supported, primarily static/reserved IP;
- optional port only if implementation needs it.

On save:

1. validate address;
2. send a harmless status/query request;
3. parse response;
4. save supported metadata/capabilities;
5. show success/failure.

User may save an unreachable bulb after warning if useful for setup.

## Device controls

Where supported:

- on/off;
- brightness;
- color temperature;
- color/preset colors;
- current state;
- reachability.

## State refresh

Refresh:

- after commands;
- periodically while relevant screen/dashboard is visible;
- on explicit refresh.

Do not assume a command succeeded just because UDP send succeeded; reconcile from responses/state polling where practical.

## Groups

- app-defined;
- user names them;
- bulb can belong to multiple groups;
- group on/off/brightness/color-temp/color commands fan out to members;
- failures are per bulb;
- operation continues for remaining bulbs;
- UI reports partial failure without rolling back successful bulbs.

## Scenes

### Custom scenes

Scene:

- user-defined name;
- one or more targets;
- targets may be bulbs or groups;
- stores desired state for each target.

Supported state:

- on/off;
- brightness;
- color temperature OR color;
- other WiZ-supported fields where intentionally added.

The app seeds six editable default scenes (`Bright`, `Relax`, `Focus`, `Movie`, `Evening`, and
`Night`) as normal SQLite-backed custom scenes once a target exists. Their initial target is the
favorite group when available, otherwise the first configured group, then the first configured
device. Stable scene IDs prevent duplicate defaults. Because these are real scenes rather than
UI-only shortcuts, they are available to alarm actions and backup/export like user-created scenes.

### Native WiZ scenes

Support if practical with the LAN protocol.
Do not make v1 dependent on enumerating the entire WiZ ecosystem.

## Favorite groups

Groups can be marked favorite for Overview shortcuts.

## Native UDP transport

Use the local Kotlin Expo module defined in `ARCHITECTURE.md`.

Do not put group/scene logic in Kotlin.

## Timeouts/retries

UDP is unreliable.

- use bounded timeout;
- retry status/control requests sensibly;
- avoid long UI blocking;
- record diagnostic failures.

Exact retry policy can differ from alarm-action retry policy.

## Delete behavior

Deleting:

- bulb removes group memberships and handles scene references explicitly;
- group handles scene target references explicitly;
- scene referenced by alarms must require confirmation and either block deletion or require user to update affected alarms.

Prefer referential safety over silent broken references.
