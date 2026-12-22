<?php
// ดูแลสวนจากเครื่องเซิร์ฟเวอร์:  php admin.php list [รหัสสวน]   |   php admin.php remove <เลขป้าย>
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/lib/app.php';
require __DIR__ . '/lib/xmas.php';
xmas_tables();
if (($argv[1] ?? '') === 'remove' && ctype_digit($argv[2] ?? '')) {
    db_delete('xmas_plants', (int)$argv[2]);
    exit("ถอนออกจากสวนแล้ว\n");
}
foreach (rows('SELECT p.id, p.label, p.created_at FROM xmas_plants p JOIN xmas_groves g ON g.id = p.grove_id WHERE g.code = ? ORDER BY p.id DESC LIMIT 200', [$argv[2] ?? XMAS_PUBLIC]) as $r) {
    echo "{$r['id']}\t{$r['created_at']}\t{$r['label']}\n";
}
