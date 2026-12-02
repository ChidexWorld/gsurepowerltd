<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo json_encode(['ok'=>false,'message'=>'Method not allowed.']); exit; }
$config=require __DIR__.'/config.php';
date_default_timezone_set($config['timezone'] ?? 'Africa/Lagos');
function clean(string $v): string { return trim(preg_replace('/[\x00-\x1F\x7F]/u','',strip_tags($v))); }
$name=clean((string)($_POST['name']??'')); $email=clean((string)($_POST['email']??'')); $phone=clean((string)($_POST['phone']??'')); $service=clean((string)($_POST['service']??'')); $location=clean((string)($_POST['location']??'')); $message=clean((string)($_POST['message']??'')); $honeypot=clean((string)($_POST['website']??''));
if($honeypot!==''){echo json_encode(['ok'=>true]);exit;}
if($name===''||$phone===''||$message===''){http_response_code(422);echo json_encode(['ok'=>false,'message'=>'Please complete your name, phone number and message.']);exit;}
if($email!==''&&!filter_var($email,FILTER_VALIDATE_EMAIL)){http_response_code(422);echo json_encode(['ok'=>false,'message'=>'Please enter a valid email address.']);exit;}
$subject='New website enquiry — G-Sure Power Ltd';
$body="G-SURE POWER LTD — WEBSITE ENQUIRY

Name: $name
Phone: $phone
Email: $email
Service: $service
Location: $location

Message:
$message

Received: ".date('Y-m-d H:i:s')." WAT
";
$from=$config['mail_from'] ?: $config['smtp_username'];
function smtp_send(array $c,string $from,string $to,string $reply,string $subject,string $body): bool {
  $host=$c['smtp_host'];$port=(int)$c['smtp_port'];$fp=@stream_socket_client("tcp://{$host}:{$port}",$errno,$errstr,15,STREAM_CLIENT_CONNECT);if(!$fp)return false;
  stream_set_timeout($fp,15);$read=function()use($fp){$data='';while(($line=fgets($fp,515))!==false){$data.=$line;if(strlen($line)<4||$line[3]!=='-')break;}return $data;};$write=function($cmd)use($fp){fwrite($fp,$cmd."
");};
  $read();$write('EHLO g-sure-power.com');$read();$write('STARTTLS');$r=$read();if(strpos($r,'220')!==0){fclose($fp);return false;}if(!stream_socket_enable_crypto($fp,true,STREAM_CRYPTO_METHOD_TLS_CLIENT)){fclose($fp);return false;}$write('EHLO g-sure-power.com');$read();$write('AUTH LOGIN');$r=$read();if(strpos($r,'334')!==0){fclose($fp);return false;}$write(base64_encode($c['smtp_username']));$r=$read();if(strpos($r,'334')!==0){fclose($fp);return false;}$write(base64_encode($c['smtp_password']));$r=$read();if(strpos($r,'235')!==0){fclose($fp);return false;}$write('MAIL FROM:<'.$from.'>');if(strpos($read(),'250')!==0){fclose($fp);return false;}$write('RCPT TO:<'.$to.'>');$r=$read();if(strpos($r,'250')!==0&&strpos($r,'251')!==0){fclose($fp);return false;}$write('DATA');if(strpos($read(),'354')!==0){fclose($fp);return false;}$headers="From: G-Sure Power Ltd <{$from}>
To: <{$to}>
Reply-To: ".($reply?:$from)."
Subject: ".$subject."
MIME-Version: 1.0
Content-Type: text/plain; charset=UTF-8
";fwrite($fp,$headers."
".$body."
.
");$ok=strpos($read(),'250')===0;$write('QUIT');fclose($fp);return $ok;
}
$sent=false;
// Prefer authenticated Hostinger SMTP when credentials have been configured.
if($config['smtp_username']!==''&&$config['smtp_password']!==''&&$from!=='') {
  $sent=smtp_send($config,$from,$config['recipient'],$email,$subject,$body);
}

// Otherwise use the hosting server's PHP mailer and deliver directly to the supplied company email.
if(!$sent) {
  $mailFrom=$from!==''?$from:$config['recipient'];
  $headers="MIME-Version: 1.0\r\n";
  $headers.="Content-Type: text/plain; charset=UTF-8\r\n";
  $headers.="From: ".$config['site_name'].' <'.$mailFrom.'>\r\n';
  $headers.="Reply-To: ".($email!==''?$email:$mailFrom)."\r\n";
  $headers.="X-Mailer: G-Sure Power Ltd Website\r\n";
  $sent=@mail($config['recipient'],$subject,$body,$headers);
}

if(!$sent){
  http_response_code(503);
  echo json_encode(['ok'=>false,'message'=>'We could not send your enquiry right now. Please call or WhatsApp G-Sure Power Ltd.']);
  exit;
}

echo json_encode(['ok'=>true,'message'=>'Your enquiry has been sent to gsurepowerltd@gmail.com.']);
