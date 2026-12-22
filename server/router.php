<?php
// ใช้กับ php -S เท่านั้น (รันจากโฟลเดอร์หลัก): กันไฟล์ภายในแบบเดียวกับ .htaccess
$p = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
if (preg_match('~^/server/(data|lib)(/|$)|/\.|^/server/(config|admin|router)[^/]*\.php~i', $p)) {
    http_response_code(404);
    exit('Not found');
}
return false;
