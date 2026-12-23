/**
 * Shared UI behaviors for Salaam:
 * - Bootstrap 5.3 Light/Dark theme toggle persisted in localStorage only on user choice
 * - Auto-hide sticky header (slide-up on scroll down, slide-down on scroll up)
 */

const STORAGE_THEME = 'salaam_theme_v1';

export function getPreferredTheme() {
    try {
        const saved = localStorage.getItem(STORAGE_THEME);
        if (saved === 'dark' || saved === 'light') return saved;
    } catch {
        // Ignore storage errors
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme, persist = false) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    if (persist) {
        try {
            localStorage.setItem(STORAGE_THEME, theme);
        } catch {
            // Ignore storage errors
        }
    }
}

export function initThemeToggle(buttonEl) {
    if (!buttonEl) return;

    function syncButton(theme) {
        const isDark = theme === 'dark';
        const icon = buttonEl.querySelector('i');
        if (icon) {
            icon.className = isDark ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
        }
        const label = isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
        buttonEl.setAttribute('aria-label', label);
        buttonEl.setAttribute('aria-pressed', String(isDark));
        buttonEl.title = label;
    }

    const initialTheme = document.documentElement.getAttribute('data-bs-theme') || getPreferredTheme();
    applyTheme(initialTheme, false);
    syncButton(initialTheme);

    buttonEl.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next, true);
        syncButton(next);
    });
}

export function initAutoHideHeader(headerEl) {
    if (!headerEl) return;

    let lastScrollY = Math.max(0, window.scrollY);
    let ticking = false;
    const hideThreshold = 64;
    const deltaThreshold = 6;

    function update() {
        const currentY = Math.max(0, window.scrollY);
        const delta = currentY - lastScrollY;

        if (currentY <= 16) {
            headerEl.classList.remove('is-hidden');
            lastScrollY = currentY;
        } else if (delta < -deltaThreshold) {
            headerEl.classList.remove('is-hidden');
            lastScrollY = currentY;
        } else if (currentY > hideThreshold && delta > deltaThreshold) {
            headerEl.classList.add('is-hidden');
            lastScrollY = currentY;
        }

        ticking = false;
    }

    window.addEventListener('scroll', () => {
        if (!ticking) {
            window.requestAnimationFrame(update);
            ticking = true;
        }
    }, { passive: true });
}
