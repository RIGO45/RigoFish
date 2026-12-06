// Lógica del registro de nuevos usuarios
// Se comunica con la API REST en php/registro.php

document.getElementById('formRegistro').addEventListener('submit', async function(e) {
    e.preventDefault(); // Evita que la página se recargue

    const usuario = document.getElementById('usuario').value;
    const password = document.getElementById('password').value;
    const confirmarPassword = document.getElementById('confirmar_password').value;
    const mensaje = document.getElementById('mensaje');

    // Ocultar mensaje previo y limpiar estilos
    mensaje.style.display = 'none';
    mensaje.className = 'mensaje';

    // Validar que las contraseñas coincidan
    if (password !== confirmarPassword) {
        mensaje.classList.add('error');
        mensaje.textContent = 'Las contraseñas no coinciden.';
        mensaje.style.display = 'block';
        return;
    }

    try {
        // Llamada a la API REST (PHP) para crear el usuario
        const respuesta = await fetch('php/registro.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ usuario, password })
        });

        const datos = await respuesta.json();

        if (datos.exito) {
            // Registro exitoso
            mensaje.classList.add('exito');
            mensaje.textContent = datos.mensaje;
            mensaje.style.display = 'block';

            // Limpiar el formulario
            document.getElementById('formRegistro').reset();

            // Redirigir al login después de 2 segundos
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
        } else {
            // Error en el registro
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
