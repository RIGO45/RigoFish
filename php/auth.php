<?php
session_start();

function obtenerUsuarioActual() {
    if (!isset($_SESSION['usuario_id'])) {
        http_response_code(401);
        echo json_encode(['exito' => false, 'mensaje' => 'Sesión no iniciada.']);
        exit();
    }
    session_write_close();
    return [
        'id' => $_SESSION['usuario_id'],
        'usuario' => $_SESSION['usuario'],
        'rol' => $_SESSION['rol'],
        'id_capitan' => $_SESSION['id_capitan'] ?? null
    ];
}

function exigirAdmin() {
    $user = obtenerUsuarioActual();
    if ($user['rol'] !== 'admin') {
        http_response_code(403);
        echo json_encode(['exito' => false, 'mensaje' => 'Acceso denegado: solo administradores pueden realizar esta acción.']);
        exit();
    }
    return $user;
}
?>