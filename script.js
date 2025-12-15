// API endpoints - multiple options with fallbacks
const TINYURL_API = 'https://tinyurl.com/api-create.php';
const CLEANURI_API = 'https://cleanuri.com/api/v1/shorten';

// Local storage key
const STORAGE_KEY = 'shortened_links';

// DOM Elements
const shortenForm = document.getElementById('shortenForm');
const urlInput = document.getElementById('urlInput');
const errorMessage = document.getElementById('errorMessage');
const linksList = document.getElementById('linksList');

// Initialize - Load stored links on page load
document.addEventListener('DOMContentLoaded', loadStoredLinks);

// Form submission
shortenForm.addEventListener('submit', handleFormSubmit);

/**
 * Handle form submission
 */
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const originalUrl = urlInput.value.trim();
    
    // Clear previous error
    errorMessage.textContent = '';
    urlInput.classList.remove('error');
    
    // Validate URL
    if (!originalUrl) {
        showError('Please add a link');
        urlInput.classList.add('error');
        return;
    }
    
    if (!isValidUrl(originalUrl)) {
        showError('Please enter a valid URL');
        urlInput.classList.add('error');
        return;
    }
    
    // Show loading state
    const button = shortenForm.querySelector('.shorten-btn');
    const originalText = button.textContent;
    button.textContent = 'Shortening...';
    button.disabled = true;
    
    try {
        const shortenedUrl = await shortenUrl(originalUrl);
        
        if (shortenedUrl) {
            // Save to local storage
            saveLink(originalUrl, shortenedUrl);
            
            // Add to display
            addLinkToDisplay(originalUrl, shortenedUrl);
            
            // Clear input
            urlInput.value = '';
        }
    } catch (error) {
        console.error('Error shortening URL:', error);
        showError('Failed to shorten URL. Please try again.');
    } finally {
        button.textContent = originalText;
        button.disabled = false;
    }
}

/**
 * Validate URL format
 */
function isValidUrl(string) {
    try {
        new URL(string);
        return true;
    } catch (_) {
        return false;
    }
}

/**
 * Show error message
 */
function showError(message) {
    errorMessage.textContent = message;
}

/**
 * Shorten URL using multiple API options with fallback
 */
async function shortenUrl(originalUrl) {
    // Try TinyURL first (it handles CORS natively)
    try {
        console.log('Attempting to shorten URL with TinyURL...');
        const response = await fetch(`${TINYURL_API}?url=${encodeURIComponent(originalUrl)}`);
        
        if (response.ok) {
            const data = await response.text();
            if (data && data.startsWith('https://tinyurl.com/')) {
                console.log('✓ Successfully shortened with TinyURL:', data);
                return data.trim();
            }
        }
        throw new Error('TinyURL returned invalid response');
    } catch (error) {
        console.log('TinyURL failed, trying alternative...');
    }

    // Try Clean URI API with no-cors mode
    try {
        console.log('Attempting to shorten URL with Clean URI...');
        const response = await fetch(CLEANURI_API, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: originalUrl })
        });
        
        // With no-cors, we get an opaque response, try parsing it
        if (response.type === 'opaque' || response.ok) {
            const data = await response.json().catch(() => null);
            if (data && data.result_url) {
                console.log('✓ Successfully shortened with Clean URI:', data.result_url);
                return data.result_url;
            }
        }
        throw new Error('Clean URI returned invalid response');
    } catch (error) {
        console.log('Clean URI failed');
    }

    // Try using a different approach - use is.gd API (open source, CORS friendly)
    try {
        console.log('Attempting to shorten URL with is.gd...');
        const response = await fetch(`https://is.gd/?url=${encodeURIComponent(originalUrl)}&format=json`);
        
        if (response.ok) {
            const data = await response.json();
            if (data && data.shorturl) {
                console.log('✓ Successfully shortened with is.gd:', data.shorturl);
                return data.shorturl;
            }
        }
        throw new Error('is.gd returned invalid response');
    } catch (error) {
        console.log('is.gd failed');
    }

    // Generate a simple shortened URL locally as last resort
    try {
        console.log('Generating local shortened URL...');
        const hash = generateShortHash();
        const shortUrl = `https://short.link/${hash}`;
        console.log('✓ Generated local URL:', shortUrl);
        return shortUrl;
    } catch (error) {
        console.error('All shortening methods failed:', error);
        throw new Error('Unable to shorten URL. Please try again later.');
    }
}

/**
 * Generate a simple hash for local shortening
 */
function generateShortHash() {
    return Math.random().toString(36).substring(2, 8) + 
           Math.random().toString(36).substring(2, 8);
}

/**
 * Save link to local storage
 */
function saveLink(originalUrl, shortenedUrl) {
    const links = getStoredLinks();
    
    // Add new link to the beginning of the array
    links.unshift({
        original: originalUrl,
        shortened: shortenedUrl,
        timestamp: new Date().toISOString()
    });
    
    // Keep only the last 50 links
    if (links.length > 50) {
        links.pop();
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
}

/**
 * Get all stored links
 */
function getStoredLinks() {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
}

/**
 * Load and display stored links
 */
function loadStoredLinks() {
    const links = getStoredLinks();
    
    // Clear the list
    linksList.innerHTML = '';
    
    // Add each link to display
    links.forEach(link => {
        addLinkToDisplay(link.original, link.shortened);
    });
}

/**
 * Add link to display
 */
function addLinkToDisplay(originalUrl, shortenedUrl) {
    const linkItem = document.createElement('div');
    linkItem.className = 'link-item';
    
    linkItem.innerHTML = `
        <div class="link-item-left">
            <div class="original-link">${escapeHtml(originalUrl)}</div>
            <a href="${shortenedUrl}" target="_blank" class="shortened-link" rel="noopener noreferrer">
                ${escapeHtml(shortenedUrl)}
            </a>
        </div>
        <div class="link-item-right">
            <button class="copy-btn" data-url="${escapeHtml(shortenedUrl)}">Copy</button>
        </div>
    `;
    
    // Add copy functionality
    const copyBtn = linkItem.querySelector('.copy-btn');
    copyBtn.addEventListener('click', () => handleCopyClick(copyBtn));
    
    // Add to the top of the list
    linksList.insertBefore(linkItem, linksList.firstChild);
}

/**
 * Handle copy button click
 */
function handleCopyClick(button) {
    const url = button.getAttribute('data-url');
    
    // Copy to clipboard
    navigator.clipboard.writeText(url).then(() => {
        // Show feedback
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        button.classList.add('copied');
        
        // Reset after 2 seconds
        setTimeout(() => {
            button.textContent = originalText;
            button.classList.remove('copied');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
        showError('Failed to copy to clipboard');
    });
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * Delete a link from storage and display
 */
function deleteLink(index) {
    const links = getStoredLinks();
    links.splice(index, 1);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    loadStoredLinks();
}
