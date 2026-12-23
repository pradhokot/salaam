<?php

declare(strict_types=1);

/**
 * Sync Quran data from verified open APIs into static JSON files under docs/data/.
 *
 * Usage:
 *   php scripts/sync-quran.php --only=1          # Sync only Surah 1 (Al-Fatihah)
 *   php scripts/sync-quran.php --only=1,2,103    # Sync specific surahs
 *   php scripts/sync-quran.php                   # Sync all 114 surahs
 */

$rootDir = dirname(__DIR__);
$dataDir = $rootDir . '/docs/data';
$surahDir = $dataDir . '/surah';

if (!is_dir($surahDir) && !mkdir($surahDir, 0775, true) && !is_dir($surahDir)) {
    fwrite(STDERR, "Failed to create directory: {$surahDir}\n");
    exit(1);
}

$targetSurahs = parseTargetSurahs($argv);

echo "Syncing " . count($targetSurahs) . " surah(s)...\n";

$surahIndex = [];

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
            $tajweedMap[$ayahNum] = trim((string) $cleaned);
        }
    }

    // Map Quraish Shihab (Al-Muntakhab) intro & per-ayah brief tafsir
    $quraishIntro = '';
    $quraishTafsirMap = [];
    foreach (($qsEd['chapter'] ?? []) as $entry) {
        $vNum = (int) ($entry['verse'] ?? 0);
        $text = trim((string) ($entry['text'] ?? ''));
        if ($vNum === 1 && str_contains($text, ']]')) {
            [$introRaw, $verse1Text] = explode(']]', $text, 2);
            $quraishIntro = cleanQuraishIntro($introRaw);
            $quraishTafsirMap[1] = trim($verse1Text);
        } elseif ($vNum > 0) {
            $quraishTafsirMap[$vNum] = $text;
        }
    }

    $ayahs = [];
    foreach (($suratData['ayat'] ?? []) as $ayat) {
        $ayahNum = (int) $ayat['nomorAyat'];
        $ayahs[] = [
            'nomor' => $ayahNum,
            'arab_tajweed' => $tajweedMap[$ayahNum] ?? (string) $ayat['teksArab'],
            'arab_kemenag' => (string) $ayat['teksArab'],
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

    $surahFile = "{$surahDir}/{$nomor}.json";
    file_put_contents(
        $surahFile,
        json_encode($surahPayload, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . "\n"
    );

    $surahIndex[] = [
        'nomor' => $surahPayload['nomor'],
        'nama_arab' => $surahPayload['nama_arab'],
        'nama_latin' => $surahPayload['nama_latin'],
        'arti' => $surahPayload['arti'],
        'jumlah_ayat' => $surahPayload['jumlah_ayat'],
        'tempat_turun' => $surahPayload['tempat_turun'],
    ];

    if (count($targetSurahs) > 1) {
        usleep(150000); // Be polite to public APIs when syncing multiple surahs
    }
}

file_put_contents(
    "{$dataDir}/surahs.json",
    json_encode($surahIndex, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . "\n"
);

echo "Done! Wrote docs/data/surahs.json and " . count($surahIndex) . " surah file(s).\n";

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
