(function () {
  const MAX_VIDEOS_PER_SNAPSHOT = 50;
  const MAX_SNAPSHOTS = 10;
  const DEBOUNCE_MS = 8000;
  const WAIT_RETRY_MS = 1000;
  const WAIT_RETRIES = 8;

  let lastCaptureAt = 0;
  let debounceTimer = null;
  let lastUrl = location.href;

function waitForSelector(selector, retries = WAIT_RETRIES, delay = WAIT_RETRY_MS) {
    return new Promise((resolve) => {
      let attempt = 0;
      const i = setInterval(() => {
        attempt++;
        if (document.querySelector(selector)) {
          clearInterval(i);
          resolve(true);
        } else if (attempt >= retries) {
          clearInterval(i);
          resolve(false);
        }
      }, delay);
    });
  }

function isFeedPage() {
    const path = location.pathname.split('?')[0];
      const allowed = ['/', '/feed/trending', '/feed/home'];
      return allowed.includes(path) || path === '/';
  }


  function getThumbnailFromUrl(videoUrl) {
    try {
      const urlObj = new URL(videoUrl);
      let videoId = null;
  
      // Normal video
      if (urlObj.searchParams.get("v")) {
        videoId = urlObj.searchParams.get("v");
      }
  
      // youtube Shorts 
      if (!videoId && urlObj.pathname.startsWith("/shorts/")) {
        videoId = urlObj.pathname.split("/shorts/")[1].split(/[?&]/)[0];
      }
  
      if (videoId) {
        return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      }
    } catch (e) {}
    return null;
  }
  
  
function extractFromRenderer(el, index) {
    try {
      const titleEl =
        el.querySelector('#video-title') ||
        el.querySelector('a#video-title') ||
        el.querySelector('a#video-title-link') ||
        el.querySelector('h3 a') ||
        el.querySelector('a.yt-simple-endpoint');

      const title = titleEl ? titleEl.textContent.trim() : null;
      const url = titleEl && titleEl.href ? titleEl.href : null;

      const channelEl =
        el.querySelector('ytd-channel-name a') ||
        el.querySelector('#channel-name a') ||
        el.querySelector('a.yt-simple-endpoint.yt-formatted-string') ||
        el.querySelector('a[href*="/channel/"], a[href*="/@"]');

      const channel = channelEl ? channelEl.textContent.trim() : null;
      const channelUrl = channelEl && channelEl.href ? channelEl.href : null;

      const thumbImg =
        el.querySelector('ytd-thumbnail img') ||
        el.querySelector('img#img') ||
        el.querySelector('img');

      let thumbnail = null;
      if (url) {
        thumbnail = getThumbnailFromUrl(url);
      }
      if (!thumbnail && thumbImg) {
        thumbnail = thumbImg.src || thumbImg.getAttribute('data-thumb') || null;
      }
        
        
      let views = null;
      const meta = el.querySelectorAll('#metadata-line span');
      if (meta && meta.length > 0) {
        for (let i = 0; i < meta.length; i++) {
          const text = meta[i].textContent.trim();
          if (text.match(/views?/i) || text.match(/\d/)) {
            if (text.toLowerCase().includes('view')) {
              views = text;
              break;
            } else if (!views) {
              views = text;
            }
          }
        }
      } else {
        const altViews = el.querySelector('[aria-label*="views"], [aria-label*="view"]');
        if (altViews) views = altViews.getAttribute('aria-label');
      }

      return {
        title: title || 'Unknown title',
        url: url || null,
        channel: channel || null,
        channelUrl: channelUrl || null,
        thumbnail: thumbnail || null,
        views: views || null,
        position: index + 1
      };
    } catch (e) {
      return null;
    }
  }

  // Collect feed renderers from the page in order

  function collectRenderers() {
    const selectors = [
      'ytd-rich-item-renderer',
      'ytd-video-renderer',
      'ytd-grid-video-renderer',
      'ytd-compact-video-renderer'
    ];
    const nodes = [];
    selectors.forEach((s) => {
      document.querySelectorAll(s).forEach((n) => {
        if (!nodes.includes(n)) nodes.push(n);
      });
    });
    const fallbackAnchors = document.querySelectorAll('ytd-rich-grid-media a[href*="watch?v="]');
    fallbackAnchors.forEach((a) => {
      let node = a.closest('ytd-rich-grid-media') || a.closest('ytd-rich-item-renderer') || a;
      if (node && !nodes.includes(node)) nodes.push(node);
    });
    return nodes;
  }

  // Save snapshot to chrome.storage.local, ignoring already saved videos

  function saveSnapshot(snapshot) {
    chrome.storage.local.get({ snapshots: [] }, (res) => {
      const existing = res.snapshots || [];

      if (existing.length > 0) {
        const lastSnap = existing[0];
        const lastUrls = new Set(lastSnap.videos.map(v => v.url));
        snapshot.videos = snapshot.videos.filter(v => v.url && !lastUrls.has(v.url));
        snapshot.videoCount = snapshot.videos.length;
      }

      if (snapshot.videoCount === 0) {
        console.log("No new videos found, snapshot skipped.");
        return;
      }

      existing.unshift(snapshot);
      if (existing.length > MAX_SNAPSHOTS) existing.length = MAX_SNAPSHOTS;

      chrome.storage.local.set({ snapshots: existing }, () => {
        console.log('Snapshot saved (new videos only):', snapshot);
        chrome.runtime.sendMessage({ from: 'content', event: 'snapshotSaved', snapshot });
      });
    });
  }

  async function captureFeed(trigger = 'auto') {
    const now = Date.now();
    if (now - lastCaptureAt < DEBOUNCE_MS) {
      console.log('Capture skipped (debounced)');
      return { success: false, reason: 'debounced' };
    }
    lastCaptureAt = now;

    await waitForSelector('ytd-rich-item-renderer, ytd-rich-grid-media, ytd-video-renderer, ytd-grid-video-renderer', WAIT_RETRIES, WAIT_RETRY_MS);

    const renderers = collectRenderers();
    if (!renderers || renderers.length === 0) {
      console.warn('No feed renderers found.');
    }

    const videos = [];
    for (let i = 0; i < renderers.length && videos.length < MAX_VIDEOS_PER_SNAPSHOT; i++) {
      const data = extractFromRenderer(renderers[i], videos.length);
      if (data && data.url) {
        videos.push(data);
      } else if (data && !data.url) {
        videos.push(Object.assign({ url: null }, data));
      }
    }

    const snapshot = {
      timestamp: Date.now(),
      url: location.href,
      videoCount: videos.length,
      videos
    };

    saveSnapshot(snapshot);
    return { success: true, snapshot };
  }

  function scheduleCapture(reason = 'mutation') {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      captureFeed('auto').catch((e) => console.error(e));
    }, 1200);
  }

  const mo = new MutationObserver((mutations) => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      if (isFeedPage()) {
        setTimeout(() => {
          scheduleCapture('url-change');
        }, 800);
      }
      return;
    }

    if (isFeedPage()) {
      for (const m of mutations) {
        if (
          (m.addedNodes && m.addedNodes.length > 0) ||
          (m.removedNodes && m.removedNodes.length > 0) ||
          (m.type === 'attributes' && m.target)
        ) {
          scheduleCapture('mutation');
          break;
        }
      }
    }
  });

  function startObserver() {
    try {
      mo.observe(document.documentElement || document.body, {
        childList: true,
        subtree: true,
        attributes: false
      });
      console.log('YouTube feed observer started.');
    } catch (e) {
      console.warn('Observer failed to start', e);
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.action) return;
    if (msg.action === 'manualCapture') {
      captureFeed('manual').then((r) => {
        sendResponse({ success: true, result: r });
      }).catch((e) => {
        sendResponse({ success: false, error: e && e.message });
      });
      return true;
    } else if (msg.action === 'getStatus') {
      sendResponse({ url: location.href, isFeed: isFeedPage() });
    }
  });

  function init() {
    startObserver();
    if (isFeedPage()) {
      captureFeed('init')
        .then(() => console.log('Initial snapshot captured immediately.'))
        .catch((e) => console.error('Initial snapshot failed:', e));
    }
  }
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
