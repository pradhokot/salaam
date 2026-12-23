import { getBookmarks, getLastRead, removeBookmark } from './quran-rules.js';
import { initAutoHideHeader, initThemeToggle } from './ui.js';

initThemeToggle(document.getElementById('theme-toggle'));
initAutoHideHeader(document.getElementById('site-header'));

const surahListEl = document.getElementById('surah-list');
const surahCountEl = document.getElementById('surah-count');
const searchInputEl = document.getElementById('surah-search');
const errorBannerEl = document.getElementById('error-banner');
const lastReadSectionEl = document.getElementById('last-read-section');
const lastReadTextEl = document.getElementById('last-read-text');
const lastReadLinkEl = document.getElementById('last-read-link');
const bookmarksSectionEl = document.getElementById('bookmarks-section');
const bookmarksListEl = document.getElementById('bookmarks-list');
const surahCardTemplate = document.getElementById('surah-card-template');

let allSurahs = [];

function renderLastRead() {
    const last = getLastRead();
    if (!last || !last.surahNomor) {
        lastReadSectionEl.classList.add('d-none');
        return;
    }

    lastReadTextEl.textContent = `QS. ${last.surahNama} (${last.surahNomor}) — Ayat ${last.ayahNomor}`;
    lastReadLinkEl.href = `./surah.html?nomor=${encodeURIComponent(last.surahNomor)}#ayat-${encodeURIComponent(last.ayahNomor)}`;
    lastReadSectionEl.classList.remove('d-none');
}

function renderBookmarks() {
    const bookmarks = getBookmarks();
    bookmarksListEl.replaceChildren();

    if (bookmarks.length === 0) {
        bookmarksSectionEl.classList.add('d-none');
        return;
    }

    bookmarksSectionEl.classList.remove('d-none');

    for (const item of bookmarks) {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center gap-2';

        const link = document.createElement('a');
        link.className = 'text-decoration-none fw-medium';
        link.href = `./surah.html?nomor=${encodeURIComponent(item.surahNomor)}#ayat-${encodeURIComponent(item.ayahNomor)}`;
        link.textContent = `QS. ${item.surahNama} (${item.surahNomor}) : Ayat ${item.ayahNomor}`;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-sm btn-outline-danger';
        removeBtn.dataset.removeSurah = String(item.surahNomor);
        removeBtn.dataset.removeAyah = String(item.ayahNomor);
        removeBtn.setAttribute('aria-label', `Hapus bookmark QS. ${item.surahNama} ayat ${item.ayahNomor}`);
        const trashIcon = document.createElement('i');
        trashIcon.className = 'bi bi-trash';
        trashIcon.setAttribute('aria-hidden', 'true');
        removeBtn.appendChild(trashIcon);

        li.append(link, removeBtn);
        bookmarksListEl.appendChild(li);
    }
}

function renderSurahs(list) {
    surahListEl.replaceChildren();
    surahCountEl.textContent = `${list.length} surah ditampilkan`;

    if (list.length === 0) {
        const emptyCol = document.createElement('div');
        emptyCol.className = 'col-12';
        const alert = document.createElement('div');
        alert.className = 'alert alert-secondary mb-0';
        alert.textContent = 'Surah tidak ditemukan. Coba kata kunci nama atau nomor surah lainnya.';
        emptyCol.appendChild(alert);
        surahListEl.appendChild(emptyCol);
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const surah of list) {
        const node = surahCardTemplate.content.cloneNode(true);
        const link = node.querySelector('[data-surah-link]');
        link.href = `./surah.html?nomor=${encodeURIComponent(surah.nomor)}`;
        node.querySelector('[data-surah-nomor]').textContent = String(surah.nomor);
        node.querySelector('[data-surah-latin]').textContent = surah.nama_latin;
        node.querySelector('[data-surah-arti]').textContent = surah.arti;
        node.querySelector('[data-surah-meta]').textContent = `${surah.tempat_turun} • ${surah.jumlah_ayat} ayat`;
        node.querySelector('[data-surah-arab]').textContent = surah.nama_arab;
        fragment.appendChild(node);
    }

    surahListEl.appendChild(fragment);
}

function normalizeSearchText(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/['’`-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function handleSearch() {
    const q = normalizeSearchText(searchInputEl.value);
    if (!q) {
        renderSurahs(allSurahs);
        return;
    }

    const filtered = allSurahs.filter((s) =>
        String(s.nomor) === q ||
        normalizeSearchText(s.nama_latin).includes(q) ||
        normalizeSearchText(s.arti).includes(q)
    );
    renderSurahs(filtered);
}

bookmarksListEl.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-remove-surah]');
    if (!btn) return;
    removeBookmark(Number(btn.dataset.removeSurah), Number(btn.dataset.removeAyah));
    renderBookmarks();
});

searchInputEl.addEventListener('input', handleSearch);

window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        renderLastRead();
        renderBookmarks();
    }
});

async function init() {
    try {
        renderLastRead();
        renderBookmarks();
    } catch {
        // Never let corrupted storage block loading the surah list
    }

    try {
        const response = await fetch('./data/surahs.json');
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        allSurahs = await response.json();
        handleSearch();
    } catch (err) {
        errorBannerEl.textContent = `Gagal memuat daftar surah (${err.message}). Pastikan halaman dijalankan melalui server HTTP / GitHub Pages.`;
        errorBannerEl.classList.remove('d-none');
        surahCountEl.textContent = '0 surah';
    }
}

init();
