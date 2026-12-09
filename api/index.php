<?php
require_once __DIR__ . '/helpers/http.php';
configurarCabecerasJson();

require_once __DIR__ . '/../php/config.php';
require_once __DIR__ . '/../php/auth.php';

require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/ClientesController.php';
require_once __DIR__ . '/controllers/GruposController.php';
require_once __DIR__ . '/controllers/EmbarcacionesController.php';
require_once __DIR__ . '/controllers/CapitanesController.php';
require_once __DIR__ . '/controllers/CapturasController.php';
require_once __DIR__ . '/controllers/DashboardController.php';

$metodo = $_SERVER['REQUEST_METHOD'];
$uriPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Extraer la ruta relativa después de "/api"
$posApi = strpos($uriPath, '/api');
$rutaRelativa = $posApi !== false ? substr($uriPath, $posApi + 4) : $uriPath;
$segmentos = array_values(array_filter(explode('/', trim($rutaRelativa, '/'))));

$recurso = $segmentos[0] ?? '';
$id = isset($segmentos[1]) && ctype_digit($segmentos[1]) ? (int)$segmentos[1] : null;
$subrecurso = $segmentos[2] ?? ($segmentos[1] ?? null);

$metodosEscritura = ['POST', 'PUT', 'PATCH', 'DELETE'];
$esAuthPublica = ($recurso === 'auth' && in_array($subrecurso, ['login', 'registro'], true));

if (in_array($metodo, $metodosEscritura, true) && !$esAuthPublica) {
    obtenerUsuarioActual(); // Exige 401 si no hay sesión
    validarCsrf();          // Exige 403 si el token CSRF no coincide
}

switch ($recurso) {
    // --- AUTENTICACIÓN ---
    case 'auth':
        $ctrl = new AuthController($conexion);
        if ($metodo === 'GET' && $subrecurso === 'sesion') $ctrl->sesion();
        if ($metodo === 'POST' && $subrecurso === 'login') $ctrl->login();
        if ($metodo === 'POST' && $subrecurso === 'registro') $ctrl->registro();
        if ($metodo === 'POST' && $subrecurso === 'logout') $ctrl->logout();
        responderError('Ruta de autenticación no encontrada.', 404);
        break;

    // --- CLIENTES (/api/clientes y /api/clientes/{id}) ---
    case 'clientes':
        $ctrl = new ClientesController($conexion);
        if ($metodo === 'GET' && $id === null) $ctrl->listar();
        if ($metodo === 'POST' && $id === null) $ctrl->crear();
        if ($metodo === 'PUT' && $id !== null) $ctrl->actualizar($id);
        if ($metodo === 'DELETE' && $id !== null) $ctrl->eliminar($id);
        responderError('Método o ruta no permitida en /api/clientes.', 405);
        break;

    // --- GRUPOS (/api/grupos y /api/grupos/{id}) ---
    case 'grupos':
        $ctrl = new GruposController($conexion);
        if ($metodo === 'GET' && $id === null) $ctrl->listar();
        if ($metodo === 'POST' && $id === null) $ctrl->crear();
        if ($metodo === 'PUT' && $id !== null) $ctrl->actualizar($id);
        if ($metodo === 'DELETE' && $id !== null) $ctrl->eliminar($id);
        responderError('Método o ruta no permitida en /api/grupos.', 405);
        break;

    // --- EMBARCACIONES (/api/embarcaciones y /api/embarcaciones/{id}/...) ---
    case 'embarcaciones':
        $ctrl = new EmbarcacionesController($conexion);
        if ($metodo === 'GET' && $id === null) $ctrl->listar();
        if ($metodo === 'PATCH' && $id !== null && $subrecurso === 'estado') $ctrl->actualizarEstado($id);
        if ($metodo === 'PATCH' && $id !== null && $subrecurso === 'capitan') $ctrl->actualizarCapitan($id);
        if ($metodo === 'PUT' && $id !== null && $subrecurso === 'pasajeros') $ctrl->actualizarPasajeros($id);
        responderError('Método o ruta no permitida en /api/embarcaciones.', 405);
        break;

    // --- CAPITANES (/api/capitanes y /api/capitanes/{id}) ---
    case 'capitanes':
        $ctrl = new CapitanesController($conexion);
        if ($metodo === 'GET' && $id === null) $ctrl->listar();
        if ($metodo === 'PUT' && $id !== null) $ctrl->actualizar($id);
        responderError('Método o ruta no permitida en /api/capitanes.', 405);
        break;

    // --- CAPTURAS (/api/capturas y /api/capturas/{id}) ---
    case 'capturas':
        $ctrl = new CapturasController($conexion);
        if ($metodo === 'GET' && $id === null) $ctrl->listar();
        if ($metodo === 'POST' && $id === null) $ctrl->crear();
        if ($metodo === 'PUT' && $id !== null) $ctrl->actualizar($id);
        if ($metodo === 'DELETE' && $id !== null) $ctrl->eliminar($id);
        responderError('Método o ruta no permitida en /api/capturas.', 405);
        break;

    // --- CATÁLOGOS Y REPORTES ---
    case 'especies':
        obtenerUsuarioActual(); // Exige 401 si no hay sesión
        $ctrl = new DashboardController($conexion);
        if ($metodo === 'GET') $ctrl->listarEspecies();
        responderError('Método no permitido.', 405);
        break;

    case 'dashboard':
        obtenerUsuarioActual(); // Exige 401 si no hay sesión
        $ctrl = new DashboardController($conexion);
        if ($metodo === 'GET' && $subrecurso === 'stats') $ctrl->stats();
        if ($metodo === 'GET' && $subrecurso === 'clima') $ctrl->clima();
        responderError('Recurso de dashboard no encontrado.', 404);
        break;

    default:
        responderError('Recurso API no encontrado.', 404);
}