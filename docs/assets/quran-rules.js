/**
 * Tajweed & Waqaf dictionaries, safe DOM Arabic renderer (zero raw innerHTML),
 * and localStorage helpers for Salaam.
 */

export const TAJWEED_RULES = {
    ikhafa: {
        name: 'Ikhfa Haqiqi',
        arabic: 'إخفاء حقيقي',
        color: 'var(--tj-ikhafa)',
        desc: 'Nun sukun atau tanwin dibaca samar disertai dengung (2 harakat) ketika bertemu 15 huruf ikhfa.'
    },
    ikhafa_shafawi: {
        name: 'Ikhfa Syafawi',
        arabic: 'إخفاء شفوي',
        color: 'var(--tj-ikhafa-shafawi)',
        desc: 'Mim sukun bertemu huruf ba (ب) dibaca samar di bibir disertai dengung (2 harakat).'
    },
    iqlab: {
        name: 'Iqlab',
        arabic: 'إقلاب',
        color: 'var(--tj-iqlab)',
        desc: 'Nun sukun atau tanwin bertemu huruf ba (ب) berubah bunyi menjadi mim disertai dengung (2 harakat).'
    },
    idgham_ghunnah: {
        name: 'Idgham Bighunnah',
        arabic: 'إدغام بغنة',
        color: 'var(--tj-idgham-ghunnah)',
        desc: 'Nun sukun atau tanwin melebur ke huruf ي، ن، م، و disertai dengung (2 harakat).'
    },
    idgham_wo_ghunnah: {
        name: 'Idgham Bilaghunnah',
        arabic: 'إدغام بلا غنة',
        color: 'var(--tj-idgham-wo)',
        desc: 'Nun sukun atau tanwin melebur ke huruf ل atau ر tanpa dengung.'
    },
    idgham_shafawi: {
        name: 'Idgham Mimi (Syafawi)',
        arabic: 'إدغام شفوي',
        color: 'var(--tj-idgham-shafawi)',
        desc: 'Mim sukun bertemu mim (م) dilebur menjadi satu disertai dengung (2 harakat).'
    },
    idgham_mutajanisayn: {
        name: 'Idgham Mutajanisain',
        arabic: 'إدغام متجانسين',
        color: 'var(--tj-idgham-other)',
        desc: 'Dua huruf yang sama makhrajnya namun beda sifat melebur menjadi satu.'
    },
    idgham_mutaqaribayn: {
        name: 'Idgham Mutaqaribain',
        arabic: 'إدغام متقاربين',
        color: 'var(--tj-idgham-other)',
        desc: 'Dua huruf yang berdekatan makhraj dan sifatnya melebur menjadi satu.'
    },
    ghunnah: {
        name: 'Ghunnah Musyaddadah',
        arabic: 'غنة',
        color: 'var(--tj-ghunnah)',
        desc: 'Huruf nun bertasydid (نّ) atau mim bertasydid (مّ) dibaca berdengung (2 harakat).'
    },
    qalqalah: {
        name: 'Qalqalah',
        arabic: 'قلقلة',
        color: 'var(--tj-qalqalah)',
        desc: 'Huruf ق، ط، ب، ج، د yang sukun atau diwaqafkan dibaca memantul.'
    },
    qalaqah: {
        name: 'Qalqalah',
        arabic: 'قلقلة',
        color: 'var(--tj-qalqalah)',
        desc: 'Huruf ق، ط، ب، ج، د yang sukun atau diwaqafkan dibaca memantul.'
    },
    madda_normal: {
        name: 'Mad Thabi\'i (Asli)',
        arabic: 'مد طبيعي',
        color: 'var(--tj-mad-normal)',
        desc: 'Bacaan panjang standar sepanjang 2 harakat.'
    },
    madda_permissible: {
        name: 'Mad Jaiz / Aridh Lissukun',
        arabic: 'مد جائز / عارض للسكون',
        color: 'var(--tj-mad-permissible)',
        desc: 'Bacaan panjang yang boleh dibaca 2, 4, atau 6 harakat (misalnya saat berhenti di akhir ayat).'
    },
    madda_obligatory: {
        name: 'Mad Wajib Muttashil',
        arabic: 'مد واجب متصل',
        color: 'var(--tj-mad-obligatory)',
        desc: 'Huruf mad bertemu hamzah dalam satu kata, wajib dibaca panjang 4–5 harakat.'
    },
    madda_obligatory_mottasel: {
        name: 'Mad Wajib Muttashil',
        arabic: 'مد واجب متصل',
        color: 'var(--tj-mad-obligatory)',
        desc: 'Huruf mad bertemu hamzah dalam satu kata, wajib dibaca panjang 4–5 harakat.'
    },
    madda_obligatory_monfasel: {
        name: 'Mad Jaiz Munfashil',
        arabic: 'مد جائز منفصل',
        color: 'var(--tj-mad-obligatory)',
        desc: 'Huruf mad bertemu hamzah di kata berikutnya, dibaca panjang 4–5 harakat.'
    },
    madda_necessary: {
        name: 'Mad Lazim',
        arabic: 'مد لازم',
        color: 'var(--tj-mad-necessary)',
        desc: 'Huruf mad bertemu tasydid atau sukun asli, wajib dibaca panjang 6 harakat.'
    },
    laam_shamsiyah: {
        name: 'Alif Lam Syamsiyah',
        arabic: 'لام شمسية',
        color: 'var(--tj-muted)',
        desc: 'Huruf lam tidak dibaca jelas, melainkan langsung melebur ke huruf syamsiyah bertasydid sesudahnya.'
    },
    ham_wasl: {
        name: 'Hamzah Washal',
        arabic: 'همزة الوصل',
        color: 'var(--tj-muted)',
        desc: 'Tidak dibaca apabila bacaan disambung dari kata sebelumnya; hanya dibaca saat memulai bacaan.'
    },
    slnt: {
        name: 'Huruf Tidak Dilafalkan',
        arabic: 'حرف صامت',
        color: 'var(--tj-muted)',
        desc: 'Huruf tertulis pada Rasm Utsmani tetapi tidak dilafalkan ketika dibaca.'
    }
};

export const WAQAF_RULES = {
    '\u06D8': {
        key: 'lazim',
        symbol: 'مـ (ۘ)',
        name: 'Waqaf Lazim',
        color: 'var(--wq-lazim)',
        desc: 'Harus berhenti. Meneruskan bacaan dapat mengubah makna ayat.'
    },
    '\u06D9': {
        key: 'mamnu',
        symbol: 'لا (ۙ)',
        name: 'Waqaf Mamnu\' (Laa Waqfa)',
        color: 'var(--wq-mamnu)',
        desc: 'Dilarang berhenti di sini (kecuali di akhir ayat atau darurat kehabisan napas).'
    },
    '\u06D7': {
        key: 'waqfu_aula',
        symbol: 'قلى (ۗ)',
        name: 'Al-Waqfu Aula',
        color: 'var(--wq-waqfu-aula)',
        desc: 'Lebih utama berhenti, namun tetap boleh dilanjutkan.'
    },
    '\u06D6': {
        key: 'waslu_aula',
        symbol: 'صلى (ۖ)',
        name: 'Al-Waslu Aula',
        color: 'var(--wq-waslu-aula)',
        desc: 'Lebih utama disambung (lanjut), namun tetap boleh berhenti.'
    },
    '\u06DA': {
        key: 'jaiz',
        symbol: 'ج (ۚ)',
        name: 'Waqaf Jaiz',
        color: 'var(--wq-jaiz)',
        desc: 'Boleh berhenti dan boleh juga melanjutkan bacaan.'
    },
    '\u06DB': {
        key: 'muanaqah',
        symbol: '؞ (ۛ)',
        name: 'Waqaf Mu\'anaqah',
        color: 'var(--wq-muanaqah)',
        desc: 'Berhenti pada salah satu tanda titik tiga saja, jangan berhenti di keduanya.'
    },
    '\u06DC': {
        key: 'saktah',
        symbol: 'س (ۜ)',
        name: 'Saktah',
        color: 'var(--wq-saktah)',
        desc: 'Berhenti sejenak sekira 2 harakat tanpa mengambil napas, lalu lanjut membaca.'
    }
};

const WAQAF_REGEX = /([\u06D6-\u06DC])/g;
const TAJWEED_TOKEN_REGEX = /<tajweed\s+class=["']?([a-z_]+)["']?\s*>|<\/tajweed>/gi;

/**
 * Append plain text while wrapping recognized Unicode waqaf characters in interactive spans.
 */
function appendTextWithWaqaf(parent, text) {
    const parts = text.split(WAQAF_REGEX);
    for (const part of parts) {
        if (!part) continue;
        const waqaf = WAQAF_RULES[part];
        if (waqaf) {
            const span = document.createElement('span');
            span.className = `wq wq-${waqaf.key}`;
            span.dataset.waqafChar = part;
            span.title = `${waqaf.name}: ${waqaf.desc}`;
            span.textContent = part;
            parent.appendChild(span);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    }
}

/**
 * Safely parse Quran.com uthmani_tajweed markup (including nested <tajweed> tags)
 * into DOM nodes using textContent only.
 */
export function buildArabicFragment(tajweedMarkup) {
    const root = document.createDocumentFragment();
    const stack = [root];
    const source = typeof tajweedMarkup === 'string' ? tajweedMarkup : '';
    let lastIndex = 0;
    TAJWEED_TOKEN_REGEX.lastIndex = 0;

    let match;
    while ((match = TAJWEED_TOKEN_REGEX.exec(source)) !== null) {
        if (match.index > lastIndex) {
            appendTextWithWaqaf(stack[stack.length - 1], source.slice(lastIndex, match.index));
        }

        if (match[1]) {
            const ruleKey = match[1].toLowerCase();
            const rule = TAJWEED_RULES[ruleKey];
            if (rule) {
                const span = document.createElement('span');
                span.className = `tj tj-${ruleKey}`;
                span.dataset.tajweedRule = ruleKey;
                span.title = `${rule.name}: ${rule.desc}`;
                stack[stack.length - 1].appendChild(span);
                stack.push(span);
            } else {
                stack.push(stack[stack.length - 1]);
            }
        } else if (stack.length > 1) {
            stack.pop();
        }

        lastIndex = TAJWEED_TOKEN_REGEX.lastIndex;
    }

    if (lastIndex < source.length) {
        appendTextWithWaqaf(stack[stack.length - 1], source.slice(lastIndex));
    }

    return root;
}

export function toArabicDigits(num) {
    const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return String(num).replace(/\d/g, (d) => digits[Number(d)]);
}

/* LocalStorage helpers (Last Read & Bookmarks) */
const STORAGE_LAST_READ = 'salaam_last_read_v1';
const STORAGE_BOOKMARKS = 'salaam_bookmarks_v1';

function isValidAyahEntry(entry) {
    return (
        entry !== null &&
        typeof entry === 'object' &&
        Number.isInteger(entry.surahNomor) &&
        entry.surahNomor >= 1 &&
        entry.surahNomor <= 114 &&
        Number.isInteger(entry.ayahNomor) &&
        entry.ayahNomor >= 1 &&
        typeof entry.surahNama === 'string' &&
        entry.surahNama.trim().length > 0
    );
}

export function getLastRead() {
    try {
        const raw = localStorage.getItem(STORAGE_LAST_READ);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return isValidAyahEntry(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

export function setLastRead(entry) {
    if (!isValidAyahEntry(entry)) return;
    try {
        localStorage.setItem(STORAGE_LAST_READ, JSON.stringify({
            surahNomor: entry.surahNomor,
            surahNama: entry.surahNama,
            ayahNomor: entry.ayahNomor,
            savedAt: new Date().toISOString()
        }));
    } catch {
        // Ignore storage quota / private mode errors
    }
}

export function getBookmarks() {
    try {
        const raw = localStorage.getItem(STORAGE_BOOKMARKS);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter(isValidAyahEntry) : [];
    } catch {
        return [];
    }
}

export function isBookmarked(surahNomor, ayahNomor) {
    return getBookmarks().some((b) => b.surahNomor === surahNomor && b.ayahNomor === ayahNomor);
}

export function toggleBookmark(entry) {
    const list = getBookmarks();
    const idx = list.findIndex((b) => b.surahNomor === entry.surahNomor && b.ayahNomor === entry.ayahNomor);
    let added = false;

    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.unshift({
            ...entry,
            savedAt: new Date().toISOString()
        });
        added = true;
    }

    try {
        localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }

    return added;
}

export function removeBookmark(surahNomor, ayahNomor) {
    const next = getBookmarks().filter((b) => !(b.surahNomor === surahNomor && b.ayahNomor === ayahNomor));
    try {
        localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(next));
    } catch {
        // Ignore storage errors
    }
    return next;
}
