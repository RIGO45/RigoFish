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
        const respuesta = await fetch('php/login.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ usuario, password })
        });

        const datos = await respuesta.json();

        if (datos.exito) {
            // Login correcto
            mensaje.classList.add('exito');
            mensaje.textContent = datos.mensaje;
            mensaje.style.display = 'block';

            // Opcional: redirigir después de 2 segundos
            setTimeout(() => {
                alert('¡Bienvenido ' + datos.usuario + '!');
                window.location.href = 'index.html';
            }, 2000);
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
