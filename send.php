<?php
/* Приём заявок с формы сайта. Кладётся рядом с index.html.
   Письмо уходит на $TO через встроенную функцию mail() хостинга. */

$TO   = 'rpt78@yandex.ru';
$FROM = 'no-reply@rpt78.com';   // адрес на домене сайта — так письма реже попадают в спам
$SITE = 'rpt78.com';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out($code, $ok, $msg = '') {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, false, 'Method not allowed');

$raw  = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) $data = $_POST;

/* Поле-ловушка для ботов: люди его не видят и не заполняют */
if (!empty($data['website'])) out(200, true);

/* Не чаще одного письма в 20 секунд с одного адреса */
$stamp = sys_get_temp_dir() . '/rpt_form_' . md5($_SERVER['REMOTE_ADDR'] ?? 'x');
if (is_file($stamp) && time() - filemtime($stamp) < 20) out(429, false, 'Слишком часто');

function clean($s, $max) {
    $s = trim((string)$s);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $s);
    return mb_substr($s, 0, $max);
}
function oneline($s) { return preg_replace('/[\r\n]+/', ' ', $s); }   // защита от инъекций в заголовки

$name    = oneline(clean($data['name']    ?? '', 100));
$contact = oneline(clean($data['contact'] ?? '', 150));
$subject = oneline(clean($data['subject'] ?? '', 150));
$message = clean($data['message'] ?? '', 5000);

if ($name === '' || $contact === '') out(422, false, 'Укажите имя и контакт');
if ($subject === '') $subject = 'Заявка с сайта';

$body  = "Заявка с сайта $SITE\n\n";
$body .= "Имя: $name\nКонтакт: $contact\nТема: $subject\n\n";
$body .= ($message !== '' ? $message : '(сообщение не заполнено)') . "\n";

$headers  = "From: $SITE <$FROM>\r\n";
if (filter_var($contact, FILTER_VALIDATE_EMAIL)) $headers .= "Reply-To: $contact\r\n";
$headers .= "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";

$subj = '=?UTF-8?B?' . base64_encode('[Сайт] ' . $subject) . '?=';

if (!@mail($TO, $subj, $body, $headers)) out(500, false, 'Не удалось отправить');

@touch($stamp);
out(200, true);
