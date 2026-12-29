# Changelog

What changed for people using Twitch Radar, one section per released version. Written in plain language for the in-app "What's New" sheet — no PR numbers, commit prefixes, or internal-only changes; the full engineering list lives in each GitHub Release, generated from PR labels below this entry (see [ADR 0050](docs/decisions/0050-changelog-as-source-of-truth-for-release-notes.md)). An `## Unreleased` section, when present, is ignored by the widget and its build-time parser.

## v0.4.2 — 2026-12-29

A cleaner Alerts page, with everything about an alert one tap away.

### New

- You can now exclude a channel from an "All channels" alert right from that channel's own alerts.

### Improved

- The Alerts page is now a single, easier-to-scan list, and tapping an alert or channel opens everything you can change about it.
- Each "All channels" alert now shows which channels it skips.
- Pause is now a switch at the top of the Alerts page, and while notifications are paused a bar with a "Resume" button stays at the bottom of the page.
- Filtering channels by category now shows only live channels that match, without the offline ones below.

### Fixed

- A connection problem when opening the app no longer sends you to the sign-in page: you see a "Try again" message, and the app also retries when you come back to it.
- Fixed another case where the same notification could arrive twice.

## v0.4.1 — 2026-11-08

A new radar icon, confirmations before actions that are hard to undo, and more dependable notifications.

### New

- Twitch Radar has a new radar icon on your home screen, in notifications and at the top of every tab.
- The app now asks you to confirm before you log out or disable notifications on this device.

### Improved

- Buttons and chips are bigger and easier to tap on your phone.
- On Android and desktop, if your device was offline while a channel changed several times, you now get only its latest notification instead of a burst.
- If sign in with Twitch is cancelled or interrupted, you're brought back to the sign-in page with a message instead of an error page.

### Fixed

- Notifications no longer go missing or arrive twice when the server has a brief problem.
- Channels you excluded from an "All channels" alert are no longer highlighted or listed under "With alerts".
- Channels you unfollow on Twitch now leave your channel list on the next sync, and a sync no longer removes a channel you just followed.
- Tapping "Remind me in 15m" more than once in the same stream now sends every reminder.
- Reruns stay silent, and offline channels keep their last category and title, after your channel list refreshes from Twitch.

## v0.4.0 — 2026-10-11

More control over your alerts: pause everything, mute single channels, and see more about what a channel is playing.

### New

- You can pause all notifications at once, and your alerts stay as they are for when you turn them back on.
- You can mute individual channels so they stop notifying you.
- Alerts for all channels in a category can now skip specific channels you exclude.
- The channel list shows when a channel was last live and what it was playing, and highlights your preferred categories.
- Category artwork now shows on alerts, in the exclusions list and in category search results.
- Live channels show how long they have been in the current category next to how long the stream has been running.
- The channels filter shows a count for each category and has a "With alerts" option.

### Improved

- You no longer get repeated notifications from the same channel in quick succession.
- Messages after you add or remove an alert now name the channel and the category.
- Message buttons and close buttons are bigger and easier to tap, and the pause switch is easier to see in the dark theme.
- The channel details header is tighter, with its secondary actions grouped together.
- You stay signed in for as long as you keep using the app.
- Temporary Twitch outages now show a clear "Twitch is unavailable" message instead of a generic error.

### Fixed

- The app icon now shows correctly when added to an iPhone home screen.
- The pause screen no longer jumps around, and channels show their language flag.

## v0.3.0 — 2026-10-04

Notifications get a lot more useful: channel pictures, a Watch button, and text that actually tells you what changed.

### New

- Notifications now have a "Watch" button that opens the channel on Twitch, and can show a preview of the stream.
- Notifications, the channel list, and channel details now show the streamer's profile picture.
- A "What's New" sheet shows what changed in each version, and you can open it from the version number in the app.

### Improved

- Notification text now says something new, such as how long the channel has been live, what it was playing before, or the stream title, instead of repeating the headline.
- Several alerts in a row from the same channel now replace each other instead of piling up.
- Your followed channels now sync automatically when you open the app or come back to it after a while.
- The category filter on Channels shows how many channels are live in each category.
- Searching for a category or adding a channel now opens a full-screen view that stays clear of the keyboard, with your saved categories listed first.
- The app now confirms when a setting is saved or a change fails.

### Fixed

- Reruns, playlists, and watch parties no longer send alerts as if the channel had just gone live.
- The bottom tab bar and sheets no longer sit under the iPhone home indicator, and lists no longer scroll behind the tab bar.

## v0.2.0 — 2026-09-28

Twitch Radar is now available in Spanish and Brazilian Portuguese, alongside a redesigned Alerts page and new ways to react to live notifications.

### New

- The app and push notifications are now available in Spanish and Brazilian Portuguese, in addition to English.
- Tapping a followed channel opens a detail view with its latest snapshot, title, category, and viewer count, with a direct link to watch on Twitch.
- The channels list can now be searched, filtered, and sorted.
- The Alerts page has been redesigned, grouping notification settings by channel for easier management.
- When a followed channel is live, you can turn on notifications for its current category with one tap, and you're prompted to enable push if it isn't already on.
- Notifications now offer a "Remind me in 15m" option instead of only being dismissible.

### Improved

- Notifications are more reliable to set up, recovering automatically from setup issues that could previously keep them from firing.

## v0.1.1 — 2026-08-30

### Improved

- Syncing your followed channels is faster.
- A short cooldown between syncs keeps repeated taps from starting the same sync twice.

### Fixed

- Cancelling the Twitch sign-in screen now brings you back to the login page with a clear message instead of an error.
- When your Twitch connection needs to be renewed, the app tells you as soon as the page loads.

## v0.1.0 — 2026-07-31

The first release of Twitch Radar.

### New

- Sign in with your Twitch account, and your followed channels are synced automatically.
- Choose the game categories you care about, for all channels or for specific ones.
- Get a push notification when a channel you follow goes live in one of those categories.
- Install Twitch Radar on your phone or computer as an app.
