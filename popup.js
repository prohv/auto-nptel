document.getElementById('saveBtn').addEventListener('click', () => {
    const apiKey = document.getElementById('apiKey').value;
    chrome.storage.local.set({ gemini_api_key: apiKey }, () => {
        const status = document.getElementById('status');
        status.textContent = 'API Key saved!';
        setTimeout(() => {
            status.textContent = '';
        }, 2000);
    });
});

chrome.storage.local.get(['gemini_api_key', 'app_status', 'is_processing'], (result) => {
    if (result.gemini_api_key) {
        document.getElementById('apiKey').value = result.gemini_api_key;
    }

    const status = document.getElementById('status');
    if (result.app_status) {
        status.textContent = result.app_status;
    }

    // Check if we are already in the middle of scanning/processing
    if (result.is_processing) {
        return; // Break early to avoid re-triggering the scan!
    }

    // Otherwise, begin scanning automatically
    startScan();
});

const startScan = async () => {
    const status = document.getElementById('status');
    // Lock the state so opening popup again doesn't re-trigger
    chrome.storage.local.set({ is_processing: true, app_status: 'Scanning...' });
    status.textContent = 'Scanning...';

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length === 0) {
            chrome.storage.local.set({ is_processing: false, app_status: 'No active tab found.' });
            return;
        }
        const activeTab = tabs[0];

        const sendMessageToTab = () => {
            chrome.tabs.sendMessage(activeTab.id, { action: "SCAN_SIDEBAR" }, (response) => {
                if (chrome.runtime.lastError) {
                    chrome.scripting.executeScript({
                        target: { tabId: activeTab.id },
                        files: ['content.js']
                    }, () => {
                        if (chrome.runtime.lastError) {
                            chrome.storage.local.set({ is_processing: false, app_status: 'Setup Error: ' + chrome.runtime.lastError.message });
                            return;
                        }
                        chrome.tabs.sendMessage(activeTab.id, { action: "SCAN_SIDEBAR" }, handleResponse);
                    });
                    return;
                }
                handleResponse(response);
            });
        };

        const handleResponse = (response) => {
            if (chrome.runtime.lastError) {
                chrome.storage.local.set({ is_processing: false, app_status: 'Error: ' + chrome.runtime.lastError.message });
                return;
            }
            if (response && response.urls) {
                const urls = response.urls;
                if (urls.length > 0) {
                    chrome.storage.local.set({ assignmentQueue: urls, app_status: `Found ${urls.length} assignments. Navigating...` }, () => {
                        chrome.tabs.update(activeTab.id, { url: urls[0] });
                    });
                } else {
                    chrome.storage.local.set({ is_processing: false, app_status: 'No "Not Started" assignments found.' });
                }
            } else {
                chrome.storage.local.set({ is_processing: false, app_status: 'No response from page.' });
            }
        };

        sendMessageToTab();
    });
};

// Continuously listen to background & content script status updates
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.app_status) {
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = changes.app_status.newValue;
        }
    }
});

