document.addEventListener('DOMContentLoaded', () => {
  const manualBtn = document.getElementById('manualCapture');
  const clearBtn = document.getElementById('clearAll');
  const snapshotsEl = document.getElementById('snapshots');
  const totalSnapshotsEl = document.getElementById('totalSnapshots');
  const totalVideosEl = document.getElementById('totalVideos');
  const lastUpdateEl = document.getElementById('lastUpdate');

  function formatTimestamp(ts) {
    const d = new Date(ts);
    return d.toLocaleString();
  }

  function humanCount(n) {
    if (!n) return '0';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return n.toString();
  }

  // Render the snapshot list

  function renderSnapshots(list) {
    snapshotsEl.innerHTML = '';
    if (!list || list.length === 0) {
      snapshotsEl.innerHTML = '<div class="empty">No snapshots yet. Visit YouTube home page to auto-capture or click "Capture now".</div>';
      totalSnapshotsEl.textContent = 'Snapshots: 0';
      totalVideosEl.textContent = 'Videos saved: 0';
      lastUpdateEl.textContent = 'Last update: —';
      return;
    }

    let totalVideos = 0;
    list.forEach((snap, idx) => {
      totalVideos += snap.videoCount || 0;
      const snapDiv = document.createElement('div');
      snapDiv.className = 'snapshot';
      const header = document.createElement('div');
      header.className = 'snap-header';

      const left = document.createElement('div');
      left.innerHTML = `<div class="snap-meta"><strong>${formatTimestamp(snap.timestamp)}</strong><div style="font-size:12px;color:var(--muted)">${snap.url}</div></div>`;

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '8px';
      right.innerHTML = `<div class="pill">${snap.videoCount} videos</div><div class="toggle" data-idx="${idx}">Show</div>`;

      header.appendChild(left);
      header.appendChild(right);
      snapDiv.appendChild(header);

      const videosContainer = document.createElement('div');
      videosContainer.className = 'snap-videos';
      videosContainer.dataset.idx = idx;

      // Create video items
      (snap.videos || []).forEach((v) => {
        const vEl = document.createElement('div');
        vEl.className = 'video';
        vEl.title = v.title || '';

        const thumb = document.createElement('img');
        thumb.src = v.thumbnail || '';
        thumb.alt = v.title || 'thumb';

        const info = document.createElement('div');
        info.className = 'info';
        info.innerHTML = `<div class="title">${v.title}</div><div class="meta">${v.channel || ''} · ${v.views || ''} · pos ${v.position}</div>`;

        vEl.appendChild(thumb);
        vEl.appendChild(info);

        // open video in new tab on click
        vEl.addEventListener('click', () => {
          if (v.url) {
            chrome.tabs.create({ url: v.url });
          } else {
            // fallback: open snap URL
            chrome.tabs.create({ url: snap.url });
          }
        });

        videosContainer.appendChild(vEl);
      });

      snapDiv.appendChild(videosContainer);

      right.querySelector('.toggle').addEventListener('click', (ev) => {
        const t = ev.currentTarget;
        const idx = parseInt(t.dataset.idx, 10);
        const target = snapDiv.querySelector('.snap-videos');
        if (target.style.display === 'flex') {
          target.style.display = 'none';
          t.textContent = 'Show';
        } else {
          target.style.display = 'flex';
          t.textContent = 'Hide';
        }
      });

      snapshotsEl.appendChild(snapDiv);
    });

    totalSnapshotsEl.textContent = `Snapshots: ${list.length}`;
    totalVideosEl.textContent = `Videos saved: ${totalVideos}`;
    lastUpdateEl.textContent = `Last update: ${formatTimestamp(list[0].timestamp)}`;
  }

  // Load snapshots from storage
  function loadSnapshots() {
    chrome.storage.local.get({ snapshots: [] }, (res) => {
      const snaps = res.snapshots || [];
      renderSnapshots(snaps);
    });
  }

  // Manual capture: send message to active tab content script
  manualBtn.addEventListener('click', () => {
    manualBtn.disabled = true;
    manualBtn.textContent = 'Capturing…';
    chrome.runtime.sendMessage({ to: 'content', action: 'manualCapture' }, (response) => {
      // we will also refresh storage after a short delay (content script saves to storage)
      setTimeout(() => {
        loadSnapshots();
        manualBtn.disabled = false;
        manualBtn.textContent = 'Capture now';
      }, 1200);
    });
  });

  clearBtn.addEventListener('click', () => {
    if (!confirm('Clear all saved snapshots? This cannot be undone.')) return;
    chrome.storage.local.set({ snapshots: [] }, () => {
      loadSnapshots();
    });
  });

  loadSnapshots();

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.event === 'snapshotSaved') {
      loadSnapshots();
    }
  });
});
