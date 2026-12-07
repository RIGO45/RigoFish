<?php
// Endpoint API REST para consultar datos marinos y de viento de Open-Meteo
// Utiliza file_get_contents en lugar de cURL para mayor compatibilidad en servidores escolares

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Solo permitir método GET
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Método no permitido. Usa GET.'
    ]);
    exit();
}

// Configurar zona horaria local para que date() coincida con Open-Meteo
date_default_timezone_set('America/Tijuana');

// Coordenadas por defecto: Bahía de Todos Santos, Ensenada, B.C. (en el mar)
$lat = isset($_GET['lat']) ? (float)$_GET['lat'] : 31.8500;
$lon = isset($_GET['lon']) ? (float)$_GET['lon'] : -116.6500;

// 1. URL de la API Marina (subdominio marine-api y cell_selection=sea)
$urlMarina = "https://marine-api.open-meteo.com/v1/marine?"
     . "latitude=" . urlencode($lat)
     . "&longitude=" . urlencode($lon)
     . "&hourly=wave_height,wave_period,sea_surface_temperature"
     . "&cell_selection=sea"
     . "&timezone=America%2FTijuana";

// 2. URL de la API de Pronóstico para el viento (subdominio api y variables _10m)
$urlViento = "https://api.open-meteo.com/v1/forecast?"
     . "latitude=" . urlencode($lat)
     . "&longitude=" . urlencode($lon)
     . "&hourly=wind_speed_10m,wind_direction_10m"
     . "&timezone=America%2FTijuana";

// Contexto HTTP para file_get_contents
$context = stream_context_create([
    'http' => [
        'method' => 'GET',
        'header' => "User-Agent: Proyecto Escolar RigoFish (contacto@ejemplo.com)\r\n",
        'timeout' => 15,
        'ignore_errors' => true // Permite leer el mensaje de error si Open-Meteo responde 400/404
    ]
]);

$respuestaMarina = @file_get_contents($urlMarina, false, $context);
$respuestaViento = @file_get_contents($urlViento, false, $context);

if ($respuestaMarina === false || $respuestaViento === false) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'No se pudo conectar con Open-Meteo API.',
        'detalle' => 'Verifica la conexión a internet del servidor.'
    ]);
    exit();
}

$datosMar = json_decode($respuestaMarina, true);
$datosViento = json_decode($respuestaViento, true);

if (!$datosMar || !isset($datosMar['hourly']) || !$datosViento || !isset($datosViento['hourly'])) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Respuesta inválida de Open-Meteo API.',
        'detalle_mar' => $datosMar['reason'] ?? null,
        'detalle_viento' => $datosViento['reason'] ?? null
    ]);
    exit();
}

// Buscar el índice correspondiente a la hora actual en Tijuana
$indiceActual = 0;
$ahora = date('Y-m-d\TH:00');
foreach ($datosMar['hourly']['time'] as $i => $tiempo) {
    if ($tiempo >= $ahora) {
        $indiceActual = $i;
        break;
    }
}

$horaActual = $datosMar['hourly']['time'][$indiceActual] ?? null;

$ola = isset($datosMar['hourly']['wave_height'][$indiceActual]) ? (float)$datosMar['hourly']['wave_height'][$indiceActual] : 0;
$periodo = isset($datosMar['hourly']['wave_period'][$indiceActual]) ? (float)$datosMar['hourly']['wave_period'][$indiceActual] : 0;
$temperaturaAgua = isset($datosMar['hourly']['sea_surface_temperature'][$indiceActual]) ? (float)$datosMar['hourly']['sea_surface_temperature'][$indiceActual] : 0;

$viento = isset($datosViento['hourly']['wind_speed_10m'][$indiceActual]) ? (float)$datosViento['hourly']['wind_speed_10m'][$indiceActual] : 0;
$direccionViento = isset($datosViento['hourly']['wind_direction_10m'][$indiceActual]) ? (int)$datosViento['hourly']['wind_direction_10m'][$indiceActual] : 0;

// Convertir viento de km/h a nudos (1 km/h = 0.539957 nudos)
$vientoKnots = round($viento * 0.539957, 1);

// Determinar estado del mar según altura de olas
if ($ola <= 0.5) {
    $estadoMar = 'Calmado';
    $claseEstado = 'calmado';
    $emojiEstado = '🟢';
} elseif ($ola <= 1.25) {
    $estadoMar = 'Ligeramente agitado';
    $claseEstado = 'leve';
    $emojiEstado = '🟡';
} elseif ($ola <= 2.5) {
    $estadoMar = 'Agitado';
    $claseEstado = 'agitado';
    $emojiEstado = '🟠';
} else {
    $estadoMar = 'Muy agitado';
    $claseEstado = 'peligro';
    $emojiEstado = '🔴';
}

// Determinar dirección del viento en texto
$direcciones = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
$indiceDireccion = round($direccionViento / 22.5) % 16;
$direccionTexto = $direcciones[$indiceDireccion];

echo json_encode([
    'exito' => true,
    'latitud' => $lat,
    'longitud' => $lon,
    'fecha_hora' => $horaActual,
    'zona_horaria' => $datosMar['timezone'] ?? 'America/Tijuana',
    'olas' => [
        'valor' => round($ola, 1),
        'unidad' => 'm'
    ],
    'periodo_oleaje' => [
        'valor' => round($periodo, 1),
        'unidad' => 'seg'
    ],
    'viento' => [
        'valor_kmh' => round($viento, 1),
        'valor_knots' => $vientoKnots,
        'unidad_kmh' => 'km/h',
        'unidad_knots' => 'kt',
        'direccion_grados' => $direccionViento,
        'direccion_texto' => $direccionTexto
    ],
    'temperatura_agua' => [
        'valor' => round($temperaturaAgua, 1),
        'unidad' => '°C'
    ],
    'estado_mar' => [
        'texto' => $estadoMar,
        'clase' => $claseEstado,
        'emoji' => $emojiEstado
    ]
]);
?>