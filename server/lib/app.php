<?php
declare(strict_types=1);
define('APP_ROOT', dirname(__DIR__));
date_default_timezone_set('Asia/Bangkok');
mb_internal_encoding('UTF-8');
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');

/** ค่าเริ่มต้นใช้ SQLite ในโฟลเดอร์ data/ — สร้าง config.php (ดู config.sample.php) เมื่อต้องการใช้ MySQL */
function config(): array
{
    static $c = null;
    return $c ??= is_file(APP_ROOT . '/config.php') ? require APP_ROOT . '/config.php' : ['driver' => 'sqlite'];
}
function db_driver(): string
{
    return config()['driver'] === 'mysql' ? 'mysql' : 'sqlite';
}
function db(): PDO
{
    static $pdo = null;
    if ($pdo) {
        return $pdo;
    }
    $c = config();
    $opts = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false];
    if (db_driver() === 'mysql') {
        return $pdo = new PDO("mysql:host={$c['host']};dbname={$c['name']};charset=utf8mb4", $c['user'], $c['pass'], $opts);
    }
    $pdo = new PDO('sqlite:' . APP_ROOT . '/data/xmas.sqlite', null, null, $opts);
    $pdo->exec('PRAGMA busy_timeout = 4000');
    $pdo->exec('PRAGMA journal_mode = WAL');
    return $pdo;
}
function q(string $sql, array $p = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($p);
    return $st;
}
function rows(string $sql, array $p = []): array
{
    return q($sql, $p)->fetchAll();
}
function row(string $sql, array $p = []): ?array
{
    return q($sql, $p)->fetch() ?: null;
}
function val(string $sql, array $p = [])
{
    $v = q($sql, $p)->fetchColumn();
    return $v === false ? null : $v;
}
/** ชื่อตารางและคอลัมน์มาจากโค้ดเท่านั้น */
function db_insert(string $table, array $d): int
{
    q("INSERT INTO $table (" . implode(',', array_keys($d)) . ') VALUES (' . implode(',', array_fill(0, count($d), '?')) . ')', array_values($d));
    return (int)db()->lastInsertId();
}
function db_update(string $table, array $d, int $id): void
{
    q("UPDATE $table SET " . implode(',', array_map(fn($c) => "$c = ?", array_keys($d))) . ' WHERE id = ?', [...array_values($d), $id]);
}
function db_delete(string $table, int $id): void
{
    q("DELETE FROM $table WHERE id = ?", [$id]);
}
function now(): string
{
    return date('Y-m-d H:i:s');
}
function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}
function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}
function e($s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
function thai_date(string $d): string
{
    $m = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    $t = strtotime($d);
    return date('j', $t) . ' ' . $m[(int)date('n', $t)] . ' ' . ((int)date('Y', $t) + 543);
}
