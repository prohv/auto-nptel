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

chrome.storage.local.get(['gemini_api_key'], (result) => {
    if (result.gemini_api_key) {
        document.getElementById('apiKey').value = result.gemini_api_key;
    }
});

document.getElementById('startScanBtn').addEventListener('click', async () => {
    const status = document.getElementById('status');
    status.textContent = 'Scanning...';

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs.length === 0) return;
        const activeTab = tabs[0];

        const sendMessageToTab = () => {
            chrome.tabs.sendMessage(activeTab.id, { action: "SCAN_SIDEBAR" }, (response) => {
                if (chrome.runtime.lastError) {
                    chrome.scripting.executeScript({
                        target: { tabId: activeTab.id },
                        files: ['content.js']
                    }, () => {
                        if (chrome.runtime.lastError) {
                            status.textContent = 'Setup Error: ' + chrome.runtime.lastError.message;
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
                status.textContent = 'Error: ' + chrome.runtime.lastError.message;
                return;
            }
            if (response && response.urls) {
                const urls = response.urls;
                if (urls.length > 0) {
                    chrome.storage.local.set({ assignmentQueue: urls, app_status: `Found ${urls.length} assignments. Navigating...` }, () => {
                        chrome.tabs.update(activeTab.id, { url: urls[0] });
                    });
                } else {
                    status.textContent = 'No "Not Started" assignments found.';
                }
            } else {
                status.textContent = 'No response from page.';
            }
        };

        sendMessageToTab();
    });
});

// Continuously listen to background & content script status updates
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.app_status) {
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = changes.app_status.newValue;
        }
    }
});

