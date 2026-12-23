import {
    TAJWEED_RULES,
    WAQAF_RULES,
    buildArabicFragment,
    getBookmarks,
    getLastRead,
    setLastRead,
    toArabicDigits,
    toggleBookmark
} from './quran-rules.js';
import { initAutoHideHeader, initThemeToggle } from './ui.js';

initThemeToggle(document.getElementById('theme-toggle'));
initAutoHideHeader(document.getElementById('site-header'));

const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
const STORAGE_READING_MODE = 'salaam_reading_mode_v1';
const STORAGE_TAJWEED = 'salaam_tajweed_v1';
const VALID_MODES = new Set(['per-ayat', 'mushaf', 'terjemahan']);

const loadingEl = document.getElementById('loading-state');
const errorEl = document.getElementById('error-state');
const contentEl = document.getElementById('surah-content');

const navSurahTitleEl = document.getElementById('nav-surah-title');
const surahTitleEl = document.getElementById('surah-title');
const surahArabEl = document.getElementById('surah-arab');
const surahSubtitleEl = document.getElementById('surah-subtitle');

const introQuraishEl = document.getElementById('intro-quraish');
const introKemenagEl = document.getElementById('intro-kemenag');

const basmalahEl = document.getElementById('basmalah-block');
const perAyatViewEl = document.getElementById('per-ayat-view');
const mushafViewEl = document.getElementById('mushaf-view');
const mushafFlowEl = document.getElementById('mushaf-flow');

const modePerAyatBtn = document.getElementById('mode-per-ayat');
const modeMushafBtn = document.getElementById('mode-mushaf');
const modeTerjemahanBtn = document.getElementById('mode-terjemahan');
const tajweedSwitchWrapEl = document.getElementById('tajweed-switch-wrap');
const tajweedSwitchEl = document.getElementById('toggle-tajweed');
const tajweedTipEl = document.getElementById('tajweed-tip');

const ruleBannerEl = document.getElementById('rule-info-banner');
const ruleSwatchEl = document.getElementById('rule-info-swatch');
const ruleTitleEl = document.getElementById('rule-info-title');
const ruleDescEl = document.getElementById('rule-info-desc');
const ruleCloseBtn = document.getElementById('rule-info-close');

const prevSurahLink = document.getElementById('prev-surah-link');
const nextSurahLink = document.getElementById('next-surah-link');

const ayahTemplate = document.getElementById('ayah-card-template');
const legendModalEl = document.getElementById('legendModal');
const waqafLegendBodyEl = document.getElementById('waqaf-legend-body');
const tajweedLegendBodyEl = document.getElementById('tajweed-legend-body');

// Offcanvas elements for Mushaf detail drawer
const offcanvasEl = document.getElementById('mushafDetailOffcanvas');
const offcanvasTitleEl = document.getElementById('mushaf-detail-title');
const offcanvasArabEl = document.getElementById('mushaf-detail-arab');
const offcanvasTransEl = document.getElementById('mushaf-detail-translation');
const offcanvasTafsirQsEl = document.getElementById('mushaf-tafsir-qs');
const offcanvasTafsirKemenagEl = document.getElementById('mushaf-tafsir-kemenag');
const offcanvasLastReadBtn = document.getElementById('mushaf-btn-last-read');
const offcanvasBookmarkBtn = document.getElementById('mushaf-btn-bookmark');

let currentSurah = null;
let activeMushafAyah = null;
let offcanvasInstance = null;

const ABBREV_REGEX = /\b(?:saw|swt|a|s|r|qs|hr|dkk|dst|hlm|no|dr|prof|kh|b|m|h)\.$/i;

function splitIntoReadableParagraphs(text) {
    const trimmed = text.trim();
    if (trimmed.length <= 420) return [trimmed];

    // Split into sentences while avoiding breaks after common Indonesian/Islamic abbreviations
    const sentences = [];
    let current = '';
    const tokens = trimmed.split(/(\s+)/);

    for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        current += tok;

        if (!/^\s+$/.test(tok) && /[.!?]["”')\]]*$/.test(tok)) {
            const nextWord = tokens[i + 2] || '';
            const startsUpper = /^[A-ZÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜ"“'(]/.test(nextWord);
            if (startsUpper && !ABBREV_REGEX.test(tok)) {
                sentences.push(current.trim());
                current = '';
                i++; // skip following whitespace token
            }
        }
    }
    if (current.trim()) {
        sentences.push(current.trim());
    }

    if (sentences.length <= 3) return [trimmed];

    const groups = [];
    let buf = [];
    let bufLen = 0;

    for (let i = 0; i < sentences.length; i++) {
        buf.push(sentences[i]);
        bufLen += sentences[i].length;
        const remaining = sentences.length - 1 - i;

        if ((buf.length >= 3 || (buf.length >= 2 && bufLen >= 380)) && remaining >= 2) {
            groups.push(buf.join(' '));
            buf = [];
            bufLen = 0;
        }
    }
    if (buf.length > 0) {
        groups.push(buf.join(' '));
    }

    return groups;
}

function extractInlineList(block) {
    // 1. Sequential alphabetic list after colon: ": a. ... b. ... c. ..."
    const alphaStart = block.search(/:\s+a\.\s+(?!s\.)/u);
    if (alphaStart !== -1 && /(?:^|[\s.;])b\.\s+/u.test(block.slice(alphaStart))) {
        const lead = block.slice(0, alphaStart + 1).trim();
        const rest = block.slice(alphaStart + 1).trim();
        const items = [];
        let cursor = 0;
        let code = 97; // 'a'

        while (code <= 122) {
            const ch = String.fromCharCode(code);
            const nextCh = String.fromCharCode(code + 1);
            const curRe = new RegExp(`(?:^|[\\s.;])${ch}\\.\\s+(?!s\\.)`, 'u');
            const curMatch = curRe.exec(rest.slice(cursor));
            if (!curMatch) break;

            const itemStart = cursor + curMatch.index + curMatch[0].length;
            let itemEnd = rest.length;

            if (code < 122) {
                const nextRe = new RegExp(`(?:[\\s.;])${nextCh}\\.\\s+(?!s\\.)`, 'u');
                const nextMatch = nextRe.exec(rest.slice(itemStart));
                if (nextMatch) {
                    itemEnd = itemStart + nextMatch.index + 1;
                }
            }

            const itemText = rest.slice(itemStart, itemEnd).trim();
            if (itemText) items.push(itemText);
            if (itemEnd === rest.length) break;
            cursor = itemEnd - 1;
            code++;
        }

        if (items.length >= 2) {
            return { lead, listType: 'a', items };
        }
    }

    // 2. Sequential numbered list after colon: ": 1) ... 2) ... 3) ..."
    const numStart = block.search(/:\s+1\)\s+/u);
    if (numStart !== -1 && /\s2\)\s+/u.test(block.slice(numStart))) {
        const lead = block.slice(0, numStart + 1).trim();
        const rest = block.slice(numStart + 1).trim();
        const items = [];
        let cursor = 0;
        let num = 1;

        while (num <= 30) {
            const curRe = new RegExp(`(?:^|\\s)${num}\\)\\s+`, 'u');
            const curMatch = curRe.exec(rest.slice(cursor));
            if (!curMatch) break;

            const itemStart = cursor + curMatch.index + curMatch[0].length;
            const nextRe = new RegExp(`\\s${num + 1}\\)\\s+`, 'u');
            const nextMatch = nextRe.exec(rest.slice(itemStart));
            const itemEnd = nextMatch ? itemStart + nextMatch.index : rest.length;

            const itemText = rest.slice(itemStart, itemEnd).trim();
            if (itemText) items.push(itemText);
            if (!nextMatch) break;
            cursor = itemEnd;
            num++;
        }

        if (items.length >= 2) {
            return { lead, listType: '1', items };
        }
    }

    // 3. Indonesian ordinal list after colon: ": Pertama: ... Kedua: ... Ketiga: ..."
    const ordStart = block.search(/:\s+Pertama:\s+/u);
    if (ordStart !== -1 && /\sKedua:\s+/u.test(block.slice(ordStart))) {
        const lead = block.slice(0, ordStart + 1).trim();
        const rest = block.slice(ordStart + 1).trim();
        const ordinals = ['Pertama', 'Kedua', 'Ketiga', 'Keempat', 'Kelima', 'Keenam'];
        const items = [];

        for (let i = 0; i < ordinals.length; i++) {
            const curRe = new RegExp(`(?:^|\\s)${ordinals[i]}:\\s+`, 'u');
            const curMatch = curRe.exec(rest);
            if (!curMatch) break;
            const itemStart = curMatch.index + curMatch[0].length;

            let itemEnd = rest.length;
            if (i + 1 < ordinals.length) {
                const nextRe = new RegExp(`\\s${ordinals[i + 1]}:\\s+`, 'u');
                const nextMatch = nextRe.exec(rest.slice(itemStart));
                if (nextMatch) itemEnd = itemStart + nextMatch.index;
            }

            const itemText = rest.slice(itemStart, itemEnd).trim();
            if (itemText) items.push(itemText);
        }

        if (items.length >= 2) {
            return { lead, listType: '1', items };
        }
    }

    return null;
}

function renderFormattedIntro(container, text) {
    container.replaceChildren();
    const cleaned = (text || '').trim();
    if (!cleaned) {
        const p = document.createElement('p');
        p.className = 'text-body-secondary mb-0';
        p.textContent = 'Data belum tersedia.';
        container.appendChild(p);
        return;
    }

    const rawBlocks = cleaned.split(/\n\n+/);
    for (const rawBlock of rawBlocks) {
        const block = rawBlock.trim();
        if (!block) continue;

        const parsedList = extractInlineList(block);
        if (parsedList) {
            for (const para of splitIntoReadableParagraphs(parsedList.lead)) {
                const p = document.createElement('p');
                p.textContent = para;
                container.appendChild(p);
            }

            const ol = document.createElement('ol');
            ol.className = 'intro-list';
            if (parsedList.listType !== '1') {
                ol.type = parsedList.listType;
            }
            for (const item of parsedList.items) {
                const li = document.createElement('li');
                li.textContent = item;
                ol.appendChild(li);
            }
            container.appendChild(ol);
        } else {
            for (const para of splitIntoReadableParagraphs(block)) {
                const p = document.createElement('p');
                p.textContent = para;
                container.appendChild(p);
            }
        }
    }
}

function appendParagraphs(container, text) {
    container.replaceChildren();
    const cleaned = (text || '').trim();
    if (!cleaned) {
        const p = document.createElement('p');
        p.className = 'text-body-secondary mb-0';
        p.textContent = 'Data belum tersedia.';
        container.appendChild(p);
        return;
    }

    const paragraphs = cleaned.split(/\n\n+/);
    paragraphs.forEach((para, idx) => {
        const p = document.createElement('p');
        p.className = idx === paragraphs.length - 1 ? 'mb-0' : 'mb-2';
        p.textContent = para.trim();
        container.appendChild(p);
    });
}

function showRuleInfo({ title, color, desc }) {
    ruleSwatchEl.style.backgroundColor = color;
    ruleTitleEl.textContent = title;
    ruleDescEl.textContent = desc;
    ruleBannerEl.classList.remove('d-none');
}

function renderLegendModal() {
    waqafLegendBodyEl.replaceChildren();
    for (const rule of Object.values(WAQAF_RULES)) {
        const tr = document.createElement('tr');

        const tdSymbol = document.createElement('td');
        tdSymbol.className = 'text-center fw-bold fs-5';
        tdSymbol.style.color = rule.color;
        tdSymbol.textContent = rule.symbol;

        const tdName = document.createElement('td');
        const swatch = document.createElement('span');
        swatch.className = 'color-swatch me-2';
        swatch.style.backgroundColor = rule.color;
        tdName.append(swatch, document.createTextNode(rule.name));

        const tdDesc = document.createElement('td');
        tdDesc.textContent = rule.desc;

        tr.append(tdSymbol, tdName, tdDesc);
        waqafLegendBodyEl.appendChild(tr);
    }

    tajweedLegendBodyEl.replaceChildren();
    const seenNames = new Set();
    for (const rule of Object.values(TAJWEED_RULES)) {
        if (seenNames.has(rule.name)) continue;
        seenNames.add(rule.name);

        const tr = document.createElement('tr');

        const tdName = document.createElement('td');
        tdName.className = 'text-nowrap';
        const swatch = document.createElement('span');
        swatch.className = 'color-swatch me-2';
        swatch.style.backgroundColor = rule.color;
        tdName.append(swatch, document.createTextNode(rule.name));

        const tdArabic = document.createElement('td');
        tdArabic.className = 'text-end';
        tdArabic.dir = 'rtl';
        tdArabic.textContent = rule.arabic;

        const tdDesc = document.createElement('td');
        tdDesc.textContent = rule.desc;

        tr.append(tdName, tdArabic, tdDesc);
        tajweedLegendBodyEl.appendChild(tr);
    }
}

function updateActionButtonStates() {
    if (!currentSurah) return;
    const last = getLastRead();
    const bookmarkedSet = new Set(
        getBookmarks()
            .filter((b) => b.surahNomor === currentSurah.nomor)
            .map((b) => b.ayahNomor)
    );

    // Update Per-Ayat buttons
    perAyatViewEl.querySelectorAll('article[data-ayah-nomor]').forEach((card) => {
        const ayahNum = Number(card.dataset.ayahNomor);
        const bmBtn = card.querySelector('[data-action="bookmark"]');
        const lrBtn = card.querySelector('[data-action="last-read"]');

        const savedBm = bookmarkedSet.has(ayahNum);
        bmBtn.classList.toggle('btn-warning', savedBm);
        bmBtn.classList.toggle('border-0', !savedBm);
        bmBtn.classList.toggle('shadow-none', !savedBm);
        bmBtn.setAttribute('aria-pressed', String(savedBm));
        bmBtn.querySelector('i').className = savedBm ? 'bi bi-bookmark-fill' : 'bi bi-bookmark';

        const isLast = Boolean(last && last.surahNomor === currentSurah.nomor && last.ayahNomor === ayahNum);
        lrBtn.classList.toggle('btn-success', isLast);
        lrBtn.classList.toggle('border-0', !isLast);
        lrBtn.classList.toggle('shadow-none', !isLast);
        lrBtn.setAttribute('aria-pressed', String(isLast));
    });

    // Update Offcanvas buttons if an ayah is selected in Mushaf mode
    if (activeMushafAyah) {
        const savedBm = bookmarkedSet.has(activeMushafAyah.nomor);
        offcanvasBookmarkBtn.classList.toggle('btn-warning', savedBm);
        offcanvasBookmarkBtn.classList.toggle('border-0', !savedBm);
        offcanvasBookmarkBtn.classList.toggle('shadow-none', !savedBm);
        offcanvasBookmarkBtn.setAttribute('aria-pressed', String(savedBm));
        offcanvasBookmarkBtn.textContent = savedBm ? 'Tersimpan di Bookmark' : 'Bookmark Ayat';

        const isLast = Boolean(last && last.surahNomor === currentSurah.nomor && last.ayahNomor === activeMushafAyah.nomor);
        offcanvasLastReadBtn.classList.toggle('btn-success', isLast);
        offcanvasLastReadBtn.classList.toggle('border-0', !isLast);
        offcanvasLastReadBtn.classList.toggle('shadow-none', !isLast);
        offcanvasLastReadBtn.setAttribute('aria-pressed', String(isLast));
        offcanvasLastReadBtn.textContent = isLast ? 'Terakhir Dibaca' : 'Tandai Terakhir Dibaca';
    }
}

function renderPerAyat(surah) {
    perAyatViewEl.replaceChildren();
    const fragment = document.createDocumentFragment();

    for (const ayat of surah.ayat) {
        const node = ayahTemplate.content.cloneNode(true);
        const article = node.querySelector('article');
        article.id = `ayat-${ayat.nomor}`;
        article.dataset.ayahNomor = String(ayat.nomor);

        node.querySelector('[data-ayah-badge]').textContent = `${surah.nomor}:${ayat.nomor}`;
        node.querySelector('[data-action="last-read"]').setAttribute('aria-label', `Tandai Ayat ${ayat.nomor} sebagai terakhir dibaca`);
        node.querySelector('[data-action="bookmark"]').setAttribute('aria-label', `Simpan bookmark Ayat ${ayat.nomor}`);

        const arabEl = node.querySelector('[data-ayah-arab]');
        arabEl.appendChild(buildArabicFragment(ayat.arab_tajweed));
        const endMarker = document.createElement('span');
        endMarker.className = 'arabic-verse-end';
        endMarker.textContent = `۝${toArabicDigits(ayat.nomor)}`;
        arabEl.appendChild(endMarker);

        node.querySelector('[data-ayah-translation]').textContent = ayat.terjemahan_kemenag;

        // Wire collapsible tafsir with unique IDs & full ARIA labels per ayah
        const tafsirId = `tafsir-collapse-${ayat.nomor}`;
        const tafsirBtn = node.querySelector('[data-tafsir-toggle]');
        const tafsirCollapse = node.querySelector('[data-tafsir-collapse]');
        tafsirBtn.setAttribute('data-bs-target', `#${tafsirId}`);
        tafsirBtn.setAttribute('aria-controls', tafsirId);
        tafsirBtn.setAttribute('aria-label', `Lihat tafsir Ayat ${ayat.nomor}`);
        tafsirCollapse.id = tafsirId;

        const qsTabBtnId = `tab-btn-qs-${ayat.nomor}`;
        const kemenagTabBtnId = `tab-btn-kemenag-${ayat.nomor}`;
        const qsTabId = `tafsir-qs-${ayat.nomor}`;
        const kemenagTabId = `tafsir-kemenag-${ayat.nomor}`;

        const qsTabBtn = node.querySelector('[data-tab-qs]');
        const kemenagTabBtn = node.querySelector('[data-tab-kemenag]');
        const qsPane = node.querySelector('[data-pane-qs]');
        const kemenagPane = node.querySelector('[data-pane-kemenag]');

        qsTabBtn.id = qsTabBtnId;
        qsTabBtn.setAttribute('data-bs-target', `#${qsTabId}`);
        qsTabBtn.setAttribute('aria-controls', qsTabId);
        qsPane.id = qsTabId;
        qsPane.setAttribute('aria-labelledby', qsTabBtnId);

        kemenagTabBtn.id = kemenagTabBtnId;
        kemenagTabBtn.setAttribute('data-bs-target', `#${kemenagTabId}`);
        kemenagTabBtn.setAttribute('aria-controls', kemenagTabId);
        kemenagPane.id = kemenagTabId;
        kemenagPane.setAttribute('aria-labelledby', kemenagTabBtnId);

        appendParagraphs(qsPane, ayat.tafsir_quraish_shihab);
        appendParagraphs(kemenagPane, ayat.tafsir_kemenag);

        fragment.appendChild(node);
    }

    perAyatViewEl.appendChild(fragment);
}

function renderMushaf(surah) {
    mushafFlowEl.replaceChildren();
    const fragment = document.createDocumentFragment();

    for (const ayat of surah.ayat) {
        const span = document.createElement('span');
        span.className = 'mushaf-ayah';
        span.dataset.mushafAyah = String(ayat.nomor);
        span.tabIndex = 0;
        span.setAttribute('role', 'button');
        span.setAttribute('aria-label', `Ayat ${ayat.nomor}, klik untuk melihat arti dan tafsir`);

        span.appendChild(buildArabicFragment(ayat.arab_tajweed));

        const endMarker = document.createElement('span');
        endMarker.className = 'arabic-verse-end';
        endMarker.textContent = `۝${toArabicDigits(ayat.nomor)}`;
        span.appendChild(endMarker);

        fragment.appendChild(span);
        fragment.appendChild(document.createTextNode(' '));
    }

    mushafFlowEl.appendChild(fragment);
}

function openMushafDetail(ayahNomor) {
    if (!currentSurah) return;
    const ayat = currentSurah.ayat.find((a) => a.nomor === ayahNomor);
    if (!ayat) return;

    activeMushafAyah = ayat;

    mushafFlowEl.querySelectorAll('.mushaf-ayah.is-active').forEach((el) => el.classList.remove('is-active'));
    const activeEl = mushafFlowEl.querySelector(`[data-mushaf-ayah="${ayahNomor}"]`);
    if (activeEl) activeEl.classList.add('is-active');

    offcanvasTitleEl.textContent = `QS. ${currentSurah.nama_latin} (${currentSurah.nomor}) : Ayat ${ayat.nomor}`;
    offcanvasArabEl.replaceChildren(buildArabicFragment(ayat.arab_tajweed));
    offcanvasTransEl.textContent = ayat.terjemahan_kemenag;
    appendParagraphs(offcanvasTafsirQsEl, ayat.tafsir_quraish_shihab);
    appendParagraphs(offcanvasTafsirKemenagEl, ayat.tafsir_kemenag);
    updateActionButtonStates();

    if (!offcanvasInstance && window.bootstrap?.Offcanvas) {
        offcanvasInstance = new window.bootstrap.Offcanvas(offcanvasEl);
    }
    offcanvasInstance?.show();
}

function getSavedReadingMode() {
    try {
        const saved = localStorage.getItem(STORAGE_READING_MODE);
        return VALID_MODES.has(saved) ? saved : 'per-ayat';
    } catch {
        return 'per-ayat';
    }
}

function getSavedTajweedEnabled() {
    try {
        const saved = localStorage.getItem(STORAGE_TAJWEED);
        return saved === null ? true : saved === '1';
    } catch {
        return true;
    }
}

function setTajweedEnabled(enabled, persist = true) {
    tajweedSwitchEl.checked = enabled;
    document.body.classList.toggle('tajweed-on', enabled);
    if (!enabled) {
        ruleBannerEl.classList.add('d-none');
    }
    if (persist) {
        try {
            localStorage.setItem(STORAGE_TAJWEED, enabled ? '1' : '0');
        } catch {
            // Ignore storage errors
        }
    }
}

function setReadingMode(mode, persist = true) {
    const safeMode = VALID_MODES.has(mode) ? mode : 'per-ayat';
    const isPerAyat = safeMode === 'per-ayat';
    const isMushaf = safeMode === 'mushaf';
    const isTerjemahan = safeMode === 'terjemahan';

    perAyatViewEl.classList.toggle('d-none', isMushaf);
    perAyatViewEl.classList.toggle('hide-arabic', isTerjemahan);
    mushafViewEl.classList.toggle('d-none', !isMushaf);

    const showBasmalah = !isTerjemahan && currentSurah && currentSurah.nomor !== 1 && currentSurah.nomor !== 9;
    basmalahEl.classList.toggle('d-none', !showBasmalah);

    tajweedSwitchWrapEl.classList.toggle('d-none', isTerjemahan);
    tajweedTipEl.classList.toggle('d-none', isTerjemahan);
    if (isTerjemahan) {
        ruleBannerEl.classList.add('d-none');
    }

    const modeButtons = [
        [modePerAyatBtn, isPerAyat],
        [modeMushafBtn, isMushaf],
        [modeTerjemahanBtn, isTerjemahan]
    ];
    for (const [btn, active] of modeButtons) {
        btn.classList.toggle('btn-primary', active);
        btn.classList.toggle('btn-outline-primary', !active);
        btn.setAttribute('aria-pressed', String(active));
    }

    if (persist) {
        try {
            localStorage.setItem(STORAGE_READING_MODE, safeMode);
        } catch {
            // Ignore storage errors
        }
    }
}

function handleTajweedOrWaqafClick(target) {
    if (!tajweedSwitchEl.checked) return false;

    const waqafEl = target.closest('.wq[data-waqaf-char]');
    if (waqafEl) {
        const rule = WAQAF_RULES[waqafEl.dataset.waqafChar];
        if (rule) {
            showRuleInfo({
                title: `Tanda Waqaf: ${rule.name} ${rule.symbol}`,
                color: rule.color,
                desc: rule.desc
            });
            return true;
        }
    }

    const tjEl = target.closest('.tj[data-tajweed-rule]');
    if (tjEl) {
        const rule = TAJWEED_RULES[tjEl.dataset.tajweedRule];
        if (rule) {
            showRuleInfo({
                title: `Tajwid: ${rule.name} (${rule.arabic})`,
                color: rule.color,
                desc: rule.desc
            });
            return true;
        }
    }

    return false;
}

// Event delegation for Per-Ayat interactions
perAyatViewEl.addEventListener('click', (event) => {
    if (handleTajweedOrWaqafClick(event.target)) return;

    const actionBtn = event.target.closest('button[data-action]');
    if (!actionBtn || !currentSurah) return;

    const card = actionBtn.closest('article[data-ayah-nomor]');
    const ayahNum = Number(card?.dataset.ayahNomor);
    if (!ayahNum) return;

    const payload = {
        surahNomor: currentSurah.nomor,
        surahNama: currentSurah.nama_latin,
        ayahNomor: ayahNum
    };

    if (actionBtn.dataset.action === 'bookmark') {
        toggleBookmark(payload);
        updateActionButtonStates();
    } else if (actionBtn.dataset.action === 'last-read') {
        setLastRead(payload);
        updateActionButtonStates();
    }
});

// Event delegation for Mushaf clicks & keyboard Enter/Space
// Tapping any verse opens its detail drawer reliably; Tajweed/Waqaf marks inside the drawer remain interactive
mushafFlowEl.addEventListener('click', (event) => {
    const ayahEl = event.target.closest('.mushaf-ayah[data-mushaf-ayah]');
    if (ayahEl) {
        openMushafDetail(Number(ayahEl.dataset.mushafAyah));
    }
});

offcanvasEl.addEventListener('hidden.bs.offcanvas', () => {
    mushafFlowEl.querySelectorAll('.mushaf-ayah.is-active').forEach((el) => el.classList.remove('is-active'));
    activeMushafAyah = null;
    ruleBannerEl.classList.add('d-none');
});

legendModalEl?.addEventListener('show.bs.modal', () => {
    ruleBannerEl.classList.add('d-none');
});

mushafFlowEl.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const ayahEl = event.target.closest('.mushaf-ayah[data-mushaf-ayah]');
    if (!ayahEl) return;
    event.preventDefault();
    openMushafDetail(Number(ayahEl.dataset.mushafAyah));
});

offcanvasArabEl.addEventListener('click', (event) => {
    handleTajweedOrWaqafClick(event.target);
});

offcanvasBookmarkBtn.addEventListener('click', () => {
    if (!currentSurah || !activeMushafAyah) return;
    toggleBookmark({
        surahNomor: currentSurah.nomor,
        surahNama: currentSurah.nama_latin,
        ayahNomor: activeMushafAyah.nomor
    });
    updateActionButtonStates();
});

offcanvasLastReadBtn.addEventListener('click', () => {
    if (!currentSurah || !activeMushafAyah) return;
    setLastRead({
        surahNomor: currentSurah.nomor,
        surahNama: currentSurah.nama_latin,
        ayahNomor: activeMushafAyah.nomor
    });
    updateActionButtonStates();
});

modePerAyatBtn.addEventListener('click', () => setReadingMode('per-ayat'));
modeMushafBtn.addEventListener('click', () => setReadingMode('mushaf'));
modeTerjemahanBtn.addEventListener('click', () => setReadingMode('terjemahan'));

tajweedSwitchEl.addEventListener('change', () => {
    setTajweedEnabled(tajweedSwitchEl.checked, true);
});

ruleCloseBtn.addEventListener('click', () => {
    ruleBannerEl.classList.add('d-none');
});

async function setupSurahNavigation(currentNomor) {
    try {
        const res = await fetch('./data/surahs.json');
        if (!res.ok) return;
        const list = await res.json();
        const idx = list.findIndex((s) => s.nomor === currentNomor);

        if (idx > 0) {
            const prev = list[idx - 1];
            prevSurahLink.href = `./surah.html?nomor=${prev.nomor}`;
            const prevDesktop = prevSurahLink.querySelector('.d-none.d-md-inline');
            if (prevDesktop) {
                prevDesktop.textContent = `${prev.nomor}. ${prev.nama_latin}`;
            }
            prevSurahLink.title = `Surah Sebelumnya: ${prev.nomor}. ${prev.nama_latin}`;
            prevSurahLink.classList.remove('disabled');
            prevSurahLink.removeAttribute('aria-disabled');
            prevSurahLink.removeAttribute('tabindex');
        }
        if (idx >= 0 && idx < list.length - 1) {
            const next = list[idx + 1];
            nextSurahLink.href = `./surah.html?nomor=${next.nomor}`;
            const nextDesktop = nextSurahLink.querySelector('.d-none.d-md-inline');
            if (nextDesktop) {
                nextDesktop.textContent = `${next.nomor}. ${next.nama_latin}`;
            }
            nextSurahLink.title = `Surah Selanjutnya: ${next.nomor}. ${next.nama_latin}`;
            nextSurahLink.classList.remove('disabled');
            nextSurahLink.removeAttribute('aria-disabled');
            nextSurahLink.removeAttribute('tabindex');
        }
    } catch {
        // Navigation stays disabled when surahs.json has no neighbors
    }
}

async function init() {
    renderLegendModal();

    const params = new URLSearchParams(window.location.search);
    const nomor = Number(params.get('nomor') || 1);

    if (!Number.isInteger(nomor) || nomor < 1 || nomor > 114) {
        loadingEl.classList.add('d-none');
        errorEl.textContent = 'Nomor surah tidak valid. Pilih nomor surah antara 1 sampai 114.';
        errorEl.classList.remove('d-none');
        return;
    }

    try {
        const response = await fetch(`./data/surah/${nomor}.json`);
        if (!response.ok) {
            throw new Error(`Surah nomor ${nomor} belum tersedia pada data lokal (HTTP ${response.status}).`);
        }

        currentSurah = await response.json();

        document.title = `QS. ${currentSurah.nama_latin} — Salaam`;
        navSurahTitleEl.textContent = `${currentSurah.nomor}. ${currentSurah.nama_latin}`;
        surahTitleEl.textContent = `${currentSurah.nomor}. ${currentSurah.nama_latin}`;
        surahArabEl.textContent = currentSurah.nama_arab;
        surahSubtitleEl.textContent = `${currentSurah.arti} • ${currentSurah.tempat_turun} • ${currentSurah.jumlah_ayat} Ayat`;

        renderFormattedIntro(introQuraishEl, currentSurah.pengantar_quraish_shihab);
        renderFormattedIntro(introKemenagEl, currentSurah.ringkasan_kemenag);

        // If Al-Muntakhab intro is not present (e.g. Surah 4 & 14), default to Kemenag RI summary tab
        if (!(currentSurah.pengantar_quraish_shihab || '').trim()) {
            const kemenagTab = document.getElementById('tab-intro-kemenag');
            if (kemenagTab && window.bootstrap?.Tab) {
                new window.bootstrap.Tab(kemenagTab).show();
            }
        }

        // Prepare Basmalah text (visibility controlled by setReadingMode)
        if (currentSurah.nomor !== 1 && currentSurah.nomor !== 9) {
            basmalahEl.textContent = BASMALAH_TEXT;
        }

        renderPerAyat(currentSurah);
        renderMushaf(currentSurah);
        const initialMode = getSavedReadingMode();
        setTajweedEnabled(getSavedTajweedEnabled(), false);
        setReadingMode(initialMode, false);
        updateActionButtonStates();

        loadingEl.classList.add('d-none');
        contentEl.classList.remove('d-none');

        // Load prev/next surah links without blocking surah display
        setupSurahNavigation(currentSurah.nomor);

        // Safe hash scroll supporting both Per-Ayat/Terjemahan and Mushaf modes
        scrollToHashAyah(initialMode);
    } catch (err) {
        loadingEl.classList.add('d-none');
        errorEl.textContent = err.message;
        errorEl.classList.remove('d-none');
    }
}

function scrollToHashAyah(activeMode) {
    const match = /^#ayat-(\d+)$/.exec(window.location.hash || '');
    if (!match) return;
    const ayahNum = Number(match[1]);
    if (!Number.isInteger(ayahNum) || ayahNum < 1) return;

    const targetEl = activeMode === 'mushaf'
        ? mushafFlowEl.querySelector(`.mushaf-ayah[data-mushaf-ayah="${ayahNum}"]`)
        : document.getElementById(`ayat-${ayahNum}`);

    if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

init();
