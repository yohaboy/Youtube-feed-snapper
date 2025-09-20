# YouTube Feed Snapshots

Automatically captures and saves snapshots of your YouTube Home/For You feed, so you never lose recommended videos. Supports Shorts, standard videos, and SPA navigation.  

---

## Features

- **Automatic feed capture** whenever YouTube updates your Home page or you navigate.  
- **Manual capture** button in popup.  
- Stores up to **50 videos per snapshot** and keeps the **last 10 snapshots**.  
- **Fast-loading thumbnails** for both standard videos and Shorts.  
- **Expandable snapshots** with clickable video links.  
- **Statistics**: total snapshots and total videos saved.  
- **Clear all snapshots** button.  
- Dark YouTube-themed popup UI with red accent.  

---

## Installation (Unpacked)

1. Clone or download the repository.  
2. Open Chrome → `chrome://extensions/`.  
3. Enable **Developer mode** (top-right).  
4. Click **Load unpacked** → select the folder containing the extension files (`manifest.json`, `content.js`, `popup.html`, `popup.js`, `popup.css`, `background.js`).  
5. The extension icon will appear in the toolbar.  

---

## Usage

- **Automatic capture**: Just open `youtube.com` Home page (`/` or `/feed/home`) and the extension will save snapshots automatically.  
- **Manual capture**: Open the popup and click **Capture now**.  
- **View snapshots**: Expand snapshots in the popup to see all videos with thumbnails, titles, and channels. Click a video to open in a new tab.  
- **Clear all**: Use the **Clear all** button in the popup.  

---

## Supported Pages

- `youtube.com/` (Home / For You)  
- `youtube.com/feed/home`  
- `youtube.com/feed/trending`  
- Shorts: `youtube.com/shorts/VIDEOID`  

---

## Data Stored

Each snapshot contains:

```json
{
  "timestamp": 1234567890,
  "url": "https://www.youtube.com/",
  "videoCount": 25,
  "videos": [
    {
      "title": "Video Title",
      "url": "https://youtube.com/watch?v=...",
      "channel": "Channel Name",
      "channelUrl": "https://youtube.com/@channel",
      "thumbnail": "https://i.ytimg.com/vi/VIDEOID/hqdefault.jpg",
      "views": "1.2M views",
      "position": 1
    }
  ]
}
