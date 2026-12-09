<?php
class GruposController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listar(): void {
        $usuarioActual = obtenerUsuarioActual();
        if ($usuarioActual['rol'] === 'capitan') {

            responderError('Acceso denegado a grupos.', 403);
        }
        $sql = "
            SELECT g.id, g.cantidad, g.fecha_llegada, g.fecha_ida, COUNT(p.id) AS pasajeros_asignados
            FROM grupo g
            LEFT JOIN pasajero p ON p.id_grupo = g.id
            GROUP BY g.id, g.cantidad, g.fecha_llegada, g.fecha_ida
            ORDER BY g.fecha_llegada DESC, g.id DESC
        ";
        $res = $this->db->query($sql);
        $grupos = [];
        while ($fila = $res->fetch_assoc()) {
            $grupos[] = [
                'id' => (int)$fila['id'],
                'cantidad' => (int)$fila['cantidad'],
                'fecha_llegada' => $fila['fecha_llegada'],
                'fecha_ida' => $fila['fecha_ida'],
                'pasajeros_asignados' => (int)$fila['pasajeros_asignados']
            ];
        }
        responderJson(['exito' => true, 'total' => count($grupos), 'grupos' => $grupos], 200);
    }

    public function crear(): void {
        exigirAdmin();
        $d = leerJsonBody();
        $cantidad = (int)($d['cantidad'] ?? 0);
        $llegada = $d['fecha_llegada'] ?? '';
        $ida = $d['fecha_ida'] ?? '';

        if ($cantidad <= 0 || !$llegada || !$ida || $ida < $llegada) {
            responderError('Cantidad (> 0) y fechas válidas (ida >= llegada) son requeridas.', 400);
        }

        $stmt = $this->db->prepare("INSERT INTO grupo (cantidad, fecha_llegada, fecha_ida) VALUES (?, ?, ?)");
        $stmt->bind_param("iss", $cantidad, $llegada, $ida);
        $stmt->execute();
        $nuevoId = $stmt->insert_id;
        $stmt->close();

        responderJson(['exito' => true, 'mensaje' => 'Grupo registrado correctamente.', 'id' => $nuevoId], 201);
    }

    public function actualizar(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $cantidad = (int)($d['cantidad'] ?? 0);
        $llegada = $d['fecha_llegada'] ?? '';
        $ida = $d['fecha_ida'] ?? '';

        if ($id <= 0 || $cantidad <= 0 || !$llegada || !$ida || $ida < $llegada) {
            responderError('Datos de grupo inválidos.', 400);
        }

        $stmtCheck = $this->db->prepare("SELECT id FROM grupo WHERE id = ?");
        $stmtCheck->bind_param("i", $id);
        $stmtCheck->execute();
        if ($stmtCheck->get_result()->num_rows === 0) {
            $stmtCheck->close();
            responderError('Grupo no encontrado.', 404);
        }
        $stmtCheck->close();

        $stmt = $this->db->prepare("UPDATE grupo SET cantidad = ?, fecha_llegada = ?, fecha_ida = ? WHERE id = ?");
        $stmt->bind_param("issi", $cantidad, $llegada, $ida, $id);
        $stmt->execute();
        $stmt->close();

        responderJson(['exito' => true, 'mensaje' => 'Grupo actualizado correctamente.', 'id' => $id], 200);
    }

    public function eliminar(int $id): void {
        exigirAdmin();
        $stmtCheck = $this->db->prepare("SELECT id FROM grupo WHERE id = ?");
        $stmtCheck->bind_param("i", $id);
        $stmtCheck->execute();
        if ($stmtCheck->get_result()->num_rows === 0) {
            $stmtCheck->close();
            responderError('Grupo no encontrado.', 404); // Corregido de 400 a 404
        }
        $stmtCheck->close();

        $stmtP = $this->db->prepare("SELECT COUNT(*) AS total FROM pasajero WHERE id_grupo = ?");
        $stmtP->bind_param("i", $id);
        $stmtP->execute();
        $total = (int)$stmtP->get_result()->fetch_assoc()['total'];
        $stmtP->close();

        if ($total > 0) {
            responderError("No se puede eliminar el grupo porque tiene {$total} pasajero(s) asignado(s).", 409);
        }

        $stmt = $this->db->prepare("DELETE FROM grupo WHERE id = ?");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $stmt->close();

        responderSinContenido(); // 204 No Content
    }
}