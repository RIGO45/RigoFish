<?php
function iniciarSesionSegura(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $esHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443);

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $esHttps,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();
}

function obtenerTokenCsrf(): string {
    iniciarSesionSegura();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function validarCsrf(): void {
    iniciarSesionSegura();
    $tokenSesion = $_SESSION['csrf_token'] ?? '';
    $tokenHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

    if ($tokenSesion === '' || $tokenHeader === '' || !hash_equals($tokenSesion, $tokenHeader)) {
        http_response_code(403);
        echo json_encode(['exito' => false, 'mensaje' => 'Token CSRF inválido o ausente.'], JSON_UNESCAPED_UNICODE);
        exit();
    }
}

function obtenerUsuarioActual(bool $cerrarEscritura = true): array {
    iniciarSesionSegura();
    if (!isset($_SESSION['usuario_id'])) {
        http_response_code(401);
        echo json_encode(['exito' => false, 'mensaje' => 'Sesión no iniciada.'], JSON_UNESCAPED_UNICODE);
        exit();
    }

    $datos = [
        'id' => (int)$_SESSION['usuario_id'],
        'usuario' => $_SESSION['usuario'],
        'rol' => $_SESSION['rol'],
        'id_capitan' => $_SESSION['id_capitan'] ?? null,
        'csrf_token' => obtenerTokenCsrf()
    ];

    if ($cerrarEscritura) {
        session_write_close();
    }

    return $datos;
}

function exigirAdmin(): array {
    $user = obtenerUsuarioActual();
    if ($user['rol'] !== 'admin') {
        http_response_code(403);
        echo json_encode(['exito' => false, 'mensaje' => 'Acceso denegado: solo administradores pueden realizar esta acción.'], JSON_UNESCAPED_UNICODE);
        exit();
    }
    return $user;
}

function destruirSesionCompleta(): void {
    iniciarSesionSegura();
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => $params['samesite'] ?? 'Lax'
            ]
        );
    }

    session_destroy();
}