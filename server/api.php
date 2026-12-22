<?php
require __DIR__ . '/lib/app.php';
require __DIR__ . '/lib/xmas.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $msg, int $status = 400): void
{
    out(['error' => $msg], $status);
}
function grove_or_fail($code): array
{
    $g = is_string($code) ? row('SELECT * FROM xmas_groves WHERE code = ?', [$code]) : null;
    if (!$g) {
        fail('ไม่พบสวนนี้ ลองตรวจลิงก์หรือรหัสอีกครั้ง', 404);
    }
    return $g;
}
function my_tree($id, string $me): array
{
    $t = is_int($id) ? row('SELECT * FROM xmas_trees WHERE id = ? AND owner = ?', [$id, $me]) : null;
    if (!$t) {
        fail('ไม่พบต้นไม้ของคุณ', 404);
    }
    return $t;
}

try {
    xmas_tables();
    $me = xmas_owner();
    $a = is_string($_GET['a'] ?? null) ? $_GET['a'] : '';

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if ($a === 'me') {
            $trees = array_map(
                fn($t) => ['id' => (int)$t['id'], 'design' => json_decode($t['design'], true)],
                rows('SELECT id, design FROM xmas_trees WHERE owner = ? ORDER BY updated_at DESC, id DESC', [$me])
            );
            $groves = rows('SELECT g.code, g.name, (SELECT COUNT(*) FROM xmas_plants p WHERE p.grove_id = g.id) AS n
                FROM xmas_groves g WHERE g.code <> ? AND (g.owner = ? OR EXISTS (
                    SELECT 1 FROM xmas_plants p JOIN xmas_trees t ON t.id = p.tree_id WHERE p.grove_id = g.id AND t.owner = ?))
                ORDER BY g.id DESC LIMIT 50', [XMAS_PUBLIC, $me, $me]);
            out(['trees' => $trees, 'groves' => array_map(fn($g) => ['n' => (int)$g['n']] + $g, $groves)]);
        }
        if ($a === 'grove') {
            $g = grove_or_fail($_GET['code'] ?? '');
            $total = (int)val('SELECT COUNT(*) FROM xmas_plants WHERE grove_id = ?', [$g['id']]);
            // แสดง 120 ต้นล่าสุด บวกต้นของผู้ชมเองเสมอ
            $sql = 'SELECT p.id, p.label, p.created_at, t.design, t.owner FROM xmas_plants p JOIN xmas_trees t ON t.id = p.tree_id WHERE p.grove_id = ?';
            $list = rows($sql . ' ORDER BY p.id DESC LIMIT 120', [$g['id']]);
            $byId = array_column($list, null, 'id');
            foreach (rows($sql . ' AND t.owner = ?', [$g['id'], $me]) as $r) {
                $byId[$r['id']] = $r;
            }
            ksort($byId);
            out([
                'code' => $g['code'], 'name' => $g['name'], 'total' => $total, 'keeper' => $g['owner'] === $me,
                'plants' => array_map(fn($r) => [
                    'id' => (int)$r['id'], 'label' => $r['label'], 'date' => thai_date($r['created_at']),
                    'mine' => $r['owner'] === $me, 'design' => json_decode($r['design'], true),
                ], array_values($byId)),
            ]);
        }
        if ($a === 'gift') {
            $code = $_GET['code'] ?? '';
            $g = is_string($code) ? row('SELECT to_name, from_name, message, design FROM xmas_gifts WHERE code = ?', [$code]) : null;
            if (!$g) {
                fail('ไม่พบของขวัญชิ้นนี้ ลองขอลิงก์จากผู้ส่งอีกครั้ง', 404);
            }
            $design = json_decode($g['design'], true);
            $card = $design['card'] ?? [];
            unset($design['card']);
            out(['to' => $g['to_name'], 'from' => $g['from_name'], 'message' => $g['message'], 'font' => $card['font'] ?? 0, 'pic' => $card['pic'] ?? '', 'design' => $design]);
        }
        fail('ไม่รู้จักคำสั่ง', 404);
    }

    // เขียนข้อมูล: header กำหนดเองส่งข้ามเว็บไม่ได้ จึงกัน CSRF ได้โดยไม่ต้องใช้ session
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_X_XMAS'] ?? '') !== '1') {
        fail('คำขอไม่ถูกต้อง', 403);
    }
    $raw = file_get_contents('php://input', false, null, 0, 200001);
    $in = strlen($raw) <= 200000 ? json_decode($raw, true) : null;
    if (!is_array($in)) {
        fail('ข้อมูลไม่ถูกต้อง');
    }

    if ($a === 'save') {
        $design = xmas_design($in['design'] ?? null);
        if ($design === null) {
            fail('บันทึกแบบต้นไม้นี้ไม่ได้');
        }
        if (isset($in['id'])) {
            $t = my_tree($in['id'], $me);
            db_update('xmas_trees', ['design' => $design, 'updated_at' => now()], (int)$t['id']);
            out(['id' => (int)$t['id']]);
        }
        if ((int)val('SELECT COUNT(*) FROM xmas_trees WHERE owner = ?', [$me]) >= XMAS_MAX_TREES) {
            fail('มีต้นไม้ครบ ' . XMAS_MAX_TREES . ' ต้นแล้ว ลบต้นเก่าก่อนจึงจะเริ่มต้นใหม่ได้', 409);
        }
        if (xmas_limited('xmas_trees', 400)) {
            fail('ตอนนี้มีคนแต่งต้นไม้เยอะมาก รอสักครู่แล้วลองใหม่', 429);
        }
        out(['id' => db_insert('xmas_trees', ['owner' => $me, 'design' => $design, 'ip' => client_ip(), 'created_at' => now(), 'updated_at' => now()])]);
    }
    if ($a === 'delete') {
        $t = my_tree($in['id'] ?? null, $me);
        q('DELETE FROM xmas_plants WHERE tree_id = ?', [$t['id']]);
        db_delete('xmas_trees', (int)$t['id']);
        out(['ok' => true]);
    }
    if ($a === 'grove') {
        $name = xmas_text($in['name'] ?? '', 40);
        if ($name === '') {
            fail('ตั้งชื่อสวนก่อน');
        }
        if (xmas_limited('xmas_groves', 100)) {
            fail('ตอนนี้มีคนสร้างสวนเยอะมาก รอสักครู่แล้วลองใหม่', 429);
        }
        $code = xmas_code();
        db_insert('xmas_groves', ['code' => $code, 'name' => $name, 'owner' => $me, 'ip' => client_ip(), 'created_at' => now()]);
        out(['code' => $code]);
    }
    if ($a === 'plant') {
        $g = grove_or_fail($in['code'] ?? '');
        $t = my_tree($in['id'] ?? null, $me);
        $label = xmas_text($in['label'] ?? '', 24);
        if ($label === '') {
            fail('ใส่ชื่อบนป้ายก่อน');
        }
        $old = val('SELECT id FROM xmas_plants WHERE grove_id = ? AND tree_id = ?', [$g['id'], $t['id']]);
        if ($old) {
            db_update('xmas_plants', ['label' => $label], (int)$old);
            out(['id' => (int)$old]);
        }
        $mine = (int)val('SELECT COUNT(*) FROM xmas_plants p JOIN xmas_trees t ON t.id = p.tree_id WHERE p.grove_id = ? AND t.owner = ?', [$g['id'], $me]);
        if ($mine >= 5) {
            fail('ปลูกในสวนเดียวกันได้คนละ 5 ต้น ถอนต้นเก่าก่อนจึงจะปลูกเพิ่มได้', 409);
        }
        out(['id' => db_insert('xmas_plants', ['grove_id' => $g['id'], 'tree_id' => $t['id'], 'label' => $label, 'created_at' => now()])]);
    }
    if ($a === 'unplant') {
        $p = is_int($in['id'] ?? null) ? row('SELECT p.id, t.owner, g.owner AS keeper FROM xmas_plants p JOIN xmas_trees t ON t.id = p.tree_id JOIN xmas_groves g ON g.id = p.grove_id WHERE p.id = ?', [$in['id']]) : null;
        if (!$p || ($p['owner'] !== $me && $p['keeper'] !== $me)) {
            fail('ถอนได้เฉพาะต้นของคุณ หรือต้นในสวนที่คุณสร้าง', 403);
        }
        db_delete('xmas_plants', (int)$p['id']);
        out(['ok' => true]);
    }
    if ($a === 'gift') {
        $t = my_tree($in['id'] ?? null, $me);
        $to = xmas_text($in['to'] ?? '', 40);
        $from = xmas_text($in['from'] ?? '', 40);
        if ($to === '' || $from === '') {
            fail('ใส่ชื่อผู้รับและชื่อผู้ส่งก่อน');
        }
        if (xmas_limited('xmas_gifts', 300)) {
            fail('ตอนนี้มีคนส่งของขวัญเยอะมาก รอสักครู่แล้วลองใหม่', 429);
        }
        $code = xmas_code();
        $design = json_decode($t['design'], true);
        $design['card'] = ['font' => max(0, min(15, (int)(is_numeric($in['font'] ?? null) ? $in['font'] : 0))), 'pic' => xmas_pic($in['pic'] ?? '')];
        db_insert('xmas_gifts', [
            'code' => $code, 'owner' => $me, 'to_name' => $to, 'from_name' => $from,
            'message' => xmas_text($in['message'] ?? '', 400, true), 'design' => json_encode($design, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 'ip' => client_ip(), 'created_at' => now(),
        ]);
        out(['code' => $code]);
    }
    fail('ไม่รู้จักคำสั่ง', 404);
} catch (PDOException $e) {
    error_log('xmas: ' . $e->getMessage());
    fail('ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้ง', 500);
}
