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
