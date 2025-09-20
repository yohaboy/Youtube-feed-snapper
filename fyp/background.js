chrome.runtime.onInstalled.addListener(() => {
  console.log('YouTube Feed Snapshots installed.');
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.to === 'content' && msg.action) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || !tabs[0]) {
        sendResponse({ success: false, error: 'No active tab' });
        return;
      }
      const tabId = tabs[0].id;
      chrome.tabs.sendMessage(tabId, msg, (response) => {
        sendResponse(response || { success: false, error: chrome.runtime.lastError });
      });
    });
    return true;
  }
});
