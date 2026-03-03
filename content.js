console.log('Auto NPTEL Content Script Loaded');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "SCAN_SIDEBAR") {
        const notStartedLinks = document.querySelectorAll('a:has(+ .gcb-progress-icon-holder img[src*="not_started.png"])');

        const candidateLinks = Array.from(notStartedLinks)
            .filter(a => {
                const href = a.href.toLowerCase();
                return href.includes('assessment') || href.includes('assignment');
            });

        Promise.all(candidateLinks.map(async (a) => {
            try {
                const response = await fetch(a.href);
                const html = await response.text();

                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');

                const dueDateEl = doc.querySelector('.gcb-submission-due-date');
                if (dueDateEl) {
                    const dueDateStr = dueDateEl.innerText;
                    const match = dueDateStr.match(/(\d{4}-\d{2}-\d{2})(?:,\s*(\d{2}:\d{2}))?/);
                    if (match) {
                        const dueTime = new Date(`${match[1]}T${match[2] || '23:59'}:00+05:30`);
                        if (Date.now() > dueTime.getTime()) {
                            return null;
                        }
                    }
                }
                return a.href;
            } catch (error) {
                console.error("Error fetching assessment:", error);
                return null;
            }
        })).then(results => {
            const validUrls = results.filter(url => url !== null);
            sendResponse({ urls: validUrls });
        });

        return true;
    }

    if (request.action === "SET_ANSWERS" && request.answers) {
        const answers = request.answers;
        const questions = document.querySelectorAll('.qt-mc-question');

        questions.forEach((qNode, index) => {
            const answerIndex = answers[index];
            if (answerIndex !== undefined && answerIndex !== null) {
                const inputs = qNode.querySelectorAll('.gcb-mcq-choice input');
                if (inputs[answerIndex]) {
                    inputs[answerIndex].click();
                }
            }
        });

        const submitBtn = document.querySelector('button.gcb-button, button[type="submit"]');
        if (submitBtn) {
            submitBtn.style.setProperty('border', '6px solid #FFD700', 'important');
            submitBtn.style.animation = 'pulse 2s infinite';

            if (!document.getElementById('auto-nptel-pulse')) {
                const style = document.createElement('style');
                style.id = 'auto-nptel-pulse';
                style.innerHTML = `
                @keyframes pulse {
                    0% { box-shadow: 0 0 0 0 rgba(255, 215, 0, 0.7); }
                    70% { box-shadow: 0 0 0 10px rgba(255, 215, 0, 0); }
                    100% { box-shadow: 0 0 0 0 rgba(255, 215, 0, 0); }
                }`;
                document.head.appendChild(style);
            }

            submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        sendResponse({ status: "success" });
        return true;
    }

    return true;
});

const extractQuizData = () => {
    chrome.storage.local.set({ app_status: "Scanning for quiz questions..." });

    const quizGroup = document.querySelector('.qt-question-group');
    if (!quizGroup) return;

    chrome.storage.local.set({ app_status: "Scraping question text and options..." });
    const questions = document.querySelectorAll('.qt-mc-question');
    const quizData = [];

    questions.forEach(qNode => {
        const questionTextNode = qNode.querySelector('.qt-question');
        if (!questionTextNode) return;

        const text = questionTextNode.innerText.trim();
        const optionsNodes = qNode.querySelectorAll('.gcb-mcq-choice label');

        const options = Array.from(optionsNodes).map(opt => opt.innerText.trim());

        if (text) {
            quizData.push({
                q: text,
                options: options
            });
        }
    });

    if (quizData.length > 0) {
        chrome.storage.local.set({ app_status: `Formatting ${quizData.length} questions into JSON...` });

        setTimeout(() => {
            chrome.storage.local.set({ app_status: `JSON structured. Forwarding to AI...` });
            chrome.runtime.sendMessage({
                action: 'QUIZ_DATA_EXTRACTED',
                data: quizData
            });
            console.log('Extracted Quiz Data:', quizData);
        }, 500); 
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', extractQuizData);
} else {
    extractQuizData();
}
