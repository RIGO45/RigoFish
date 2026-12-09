<?php
class CapitanesController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listar(): void {
        // Nota: Se deja accesible para que registro.html cargue el selector de capitanes
        obtenerUsuarioActual(); // Exige 401 si no hay sesión
        $fechaRef = !empty($_GET['fecha_referencia']) ? new DateTime($_GET['fecha_referencia']) : new DateTime();
        $hoy = (clone $fechaRef)->setTime(0, 0, 0);

        $sql = "
            SELECT c.id, c.nombres, c.apellido_p, c.apellido_m, c.telefono, c.vencimiento_cartilla,
                   e.nombre AS embarcacion_nombre, e.estado AS embarcacion_estado
            FROM capitan c
            LEFT JOIN embarcacion e ON e.id_capitan = c.id
            ORDER BY c.id ASC
        ";
        $res = $this->db->query($sql);
        $capitanes = [];

        while ($fila = $res->fetch_assoc()) {
            $venc = $fila['vencimiento_cartilla'] ?? null;
            if (!empty($venc)) {
                $fechaVenc = (new DateTime($venc))->setTime(0, 0, 0);
                $dias = (int)$hoy->diff($fechaVenc)->format('%r%a');
                if ($dias < 0) {
                    $libretaEstado = '❌ Vencida';
                    $libretaClase = 'libreta-vencida';
                } elseif ($dias <= 30) {
                    $libretaEstado = '⚠️ Por vencer (' . date('M Y', strtotime($venc)) . ')';
                    $libretaClase = 'libreta-por-vencer';
                } else {
                    $libretaEstado = '🛡️ Vigente (' . date('M Y', strtotime($venc)) . ')';
                    $libretaClase = 'libreta-vigente';
                }
            } else {
                $libretaEstado = '⚠️ Sin registro';
                $libretaClase = 'libreta-sin-registro';
            }

            $estadoEmb = $fila['embarcacion_estado'] ?? null;
            [$disp, $dispClase] = match ($estadoEmb) {
                'activa' => ['Activo', 'estado-activo'],
                'inactiva' => ['Inactivo', 'estado-inactivo'],
                'mantenimiento' => ['Mantenimiento', 'estado-mantenimiento'],
                default => ['Sin embarcación', 'disponibilidad-sin-embarcacion'],
            };

            $capitanes[] = [
                'id' => (int)$fila['id'],
                'nombres' => $fila['nombres'],
                'apellido_p' => $fila['apellido_p'],
                'apellido_m' => $fila['apellido_m'],
                'nombre_completo' => trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']),
                'libreta_estado' => $libretaEstado,
                'libreta_clase' => $libretaClase,
                'embarcacion' => $fila['embarcacion_nombre'] ?? 'Sin asignar',
                'disponibilidad' => $disp,
                'disp_clase' => $dispClase,
                'telefono' => $fila['telefono'] ?? '-',
                'vencimiento_cartilla' => $venc
            ];
        }

        responderJson(['exito' => true, 'total' => count($capitanes), 'capitanes' => $capitanes], 200);
    }

    public function actualizar(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $nombres = trim($d['nombres'] ?? '');
        $apellidoP = trim($d['apellido_p'] ?? '');
        $apellidoM = trim($d['apellido_m'] ?? '');
        $telefono = trim($d['telefono'] ?? '');
        $vencimiento = !empty($d['vencimiento_cartilla']) ? trim($d['vencimiento_cartilla']) : null;

        if ($id <= 0 || $nombres === '' || $apellidoP === '' || !preg_match('/^\d{10}$/', $telefono)) {
            responderError('Nombres, Apellido Paterno y Teléfono (10 dígitos) son requeridos.', 400);
        }

        if ($vencimiento !== null) {
            $dt = DateTime::createFromFormat('Y-m-d', $vencimiento);
            if (!$dt || $dt->format('Y-m-d') !== $vencimiento) {
                responderError('La fecha de vencimiento de libreta debe tener el formato YYYY-MM-DD.', 400);
            }
        }

        $stmtCheck = $this->db->prepare("SELECT id FROM capitan WHERE id = ?");
        $stmtCheck->bind_param("i", $id);
        $stmtCheck->execute();
        if ($stmtCheck->get_result()->num_rows === 0) {
            $stmtCheck->close();
            responderError('Capitán no encontrado.', 404);
        }
        $stmtCheck->close();

        $stmtTel = $this->db->prepare("SELECT id FROM capitan WHERE telefono = ? AND id != ?");
        $stmtTel->bind_param("si", $telefono, $id);
        $stmtTel->execute();
        if ($stmtTel->get_result()->num_rows > 0) {
            $stmtTel->close();
            responderError('Ya existe otro capitán con este número de teléfono.', 409);
        }
        $stmtTel->close();

        $stmt = $this->db->prepare("UPDATE capitan SET nombres = ?, apellido_p = ?, apellido_m = ?, telefono = ?, vencimiento_cartilla = ? WHERE id = ?");
        $stmt->bind_param("sssssi", $nombres, $apellidoP, $apellidoM, $telefono, $vencimiento, $id);
        $stmt->execute();
        $stmt->close();

        responderJson(['exito' => true, 'mensaje' => 'Capitán actualizado correctamente.', 'id' => $id], 200);
    }
}