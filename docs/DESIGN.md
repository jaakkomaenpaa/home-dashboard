# Design Specification

## Status

The visual direction has been approved through iterative mockups for:

- Overview
- Lights
- Alarms
- Weather
- Transit

Settings mockup is approved as a layout/template reference rather than a literal list of controls.

If image reference files are present in the repository, treat them as visual guidance, not pixel-perfect implementation requirements. Product behavior in the written specs takes precedence over incidental mockup content.

## Design character

Home Hub should feel like a calm, purpose-built control panel.

Keywords:

- modern;
- restrained;
- technical without looking industrial;
- information-dense;
- legible;
- mature;
- consistent;
- touch-friendly.

Avoid the common “vibe-coded” aesthetic:

- no playful game UI;
- no glowing neon gradients;
- no excessive glassmorphism;
- no giant bubbly controls;
- no excessive rounded-pill containers;
- no decorative charts that do not add information;
- no gratuitous animation.

## Theme

Support dark and light. Dark is the default theme on application startup.

Dark theme baseline:

- near-black/navy-charcoal page background;
- slightly lighter panels;
- subtle cool-gray borders;
- off-white primary text;
- muted blue-gray secondary text;
- restrained saturated blue accent;
- semantic green/yellow/red only for status/warnings/errors.

Light theme should preserve the same hierarchy and density, not become a different design language.

Exact tokens should be centralized in a theme file and meet reasonable contrast requirements.

## Shape and elevation

- Moderate corner radius, not fully rounded pills.
- Thin panel borders.
- Very subtle shadows/elevation.
- Prefer separation by spacing/borders over floating-card overload.

## Typography

Use a clean system/React Native sans-serif.

Hierarchy:

- page title: strong, large;
- panel title: medium/semibold;
- primary values: strong;
- table data: compact and highly legible;
- metadata: muted;
- seconds in the clock may be visually quieter than hour/minute.

Use tabular numerals where available for clock/timetable data.

## Layout

Target: landscape Android tablet.

Persistent sidebar on left:

- Home Hub identity at top;
- Overview
- Lights
- Alarms
- Weather
- Transit
- Settings
- theme affordance may appear near bottom.

Sidebar should consume relatively little width.

### Overview

Must fit in one viewport without scrolling.

Approved composition:

- prominent date + clock;
- wide current-weather/hourly panel;
- departure-board table;
- light-group quick controls;
- upcoming alarm panel.

The exact grid should adapt to actual tablet dimensions while preserving these priorities.

### Detail pages

Vertical scrolling is acceptable when content does not fit.

Prefer desktop/tablet master-detail patterns rather than phone-style stacked navigation.

## Components

### Panels

Header + body, subtle border, consistent padding.

### Tables/lists

Transit and logs should look like compact operational tables rather than separate cards for every row.

### Toggles

Use clear on/off switches with blue active state.

### Sliders

Brightness and color-temperature sliders should show current value and have large touch targets.

### Status

Use:

- green = healthy/success;
- yellow/amber = stale/warning/expired;
- red = error/destructive;
- blue = selected/action/navigation.

Do not communicate status by color alone; include icon/text when meaningful.

### Buttons

Primary actions: blue filled.
Secondary actions: bordered/subtle.
Destructive actions: red semantic styling.
Avoid making every action a primary button.

## Screen guidance

### Overview

- Clock/date highly visible.
- Weather compact but informative.
- Departures merged chronologically.
- Favorite light groups show toggle; brightness if space permits.
- Upcoming alarm shows window, recurrence/date, and action summary.
- No scrolling.

### Lights

Approved master-detail pattern:

- groups + devices list;
- scene shortcuts;
- selected group/device detail;
- on/off;
- brightness;
- color temperature;
- color presets/custom color;
- devices in group;
- add/edit actions.

A bulb may belong to multiple groups.

### Alarms

Approved master-detail pattern:

- alarm list with time windows, recurrence, enabled state;
- selected alarm editor/detail;
- time window;
- recurrence/date;
- actions;
- per-action delay;
- `Run now`;
- next occurrence;
- recent activity/history.

No custom alarm names are required.

### Weather

Approved structure:

- current conditions;
- hourly forecast;
- upcoming days;
- additional metrics;
- optional radar/provider-dependent content;
- clear updated/stale state.

### Transit

Approved departure-board visual language.

Required:

- departure list/table;
- saved/configured stops;
- filters;
- service information/details where available.

Mockup map/journey planner is not required for v1.

### Settings

Use a left settings-category list and content panels on the right where useful.

Only implement settings required by product specs. Do not copy incidental mockup settings merely because they appeared in the design reference.

## Interaction

- Tablet is usually close to the user, so density may be higher than a across-the-room dashboard.
- Still maintain touch targets roughly 44–48 dp minimum for primary interactive targets.
- Controls should respond immediately with progress/error feedback for network operations.
- Avoid modal dialogs for routine navigation.
- Use confirmation for destructive operations such as deleting alarms, deleting devices/scenes, restore-overwrite, and factory reset.

## Loading/stale/error states

Do not blank useful data during refresh.

Weather/transit:

- continue showing last successful content;
- display `Updated HH:mm` and stale/offline indicator.

WiZ:

- optimistic UI may be used carefully;
- reconcile with actual device state;
- failed/unreachable bulb should be identifiable.

Alarm action history:

- success/warning/error states should be obvious and readable.

## Motion/animation

Use restrained transitions only:

- navigation selection;
- panel expand/collapse;
- toggle/slider feedback;
- small loading indicators.

No continuous decorative animation.

## Accessibility/usability

- sufficient contrast;
- scalable text within reasonable bounds;
- labels for icon-only controls;
- touch-friendly targets;
- do not rely only on color;
- predictable focus/press states.
