<?php
require __DIR__ . '/lib/app.php';
require __DIR__ . '/lib/xmas.php';

$ready = true;
$gift = $grove = null;
try {
    xmas_tables();
    xmas_owner();
    if (is_string($_GET['gift'] ?? null)) {
        $gift = row('SELECT to_name, from_name FROM xmas_gifts WHERE code = ?', [$_GET['gift']]);
    }
    if (is_string($_GET['grove'] ?? null)) {
        $grove = row('SELECT name FROM xmas_groves WHERE code = ?', [$_GET['grove']]);
    }
} catch (Throwable $e) {
    error_log('xmas: ' . $e->getMessage());
    $ready = false;
}
$title = $gift ? "มีของขวัญส่งถึง {$gift['to_name']}" : ($grove ? "{$grove['name']} · สวนต้นคริสต์มาส" : 'แต่งต้นคริสต์มาส');
$desc = $gift ? "จาก {$gift['from_name']} กดเปิดกล่องเพื่อดูต้นคริสต์มาสที่แต่งไว้ให้" : 'แต่งต้นคริสต์มาสพิกเซลของคุณเอง ปลูกรวมกับเพื่อน หรือส่งเป็นของขวัญ';
$base = (is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'], 2)), '/') . '/';

// ใช้หน้าเดียวกับ index.html แล้วเติมชื่อหน้าและสั่งให้คุยกับ api.php แทนการเก็บในเบราว์เซอร์
$html = file_get_contents(__DIR__ . '/../index.html');
if (!$ready) {
    http_response_code(503);
    $html = preg_replace('~<body>.*</body>~s', '<body><p class="down">เปิดหน้านี้ไม่ได้ชั่วคราว เพราะเชื่อมต่อที่เก็บข้อมูลไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่</p></body>', $html);
}
$set = function (string $pattern, string $value) use (&$html): void {
    $html = preg_replace_callback($pattern, fn($m) => $m[1] . e($value) . $m[2], $html);
};
$set('~(<title>).*?(</title>)~', $title);
$set('~(<meta property="og:title" content=").*?(">)~', $title);
$set('~(<meta (?:name="description"|property="og:description") content=").*?(">)~', $desc);
$set('~(<meta property="og:image" content=").*?(">)~', $base . 'assets/share.png');
$html = preg_replace_callback('~(src|href)="assets/([\w.]+)(?:\?v=\d+)?"~', fn($m) => $m[1] . '="../assets/' . $m[2] . '?v=' . (@filemtime(__DIR__ . '/../assets/' . $m[2]) ?: 1) . '"', $html);
echo str_replace('<html lang="th">', '<html lang="th" data-server>', $html);
