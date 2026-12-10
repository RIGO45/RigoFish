<?php
class DashboardController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listarEspecies(): void {
        $res = $this->db->query("SELECT id, nombre FROM especie ORDER BY nombre ASC");
        $especies = [];
        while ($fila = $res->fetch_assoc()) {
            $especies[] = ['id' => (int)$fila['id'], 'nombre' => $fila['nombre']];
        }
        responderJson(['exito' => true, 'total' => count($especies), 'especies' => $especies], 200);
    }

    public function stats(): void {
        $usuarioActual = obtenerUsuarioActual();
        if ($usuarioActual['rol'] === 'capitan') {
             responderError('Acceso denegado a métricas globales.', 403);
        }

        $stats = [];

        $f1 = $this->db->query("SELECT COALESCE(SUM(peso_kg), 0) AS total_kg, COUNT(*) AS total_capturas FROM resultado_pesca WHERE DATE(fecha) = CURDATE()")->fetch_assoc();
        $stats['capturas_hoy'] = ['valor' => (float)$f1['total_kg'], 'unidad' => 'kg', 'subtitulo' => $f1['total_capturas'] . ' capturas registradas'];

        $f2 = $this->db->query("SELECT COUNT(DISTINCT id) AS total FROM embarcacion WHERE estado = 'activa'")->fetch_assoc();
        $stats['embarcaciones_mar'] = ['valor' => (int)$f2['total'], 'unidad' => 'barcos', 'subtitulo' => 'Flota activa'];

        $f3 = $this->db->query("SELECT COUNT(DISTINCT p.id) AS total FROM pasajero p LEFT JOIN embarcacion e ON e.id_pasajero = p.id OR e.id_pasajero2 = p.id OR e.id_pasajero3 = p.id WHERE e.estado = 'activa'")->fetch_assoc();
        $stats['clientes_activos'] = ['valor' => (int)$f3['total'], 'unidad' => 'huéspedes', 'subtitulo' => 'En embarcaciones activas'];

        $f4 = $this->db->query("SELECT COALESCE(SUM(peso_kg), 0) AS total_mes FROM resultado_pesca WHERE YEAR(fecha) = YEAR(CURDATE()) AND MONTH(fecha) = MONTH(CURDATE())")->fetch_assoc();
        $stats['peso_mes'] = ['valor' => (float)$f4['total_mes'], 'unidad' => 'kg', 'subtitulo' => 'Peso acumulado este mes'];

        $f5 = $this->db->query("SELECT esp.nombre, COALESCE(SUM(rp.peso_kg), 0) AS total_kg FROM resultado_pesca rp LEFT JOIN pescado pes ON pes.id = rp.id_pescado LEFT JOIN especie esp ON esp.id = pes.id_especie GROUP BY esp.id ORDER BY total_kg DESC LIMIT 1")->fetch_assoc();
        $stats['especie_top'] = ['valor' => !empty($f5['nombre']) ? $f5['nombre'] : 'N/A', 'unidad' => (float)($f5['total_kg'] ?? 0) . ' kg', 'subtitulo' => 'Especie más capturada'];

        $f6 = $this->db->query("SELECT COUNT(DISTINCT id) AS total FROM embarcacion WHERE estado = 'activa' AND (id_pasajero IS NOT NULL OR id_pasajero2 IS NOT NULL OR id_pasajero3 IS NOT NULL)")->fetch_assoc();
        $stats['salidas_hoy'] = ['valor' => (int)$f6['total'], 'unidad' => 'salidas', 'subtitulo' => 'Embarcaciones con pasajeros asignados'];

        $f7 = $this->db->query("SELECT COUNT(DISTINCT c.id) AS total FROM capitan c LEFT JOIN embarcacion e ON e.id_capitan = c.id WHERE e.id IS NULL")->fetch_assoc();
        $stats['capitanes_disponibles'] = ['valor' => (int)$f7['total'], 'unidad' => 'capitanes', 'subtitulo' => 'Sin embarcación asignada'];

        $f8 = $this->db->query("SELECT COUNT(*) AS total FROM (SELECT p.id, COALESCE(SUM(rp.peso_kg), 0) AS peso_total FROM pasajero p LEFT JOIN resultado_pesca rp ON rp.id_pasajero = p.id GROUP BY p.id HAVING peso_total >= 80 AND peso_total < 120) subc")->fetch_assoc();
        $stats['cerca_limite'] = ['valor' => (int)$f8['total'], 'unidad' => 'clientes', 'subtitulo' => 'Entre 80 y 120 kg acumulados'];

        responderJson(['exito' => true, 'stats' => $stats], 200);
    }

    public function clima(): void {
        date_default_timezone_set('America/Tijuana');
        $lat = isset($_GET['lat']) ? round((float)$_GET['lat'], 4) : 31.8500;
        $lon = isset($_GET['lon']) ? round((float)$_GET['lon'], 4) : -116.6500;

        // 1. Revisar caché temporal (15 minutos = 900 segundos)
        $cacheFile = sys_get_temp_dir() . '/rigofish_clima_' . md5("{$lat}_{$lon}") . '.json';
        if (file_exists($cacheFile) && (time() - filemtime($cacheFile)) < 900) {
            $cached = json_decode(file_get_contents($cacheFile), true);
            if (is_array($cached) && !empty($cached['exito'])) {
                responderJson($cached, 200);
            }
        }

        $urlMarina = "https://marine-api.open-meteo.com/v1/marine?latitude=" . urlencode((string)$lat) . "&longitude=" . urlencode((string)$lon) . "&hourly=wave_height,wave_period,sea_surface_temperature&cell_selection=sea&timezone=America%2FTijuana";
        $urlViento = "https://api.open-meteo.com/v1/forecast?latitude=" . urlencode((string)$lat) . "&longitude=" . urlencode((string)$lon) . "&hourly=wind_speed_10m,wind_direction_10m&timezone=America%2FTijuana";

        // 2. Ejecutar ambas llamadas en paralelo con curl_multi
        $mh = curl_multi_init();
        $chMar = curl_init($urlMarina);
        $chViento = curl_init($urlViento);

        foreach ([$chMar, $chViento] as $ch) {
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 10,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_SSL_VERIFYPEER => false,
                CURLOPT_SSL_VERIFYHOST => false,
                CURLOPT_USERAGENT => 'RigoFish/1.0'
            ]);
            curl_multi_add_handle($mh, $ch);
        }

        do {
            $status = curl_multi_exec($mh, $active);
            if ($active) {
                curl_multi_select($mh);
            }
        } while ($active && $status === CURLM_OK);

        $resMar = curl_multi_getcontent($chMar);
        $resViento = curl_multi_getcontent($chViento);

        curl_multi_remove_handle($mh, $chMar);
        curl_multi_remove_handle($mh, $chViento);
        curl_multi_close($mh);

        $datosMar = $resMar ? json_decode($resMar, true) : null;
        $datosViento = $resViento ? json_decode($resViento, true) : null;

        if (!isset($datosMar['hourly']) || !isset($datosViento['hourly'])) {
            responderError('No se pudo obtener respuesta válida de Open-Meteo API.', 502);
        }

        $indice = 0;
        $ahora = date('Y-m-d\TH:00');
        foreach ($datosMar['hourly']['time'] as $i => $t) {
            if ($t >= $ahora) { $indice = $i; break; }
        }

        $ola = (float)($datosMar['hourly']['wave_height'][$indice] ?? 0);
        $periodo = (float)($datosMar['hourly']['wave_period'][$indice] ?? 0);
        $agua = (float)($datosMar['hourly']['sea_surface_temperature'][$indice] ?? 0);
        $viento = (float)($datosViento['hourly']['wind_speed_10m'][$indice] ?? 0);
        $dirGrados = (int)($datosViento['hourly']['wind_direction_10m'][$indice] ?? 0);

        [$estadoMar, $claseEstado, $emojiEstado] = match (true) {
            $ola <= 0.5 => ['Calmado', 'calmado', '🟢'],
            $ola <= 1.25 => ['Ligeramente agitado', 'leve', '🟡'],
            $ola <= 2.5 => ['Agitado', 'agitado', '🟠'],
            default => ['Muy agitado', 'peligro', '🔴'],
        };

        $direcciones = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
        $dirTexto = $direcciones[(int)round($dirGrados / 22.5) % 16];

        $respuesta = [
            'exito' => true,
            'olas' => ['valor' => round($ola, 1), 'unidad' => 'm'],
            'periodo_oleaje' => ['valor' => round($periodo, 1), 'unidad' => 'seg'],
            'viento' => ['valor_knots' => round($viento * 0.539957, 1), 'direccion_texto' => $dirTexto],
            'temperatura_agua' => ['valor' => round($agua, 1), 'unidad' => '°C'],
            'estado_mar' => ['texto' => $estadoMar, 'clase' => $claseEstado, 'emoji' => $emojiEstado]
        ];

        @file_put_contents($cacheFile, json_encode($respuesta));
        responderJson($respuesta, 200);
    }
}