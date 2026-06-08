// HLC Lighting Chat Widget JavaScript

document.addEventListener("DOMContentLoaded", () => {
    
    // Inject HTML structure
    const widgetHTML = `
        <button id="hlc-chat-toggle" class="hlc-chat-button" aria-label="Open Chat">
            <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>
        </button>

        <div id="hlc-chat-container" class="hlc-chat-container">
            <div class="hlc-chat-header">
                <div class="hlc-chat-header-title">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6A4.997 4.997 0 017 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1zM10 20h4c0 1.1-.9 2-2 2s-2-.9-2-2z"/>
                    </svg>
                    <div>
                        <h3>HLC Support</h3>
                        <p>AI Assistant</p>
                    </div>
                </div>
                <button id="hlc-chat-close" class="hlc-close-btn">&times;</button>
            </div>
            
            <div id="hlc-chat-body" class="hlc-chat-body">
                <!-- Messages will appear here -->
            </div>
            
            <div class="hlc-chat-footer">
                <input type="text" id="hlc-chat-input" class="hlc-chat-input" placeholder="Type your message..." autocomplete="off">
                <button id="hlc-chat-send" class="hlc-send-btn" aria-label="Send Message">
                    <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
                </button>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', widgetHTML);

    const toggleBtn = document.getElementById('hlc-chat-toggle');
    const closeBtn = document.getElementById('hlc-chat-close');
    const container = document.getElementById('hlc-chat-container');
    const input = document.getElementById('hlc-chat-input');
    const sendBtn = document.getElementById('hlc-chat-send');
    const chatBody = document.getElementById('hlc-chat-body');

    let isOpen = false;

    // Open / Close Logic
    toggleBtn.addEventListener('click', () => {
        isOpen = true;
        container.classList.add('hlc-open');
        input.focus();
        if (chatBody.children.length === 0) {
            // First time opening
            appendMessage("bot", "👋 Hello! Welcome to HLC Lighting Support.\n\nI’m your AI assistant.\nI can help you with:\n• Products\n• Prices\n• Categories\n\nHow can I help you today?");
        }
    });

    closeBtn.addEventListener('click', () => {
        isOpen = false;
        container.classList.remove('hlc-open');
    });

    // Send Message Logic
    const sendMessage = async () => {
        const text = input.value.trim();
        if (!text) return;

        // User message
        appendMessage("user", text);
        input.value = '';

        // Show loading indicator
        const loadingId = showLoading();

        try {
            // Make API Call
            // If the widget is embedded on another domain, change this to the full URL (e.g., https://api.yourdomain.com/chat)
            const response = await fetch('/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text })
            });

            if (!response.ok) {
                throw new Error("API Network Error");
            }

            const data = await response.json();
            removeLoading(loadingId);
            appendMessage("bot", data.reply);
            
        } catch (error) {
            console.error(error);
            removeLoading(loadingId);
            appendMessage("bot", "Sorry, I'm having trouble connecting right now. Please try again later.");
        }
    };

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    // Helper functions
    function appendMessage(sender, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `hlc-message hlc-${sender}`;
        msgDiv.textContent = text;
        chatBody.appendChild(msgDiv);
        scrollToBottom();
    }

    function showLoading() {
        const id = 'loading-' + Date.now();
        const loadingDiv = document.createElement('div');
        loadingDiv.id = id;
        loadingDiv.className = 'hlc-loading';
        loadingDiv.innerHTML = `
            <div class="hlc-dot"></div>
            <div class="hlc-dot"></div>
            <div class="hlc-dot"></div>
        `;
        chatBody.appendChild(loadingDiv);
        scrollToBottom();
        return id;
    }

    function removeLoading(id) {
        const el = document.getElementById(id);
        if (el) {
            el.remove();
        }
    }

    function scrollToBottom() {
        chatBody.scrollTop = chatBody.scrollHeight;
    }
});
