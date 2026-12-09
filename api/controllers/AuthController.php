<?php
class AuthController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function login(): void {
        session_start();
        $d = leerJsonBody();
        $usuario = trim($d['usuario'] ?? '');
        $password = trim($d['password'] ?? '');

        if ($usuario === '' || $password === '') {
            responderError('Por favor ingresa usuario y contraseña.', 400);
        }

        $stmt = $this->db->prepare("SELECT id, usuario, password, rol, id_capitan FROM usuarios WHERE usuario = ?");
        $stmt->bind_param("s", $usuario);
        $stmt->execute();
        $res = $stmt->get_result();

        if ($res->num_rows !== 1) {
            $stmt->close();
            responderError('Usuario no encontrado.', 401);
        }

        $fila = $res->fetch_assoc();
        $stmt->close();

        if ($password !== $fila['password']) {
            responderError('Contraseña incorrecta.', 401);
        }

        $_SESSION['usuario_id'] = $fila['id'];
        $_SESSION['usuario'] = $fila['usuario'];
        $_SESSION['rol'] = $fila['rol'];
        $_SESSION['id_capitan'] = $fila['id_capitan'];

        responderJson([
            'exito' => true,
            'mensaje' => 'Inicio de sesión exitoso.',
            'usuario' => $fila['usuario'],
            'id' => (int)$fila['id'],
            'rol' => $fila['rol'],
            'id_capitan' => $fila['id_capitan']
        ], 200);
    }

    public function registro(): void {
        session_start();
        $d = leerJsonBody();
        $usuario = trim($d['usuario'] ?? '');
        $password = trim($d['password'] ?? '');
        $rol = trim($d['rol'] ?? 'consultor');
        $idCapitan = ($rol === 'capitan' && !empty($d['id_capitan'])) ? (int)$d['id_capitan'] : null;

        if ($usuario === '' || $password === '') {
            responderError('Por favor completa usuario y contraseña.', 400);
        }
        if (strlen($usuario) < 3 || strlen($password) < 4) {
            responderError('El usuario debe tener mínimo 3 caracteres y la contraseña 4.', 400);
        }

        if (!in_array($rol, ['admin', 'consultor', 'capitan'], true)) {
            $rol = 'consultor';
        }

        if ($rol === 'admin' && (!isset($_SESSION['rol']) || $_SESSION['rol'] !== 'admin')) {
            responderError('Solo un administrador activo puede registrar cuentas con rol de Administrador.', 403);
        }

        if ($rol === 'capitan') {
            if ($idCapitan === null) {
                responderError('Debes seleccionar un capitán válido.', 400);
            }
            $stmtCap = $this->db->prepare("SELECT id FROM capitan WHERE id = ?");
            $stmtCap->bind_param("i", $idCapitan);
            $stmtCap->execute();
            if ($stmtCap->get_result()->num_rows === 0) {
                $stmtCap->close();
                responderError('El capitán seleccionado no existe.', 404);
            }
            $stmtCap->close();
        }

        $stmtCheck = $this->db->prepare("SELECT id FROM usuarios WHERE usuario = ?");
        $stmtCheck->bind_param("s", $usuario);
        $stmtCheck->execute();
        if ($stmtCheck->get_result()->num_rows > 0) {
            $stmtCheck->close();
            responderError('El usuario ya existe. Elige otro nombre.', 409);
        }
        $stmtCheck->close();

        $stmt = $this->db->prepare("INSERT INTO usuarios (usuario, password, rol, id_capitan) VALUES (?, ?, ?, ?)");
        $stmt->bind_param("sssi", $usuario, $password, $rol, $idCapitan);
        $stmt->execute();
        $stmt->close();

        responderJson([
            'exito' => true,
            'mensaje' => 'Cuenta creada correctamente. Ya puedes iniciar sesión.',
            'usuario' => $usuario,
            'rol' => $rol
        ], 201);
    }

    public function logout(): void {
        session_start();
        session_unset();
        session_destroy();
        responderJson(['exito' => true, 'mensaje' => 'Sesión cerrada correctamente.'], 200);
    }
}