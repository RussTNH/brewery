<?php

function brewery_admin_is_https(): bool
{
    $https = strtolower(trim((string)($_SERVER['HTTPS'] ?? '')));
    if ($https !== '' && $https !== 'off' && $https !== '0') {
        return true;
    }

    if (strtolower(trim((string)($_SERVER['REQUEST_SCHEME'] ?? ''))) === 'https') {
        return true;
    }

    if ((string)($_SERVER['SERVER_PORT'] ?? '') === '443') {
        return true;
    }

    // Plesk commonly terminates TLS at nginx before proxying the request to
    // Apache/PHP-FPM. Its proxy supplies the original request scheme here.
    $forwardedProto = explode(',', (string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0];
    return strtolower(trim($forwardedProto)) === 'https';
}

function brewery_admin_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    header('Cache-Control: no-store, private');
    header('Pragma: no-cache');
    header('X-Content-Type-Options: nosniff');
    ini_set('session.use_strict_mode', '1');
    session_name('brewery_admin_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => brewery_admin_is_https(),
        'httponly' => true,
        'samesite' => 'Strict'
    ]);
    session_start();
}

function brewery_admin_environment_value(string $name): string
{
    $value = getenv($name);
    if (($value === false || trim($value) === '') && isset($_SERVER[$name])) {
        $value = (string)$_SERVER[$name];
    }

    return trim((string)$value);
}

function brewery_admin_password_hash(): string
{
    // PHP-FPM expands dollar-prefixed values in pool configuration. Plesk can
    // therefore provide the hash as Base64 without changing the hash itself.
    $encodedHash = brewery_admin_environment_value('BREWERY_ADMIN_PASSWORD_HASH_B64');
    if ($encodedHash !== '') {
        $decodedHash = base64_decode($encodedHash, true);
        return $decodedHash === false ? '' : trim($decodedHash);
    }

    return brewery_admin_environment_value('BREWERY_ADMIN_PASSWORD_HASH');
}

function brewery_admin_password_is_configured(): bool
{
    $hash = brewery_admin_password_hash();
    if ($hash === '') {
        return false;
    }

    $details = password_get_info($hash);
    return isset($details['algoName']) && $details['algoName'] !== 'unknown';
}

function brewery_admin_external_username(): string
{
    // Plesk's Password-Protected Directories feature authenticates visitors in
    // Apache before PHP runs and exposes the verified username as REMOTE_USER.
    // Do not trust PHP_AUTH_USER here: PHP can populate it from an unverified
    // Authorization header when the web server is not enforcing authentication.
    if (!brewery_admin_is_https()) {
        return '';
    }

    foreach (['REMOTE_USER', 'REDIRECT_REMOTE_USER'] as $serverKey) {
        $username = trim((string)($_SERVER[$serverKey] ?? ''));
        if ($username !== '') {
            return $username;
        }
    }

    return '';
}

function brewery_admin_uses_external_auth(): bool
{
    return brewery_admin_external_username() !== '';
}

function brewery_admin_csrf_token(): string
{
    brewery_admin_start_session();
    $token = (string)($_SESSION['brewery_admin_csrf'] ?? '');
    if (strlen($token) !== 64 || !ctype_xdigit($token)) {
        $token = bin2hex(random_bytes(32));
        $_SESSION['brewery_admin_csrf'] = $token;
    }

    return $token;
}

function brewery_admin_require_valid_csrf(): void
{
    $sessionToken = brewery_admin_csrf_token();
    $submittedToken = (string)($_POST['csrf_token'] ?? '');
    if ($submittedToken === '' || !hash_equals($sessionToken, $submittedToken)) {
        http_response_code(403);
        exit('This request has expired. Return to the admin page and try again.');
    }
}

function brewery_admin_verify_password(string $password): bool
{
    return brewery_admin_password_is_configured()
        && password_verify($password, brewery_admin_password_hash());
}

function brewery_admin_is_authenticated(): bool
{
    if (brewery_admin_uses_external_auth()) {
        return true;
    }

    if (empty($_SESSION['brewery_admin']) || !brewery_admin_password_is_configured()) {
        return false;
    }

    $sessionFingerprint = (string)($_SESSION['brewery_admin_password_fingerprint'] ?? '');
    $currentFingerprint = hash('sha256', brewery_admin_password_hash());

    return $sessionFingerprint !== '' && hash_equals($currentFingerprint, $sessionFingerprint);
}

function brewery_admin_require_login(): void
{
    brewery_admin_start_session();
    if (!brewery_admin_is_authenticated()) {
        header('Location: index.php');
        exit;
    }
}

function brewery_admin_log_out(): void
{
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Strict'
        ]);
    }

    session_destroy();
}
