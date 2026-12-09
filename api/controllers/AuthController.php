<?php
class AuthController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function sesion(): void {
        $user = obtenerUsuarioActual(); // Devuelve 401 si no hay sesión
        responderJson([
            'exito' => true,
            'autenticado' => true,
            'usuario' => $user['usuario'],
            'id' => $user['id'],
            'rol' => $user['rol'],
            'id_capitan' => $user['id_capitan'],
            'csrf_token' => $user['csrf_token']
        ], 200);
    }

    public function login(): void {
        iniciarSesionSegura();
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
            responderError('Credenciales inválidas.', 401);
        }

        $fila = $res->fetch_assoc();
        $stmt->close();

        if (!password_verify($password, $fila['password'])) {
            responderError('Credenciales inválidas.', 401);
        }

        session_regenerate_id(true);
        $_SESSION['usuario_id'] = (int)$fila['id'];
        $_SESSION['usuario'] = $fila['usuario'];
        $_SESSION['rol'] = $fila['rol'];
        $_SESSION['id_capitan'] = $fila['id_capitan'] !== null ? (int)$fila['id_capitan'] : null;
        $csrfToken = obtenerTokenCsrf();

        responderJson([
            'exito' => true,
            'mensaje' => 'Inicio de sesión exitoso.',
            'usuario' => $fila['usuario'],
            'id' => (int)$fila['id'],
            'rol' => $fila['rol'],
            'id_capitan' => $_SESSION['id_capitan'],
            'csrf_token' => $csrfToken
        ], 200);
    }

    public function registro(): void {
        iniciarSesionSegura();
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

        // Si se solicita rol admin o capitan sin ser admin activo, bloquear
        if (in_array($rol, ['admin', 'capitan'], true) && (!isset($_SESSION['rol']) || $_SESSION['rol'] !== 'admin')) {
            responderError('Solo un administrador activo puede registrar cuentas de Administrador o Capitán.', 403);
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

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        $stmt = $this->db->prepare("INSERT INTO usuarios (usuario, password, rol, id_capitan) VALUES (?, ?, ?, ?)");
        $stmt->bind_param("sssi", $usuario, $passwordHash, $rol, $idCapitan);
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
        destruirSesionCompleta();
        responderJson(['exito' => true, 'mensaje' => 'Sesión cerrada correctamente.'], 200);
    }
}