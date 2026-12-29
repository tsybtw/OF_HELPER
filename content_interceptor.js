const script = document.createElement('script');
script.src = chrome.runtime.getURL('network_interceptor.js');
(document.head || document.documentElement).appendChild(script);
script.onload = function () {
    script.remove();
};

window.addEventListener('message', function (event) {
    if (event.source !== window) return;

    if (event.data && event.data.type === 'OF_NETWORK_INTERCEPT') {
        try {
            const urlKey = event.data.url.split('?')[0];

            let existing = sessionStorage.getItem('OF_NETWORK_DATA') ? JSON.parse(sessionStorage.getItem('OF_NETWORK_DATA')) : {};
            existing[event.data.url] = event.data.data;
            existing[urlKey] = event.data.data;

            sessionStorage.setItem('OF_NETWORK_DATA', JSON.stringify(existing));
        } catch (e) {
        }
    }
});

(function initAutoConsentObserver() {
    if (window.__ofAutoConsentObserver) return;
    window.__ofAutoConsentObserver = true;

    const tryClickConsent = () => {
        const modalBody = document.getElementById("ModalConfirm___BV_modal_body_");
        if (!modalBody) return;
        const text = (modalBody.textContent || "").toLowerCase();
        if (!text.includes("consent") && !text.includes("california")) return;

        const modal = modalBody.closest('.modal-content') || modalBody.parentElement || document.body;
        const buttons = Array.from(modal.querySelectorAll("button"));
        const yesButton = buttons.find(b => b.textContent && b.textContent.trim().toLowerCase() === "yes");
        if (yesButton && !yesButton.disabled) {
            yesButton.click();
        }
    };

    const observer = new MutationObserver((mutationsList) => {
        for (let mutation of mutationsList) {
            if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
                tryClickConsent();
                break;
            }
        }
    });

    observer.observe(document, { childList: true, subtree: true });
})();
