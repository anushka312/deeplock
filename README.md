# DeepLock - Behavioral Focus Extension

DeepLock is a Chrome extension designed to reshape your focus habits using behavioral psychology. It doesn't just block sites; it creates intentional friction and rewards deep work.

## Features

- **Website Blocking**: Blocks distracting sites by default.
- **Task Mode**: Unlock rewards only after completing your to-do list.
- **Timer Mode**: Lock yourself into a deep work session for a set duration.
- **Friction System**: 15-second countdown and hold-to-confirm logic to prevent impulsive session cancellations.
- **Analytics**: Track your focus streaks and cumulative hours with visual charts.
- **Psychological Design**: Uses specific color gradients and delayed gratification to train your brain.

## Installation Instructions (Local Development)

1. **Download/Copy the Files**: Ensure all the extension files (`manifest.json`, `background.js`, `popup.html`, etc.) are in a single folder on your computer.
2. **Download Chart.js**: 
   - The extension uses Chart.js for statistics. For Manifest V3 security compliance, you should download `chart.js` (e.g., from [CDNJS](https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js)) and save it as `chart.js` in the same folder.
   - Update the `<script>` tag in `popup.html` to `<script src="chart.js"></script>`.
3. **Open Chrome Extensions**: Go to `chrome://extensions/` in your browser.
4. **Enable Developer Mode**: Toggle the "Developer mode" switch in the top right corner.
5. **Load Unpacked**: Click the "Load unpacked" button and select the folder containing the extension files.
6. **Pin the Extension**: Click the puzzle icon in your Chrome toolbar and pin DeepLock for easy access.

## How State Persistence Works

DeepLock uses `chrome.storage.local` to persist your data across browser restarts:
- **Session State**: Stores the current focus session's end time, mode, and tasks.
- **Stats**: Tracks your lifetime focus minutes, daily logs for the streak graph, and current/longest streaks.
- **Settings**: Saves your preferences for Strict Mode and Reward Window duration.
- **Blocked Sites**: Keeps your custom list of distracting websites.

The **Background Service Worker** (`background.js`) acts as the brain, managing the countdowns and dynamically updating the `declarativeNetRequest` rules to block or allow sites based on your current focus state.
