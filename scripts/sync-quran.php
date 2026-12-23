<?php

declare(strict_types=1);

/**
 * Sync Quran data from verified open APIs into static JSON files under docs/data/.
 *
 * Usage (CLI only):
 *   php scripts/sync-quran.php --only=1          # Sync only Surah 1 (Al-Fatihah)
 *   php scripts/sync-quran.php --only=1,2,103    # Sync specific surahs
 *   php scripts/sync-quran.php                   # Sync all 114 surahs
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

$rootDir = dirname(__DIR__);
$dataDir = $rootDir . '/docs/data';
$surahDir = $dataDir . '/surah';

if (!is_dir($surahDir) && !mkdir($surahDir, 0775, true) && !is_dir($surahDir)) {
    fwrite(STDERR, "Failed to create directory: {$surahDir}\n");
    exit(1);
}

$targetSurahs = parseTargetSurahs($argv);

// Load existing surahs.json when doing partial sync so we never wipe out other surahs
$indexFile = "{$dataDir}/surahs.json";
$surahIndexMap = [];
if (is_file($indexFile)) {
    $existingRaw = @file_get_contents($indexFile);
    $existing = is_string($existingRaw) ? json_decode($existingRaw, true) : null;
    if (is_array($existing)) {
        foreach ($existing as $row) {
            if (isset($row['nomor']) && is_int($row['nomor'])) {
                $surahIndexMap[$row['nomor']] = $row;
            }
        }
    }
}

echo "Syncing " . count($targetSurahs) . " surah(s)...\n";

foreach ($targetSurahs as $nomor) {
    echo sprintf("[%d] Fetching data...\n", $nomor);

    $eqSurat = fetchJson("https://equran.id/api/v2/surat/{$nomor}");
    $eqTafsir = fetchJson("https://equran.id/api/v2/tafsir/{$nomor}");
    $qcTajweed = fetchJson("https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number={$nomor}");
    $qsEd = fetchJson("https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ind-muhammadquraish/{$nomor}.json");

    $suratData = $eqSurat['data'] ?? null;
    if (!is_array($suratData)) {
        fwrite(STDERR, "Invalid equran.id surat payload for surah {$nomor}\n");
        exit(1);
    }

    // Map Kemenag tafsir by ayat number
    $kemenagTafsirMap = [];
    foreach (($eqTafsir['data']['tafsir'] ?? []) as $item) {
        $kemenagTafsirMap[(int) $item['ayat']] = trim((string) ($item['teks'] ?? ''));
    }

    // Map Quran.com uthmani_tajweed by ayat number
    $tajweedMap = [];
    foreach (($qcTajweed['verses'] ?? []) as $verse) {
        $parts = explode(':', (string) ($verse['verse_key'] ?? ''));
        $ayahNum = isset($parts[1]) ? (int) $parts[1] : 0;
        if ($ayahNum > 0) {
            $raw = (string) ($verse['text_uthmani_tajweed'] ?? '');
            // Remove trailing verse end span like <span class=end>١</span>
            $cleaned = preg_replace('/\s*<span\s+class=["\']?end["\']?[^>]*>.*?<\/span>\s*$/u', '', $raw);
            // Repair known upstream Quran.com typo in Surah 32:3 (missing opening tag before >ٮٰ</tajweed>)
            $cleaned = str_replace('فْتَرَ>ٮٰ</tajweed>', 'فْتَرَ<tajweed class=madda_normal>ٮٰ</tajweed>', (string) $cleaned);
            $tajweedMap[$ayahNum] = trim($cleaned);
        }
    }

    // Map Quraish Shihab (Al-Muntakhab) intro & per-ayah brief tafsir
    $quraishIntro = '';
    $quraishTafsirMap = [];
    foreach (($qsEd['chapter'] ?? []) as $entry) {
        $vNum = (int) ($entry['verse'] ?? 0);
        if ($vNum <= 0) {
            continue;
        }
        $text = trim((string) ($entry['text'] ?? ''));
        if (str_contains($text, ']]')) {
            [$introRaw, $afterIntro] = explode(']]', $text, 2);
            if ($quraishIntro === '') {
                $quraishIntro = cleanQuraishIntro($introRaw);
            }
            $quraishTafsirMap[$vNum] = trim($afterIntro);
        } else {
            $quraishTafsirMap[$vNum] = $text;
        }
    }

    $ayahs = [];
    foreach (($suratData['ayat'] ?? []) as $ayat) {
        $ayahNum = (int) $ayat['nomorAyat'];
        $ayahs[] = [
            'nomor' => $ayahNum,
            'arab_tajweed' => $tajweedMap[$ayahNum] ?? (string) $ayat['teksArab'],
            'terjemahan_kemenag' => trim((string) ($ayat['teksIndonesia'] ?? '')),
            'tafsir_quraish_shihab' => $quraishTafsirMap[$ayahNum] ?? '',
            'tafsir_kemenag' => $kemenagTafsirMap[$ayahNum] ?? '',
        ];
    }

    $kemenagSummary = cleanHtmlToText((string) ($suratData['deskripsi'] ?? ''));

    $surahPayload = [
        'nomor' => (int) $suratData['nomor'],
        'nama_arab' => (string) $suratData['nama'],
        'nama_latin' => (string) $suratData['namaLatin'],
        'arti' => (string) $suratData['arti'],
        'jumlah_ayat' => (int) $suratData['jumlahAyat'],
        'tempat_turun' => (string) $suratData['tempatTurun'],
        'pengantar_quraish_shihab' => $quraishIntro,
        'ringkasan_kemenag' => $kemenagSummary,
        'ayat' => $ayahs,
    ];

    writeJsonAtomic("{$surahDir}/{$nomor}.json", $surahPayload, false);

    $surahIndexMap[$surahPayload['nomor']] = [
        'nomor' => $surahPayload['nomor'],
        'nama_arab' => $surahPayload['nama_arab'],
        'nama_latin' => $surahPayload['nama_latin'],
        'arti' => $surahPayload['arti'],
        'jumlah_ayat' => $surahPayload['jumlah_ayat'],
        'tempat_turun' => $surahPayload['tempat_turun'],
    ];

    if (count($targetSurahs) > 1) {
        usleep(150000);
    }
}

ksort($surahIndexMap);
writeJsonAtomic($indexFile, array_values($surahIndexMap), true);

echo "Done! Updated docs/data/surahs.json (" . count($surahIndexMap) . " surahs) and synced " . count($targetSurahs) . " surah file(s).\n";

/**
 * @param list<string> $argv
 * @return list<int>
 */
function parseTargetSurahs(array $argv): array
{
    foreach ($argv as $arg) {
        if (str_starts_with($arg, '--only=')) {
            $raw = substr($arg, strlen('--only='));
            $nums = array_filter(
                array_map('intval', explode(',', $raw)),
                static fn (int $n): bool => $n >= 1 && $n <= 114
            );
            $nums = array_values(array_unique($nums));
            sort($nums);
            if ($nums === []) {
                fwrite(STDERR, "Invalid --only value. Expected surah numbers 1..114.\n");
                exit(1);
            }
            return $nums;
        }
    }

    return range(1, 114);
}

/**
 * @return array<string, mixed>
 */
function fetchJson(string $url): array
{
    $context = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 25,
            'header' => "User-Agent: Salaam-Quran-Sync/1.0\r\nAccept: application/json\r\n",
        ],
    ]);

    $maxAttempts = 3;
    for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
        $body = @file_get_contents($url, false, $context);
        if ($body !== false) {
            $decoded = json_decode($body, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }
        if ($attempt < $maxAttempts) {
            usleep(400000 * $attempt);
        }
    }

    fwrite(STDERR, "HTTP/JSON fetch failed after {$maxAttempts} attempts: {$url}\n");
    exit(1);
}

function writeJsonAtomic(string $path, mixed $payload, bool $pretty): void
{
    $flags = JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR;
    if ($pretty) {
        $flags |= JSON_PRETTY_PRINT;
    }

    $json = json_encode($payload, $flags) . "\n";
    $tmp = $path . '.tmp.' . getmypid();

    if (file_put_contents($tmp, $json) === false || !rename($tmp, $path)) {
        @unlink($tmp);
        fwrite(STDERR, "Failed to write file atomically: {$path}\n");
        exit(1);
    }
}

function cleanHtmlToText(string $html): string
{
    $text = preg_replace('/<br\s*\/?>/i', "\n\n", $html);
    $text = strip_tags((string) $text);
    $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $text = preg_replace('/[ \t]+/', ' ', $text);
    $text = preg_replace('/\n{3,}/', "\n\n", (string) $text);
    return trim((string) $text);
}

function cleanQuraishIntro(string $raw): string
{
    $cleaned = trim($raw);
    if (str_contains($cleaned, '~')) {
        [, $afterTilde] = explode('~', $cleaned, 2);
        return trim($afterTilde);
    }
    return $cleaned;
}
