// Toggle Settings Panel
document.getElementById('toggleSettings').addEventListener('click', () => {
    const panel = document.getElementById('settingsPanel');
    panel.classList.toggle('active');
});

document.getElementById('saveBtn').addEventListener('click', () => {
    const apiKey = document.getElementById('apiKey').value;
    chrome.storage.local.set({ gemini_api_key: apiKey }, () => {
        const status = document.getElementById('status');
        const originalText = status.textContent;
        status.textContent = 'API Key saved!';
        setTimeout(() => {
            status.textContent = originalText;
            document.getElementById('settingsPanel').classList.remove('active');
        }, 1500);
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

    if (result.is_processing) {
        return;
    }
    startScan();
});

const startScan = async () => {
    const status = document.getElementById('status');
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
                chrome.storage.local.set({ is_processing: false, app_status: 'Ready to Scan' });
            }
        };

        sendMessageToTab();
    });
};

chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.app_status) {
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = changes.app_status.newValue;
        }
    }
});

