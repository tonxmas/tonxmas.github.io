<?php
/* ตารางและตัวช่วยของหน้าแต่งต้นคริสต์มาส */

const XMAS_PUBLIC = 'public';
const XMAS_ITEMS = [
    'ball', 'stripe', 'tiny', 'drop', 'bell', 'cane', 'star', 'heart', 'flake', 'bow', 'ginger', 'sock',
    'icicle', 'candle', 'cone', 'mitten', 'gift', 'tall', 'teddy', 'snowman', 'cat', 'train', 'lantern',
    'santa', 'deer', 'angel', 'bird', 'wreath', 'holly', 'globe', 'lolly', 'shroom', 'moon', 'letter', 'disco',
    'penguin', 'dog', 'elephant', 'nut', 'sled', 'tuktuk', 'cake', 'cocoa', 'poin',
    'stripesock', 'giftsock', 'socks',
];
const XMAS_STRINGS = ['lights', 'beads', 'tinsel'];
const XMAS_MAX_ITEMS = 160;
const XMAS_MAX_TREES = 20;

function xmas_tables(): void
{
    try {
        db()->query('SELECT 1 FROM xmas_gifts LIMIT 1');
        return;
    } catch (Throwable $e) { /* ยังไม่มีตาราง */ }
    $mysql = db_driver() === 'mysql';
    $ID = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $END = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
    db()->exec("CREATE TABLE IF NOT EXISTS xmas_trees (
        id $ID, owner CHAR(64) NOT NULL, design TEXT NOT NULL,
        ip VARCHAR(45) NOT NULL DEFAULT '', created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)$END");
    db()->exec("CREATE TABLE IF NOT EXISTS xmas_groves (
        id $ID, code VARCHAR(20) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL, owner CHAR(64) NOT NULL DEFAULT '',
        ip VARCHAR(45) NOT NULL DEFAULT '', created_at DATETIME NOT NULL)$END");
    db()->exec("CREATE TABLE IF NOT EXISTS xmas_plants (
        id $ID, grove_id INT NOT NULL, tree_id INT NOT NULL, label VARCHAR(80) NOT NULL,
        created_at DATETIME NOT NULL, UNIQUE (grove_id, tree_id))$END");
    if (!val('SELECT COUNT(*) FROM xmas_groves WHERE code = ?', [XMAS_PUBLIC])) {
        db_insert('xmas_groves', ['code' => XMAS_PUBLIC, 'name' => 'สวนกลาง', 'created_at' => now()]);
    }
    // สร้างตารางนี้ท้ายสุด: การมีอยู่ของตารางนี้แปลว่าสร้างครบแล้ว
    db()->exec("CREATE TABLE IF NOT EXISTS xmas_gifts (
        id $ID, code VARCHAR(20) NOT NULL UNIQUE, owner CHAR(64) NOT NULL, to_name VARCHAR(80) NOT NULL,
        from_name VARCHAR(80) NOT NULL, message TEXT NOT NULL, design TEXT NOT NULL,
        ip VARCHAR(45) NOT NULL DEFAULT '', created_at DATETIME NOT NULL)$END");
}

/** รูปในการ์ด: รับเฉพาะ WebP และ JPEG ขนาดเล็ก โดยดูจากไบต์จริง */
function xmas_pic(mixed $s): string
{
    if (!is_string($s) || strlen($s) > 9000 || !preg_match('~^data:image/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$~D', $s, $m)) {
        return '';
    }
    $b = base64_decode($m[2], true);
    $ok = $b !== false && ($m[1] === 'jpeg' ? str_starts_with($b, "\xFF\xD8\xFF") : str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP');
    return $ok ? $s : '';
}

/** เจ้าของต้นไม้ = คุกกี้สุ่มในเบราว์เซอร์ เก็บในฐานข้อมูลเฉพาะค่าแฮช */
function xmas_owner(): string
{
    $key = $_COOKIE['xmas_key'] ?? '';
    if (!is_string($key) || !preg_match('/^[a-f0-9]{48}$/', $key)) {
        $key = bin2hex(random_bytes(24));
        $_COOKIE['xmas_key'] = $key;
    }
    if (!headers_sent()) {
        setcookie('xmas_key', $key, [
            'expires' => time() + 86400 * 400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
            'secure' => is_https(),
        ]);
    }
    return hash('sha256', $key);
}

function xmas_code(): string
{
    $abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    $s = '';
    for ($i = 0; $i < 12; $i++) {
        $s .= $abc[random_int(0, strlen($abc) - 1)];
    }
    return $s;
}

function xmas_text($v, int $max, bool $multiline = false): string
{
    if (!is_string($v) || !mb_check_encoding($v, 'UTF-8')) {
        return '';
    }
    $v = str_replace("\r", '', $v);
    $v = preg_replace($multiline ? '/[^\P{C}\n\x{200D}\x{200B}]/u' : '/[^\P{C}\x{200D}\x{200B}]/u', '', $v);
    return mb_substr(trim((string)$v), 0, $max);
}

/** ตรวจแบบต้นไม้ที่ส่งมา คืน JSON สะอาด หรือ null ถ้าใช้ไม่ได้ */
function xmas_design($d): ?string
{
    if (!is_array($d)) {
        return null;
    }
    $int = fn($v, int $lo, int $hi, int $def = 0): int => is_int($v) || is_float($v) ? max($lo, min($hi, (int)round($v))) : $def;
    $out = [
        'v' => 1,
        'shape' => $int($d['shape'] ?? 0, 0, 2),
        'color' => $int($d['color'] ?? 0, 0, 3),
        'snow' => $int($d['snow'] ?? 1, 0, 3, 1),
        'scene' => $int($d['scene'] ?? 0, 0, 2),
        'top' => $int($d['top'] ?? 0, 0, 5),
        'topColor' => $int($d['topColor'] ?? 1, 0, 6, 1),
        'topSize' => $int($d['topSize'] ?? 1, 0, 4, 1),
        'items' => [],
    ];
    $items = is_array($d['items'] ?? null) ? array_values($d['items']) : [];
    if (count($items) > XMAS_MAX_ITEMS) {
        return null;
    }
    foreach ($items as $it) {
        if (!is_array($it) || !isset($it[0]) || !is_string($it[0])) {
            return null;
        }
        if (in_array($it[0], XMAS_ITEMS, true)) {
            $out['items'][] = [$it[0], $int($it[1] ?? 0, 0, 6), $int($it[2] ?? 0, -500, 500), $int($it[3] ?? 0, -500, 200), $int($it[4] ?? 1, 0, 6, 1)];
        } elseif (in_array($it[0], XMAS_STRINGS, true) && is_array($it[2] ?? null)) {
            $pts = array_slice(array_values($it[2]), 0, 160);
            $clean = [];
            foreach ($pts as $i => $p) {
                $clean[] = $i % 2 ? $int($p, -246, 38) : $int($p, -118, 118);
            }
            if (count($clean) % 2) {
                array_pop($clean);
            }
            if (count($clean) >= 4) {
                $out['items'][] = [$it[0], $int($it[1] ?? 0, 0, 6), $clean];
            }
        } else {
            return null;
        }
    }
    $json = json_encode($out);
    return strlen($json) <= 60000 ? $json : null;
}

/** จำกัดจำนวนที่สร้างต่อชั่วโมงต่อ IP (ตั้งไว้สูงเพราะคนในมหาวิทยาลัยใช้ IP ร่วมกัน) */
function xmas_limited(string $table, int $max): bool
{
    return (int)val("SELECT COUNT(*) FROM $table WHERE ip = ? AND created_at > ?", [client_ip(), date('Y-m-d H:i:s', time() - 3600)]) >= $max;
}
