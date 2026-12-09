// Lógica del login con JavaScript
// Se comunica con la API REST en php/login.php

document.getElementById('formLogin').addEventListener('submit', async function(e) {
    e.preventDefault(); // Evita que la página se recargue

    const usuario = document.getElementById('usuario').value;
    const password = document.getElementById('password').value;
    const mensaje = document.getElementById('mensaje');

    // Ocultar mensaje previo y limpiar estilos
    mensaje.style.display = 'none';
    mensaje.className = 'mensaje';

    try {
        // Llamada a la API REST (PHP)
        const respuesta = await fetch('api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ usuario, password })
        });

        const datos = await respuesta.json();

        if (datos.exito) {
            // Guardar datos del usuario en sessionStorage antes de entrar al dashboard
            sessionStorage.setItem('usuarioRol', datos.rol || 'consultor');
            sessionStorage.setItem('usuarioNombre', datos.usuario || '');
            sessionStorage.setItem('usuarioIdCapitan', datos.id_capitan || '');

            // Login correcto
            mensaje.classList.add('exito');
            mensaje.textContent = datos.mensaje + ' Abriendo dashboard...';
            mensaje.style.display = 'block';

            // Redirigir al dashboard en la misma pestaña
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 1500);
        } else {
            // Login incorrecto
            mensaje.classList.add('error');
            mensaje.textContent = datos.mensaje;
            mensaje.style.display = 'block';
        }
    } catch (error) {
        mensaje.classList.add('error');
        mensaje.textContent = 'Error de conexión con el servidor.';
        mensaje.style.display = 'block';
        console.error(error);
    }
});