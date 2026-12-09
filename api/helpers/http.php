<?php
function configurarCabecerasJson(): void {
    header("Access-Control-Allow-Origin: *");
    header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type");
    header("Content-Type: application/json; charset=UTF-8");

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit();
    }
}

function leerJsonBody(): array {
    $raw = file_get_contents("php://input");
    $datos = json_decode($raw, true);
    return is_array($datos) ? $datos : [];
}

function responderJson(array $payload, int $codigo = 200): void {
    http_response_code($codigo);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit();
}

function responderSinContenido(): void {
    http_response_code(204);
    exit();
}

function responderError(string $mensaje, int $codigo = 400, array $extra = []): void {
    responderJson(array_merge(['exito' => false, 'mensaje' => $mensaje], $extra), $codigo);
}