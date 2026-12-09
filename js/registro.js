const selectRol = document.getElementById('rol');
const grupoCapitan = document.getElementById('grupo-capitan');
const selectCapitan = document.getElementById('id_capitan');

// Verificar si hay sesión activa de administrador para habilitar roles privilegiados
document.addEventListener('DOMContentLoaded', async function () {
    let esAdmin = false;
    try {
        const resp = await fetch('api/auth/sesion');
        if (resp.ok) {
            const data = await resp.json();
            esAdmin = data.exito && data.rol === 'admin';
        }
    } catch (err) {
        esAdmin = false;
    }

    if (!esAdmin) {
        Array.from(selectRol.options).forEach(opt => {
            if (opt.value === 'admin' || opt.value === 'capitan') {
                opt.remove();
            }
        });
    }
});

// Mostrar u ocultar el selector de capitán según el rol elegido
selectRol.addEventListener('change', async function () {
    if (this.value === 'capitan') {
        grupoCapitan.style.display = 'block';
        selectCapitan.required = true;

        if (selectCapitan.options.length <= 1) {
            try {
                const resp = await fetch('api/capitanes');
                const data = await resp.json();
                if (data.exito && data.capitanes) {
                    data.capitanes.forEach(cap => {
                        const opt = document.createElement('option');
                        opt.value = cap.id;
                        opt.textContent = `Cap. ${cap.nombre_completo}`;
                        selectCapitan.appendChild(opt);
                    });
                }
            } catch (err) {
                console.error('Error cargando capitanes:', err);
            }
        }
    } else {
        grupoCapitan.style.display = 'none';
        selectCapitan.required = false;
        selectCapitan.value = '';
    }
});

document.getElementById('formRegistro').addEventListener('submit', async function (e) {
    e.preventDefault();

    const usuario = document.getElementById('usuario').value;
    const password = document.getElementById('password').value;
    const confirmarPassword = document.getElementById('confirmar_password').value;
    const rol = selectRol.value;
    const id_capitan = rol === 'capitan' ? selectCapitan.value : null;
    const mensaje = document.getElementById('mensaje');

    mensaje.style.display = 'none';
    mensaje.className = 'mensaje';

    if (password !== confirmarPassword) {
        mensaje.classList.add('error');
        mensaje.textContent = 'Las contraseñas no coinciden.';
        mensaje.style.display = 'block';
        return;
    }

    if (rol === 'capitan' && !id_capitan) {
        mensaje.classList.add('error');
        mensaje.textContent = 'Por favor selecciona a qué capitán pertenece esta cuenta.';
        mensaje.style.display = 'block';
        return;
    }

    try {
        const respuesta = await fetch('api/auth/registro', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usuario, password, rol, id_capitan })
        });

        const datos = await respuesta.json();

        if (datos.exito) {
            mensaje.classList.add('exito');
            mensaje.textContent = datos.mensaje;
            mensaje.style.display = 'block';
            document.getElementById('formRegistro').reset();
            grupoCapitan.style.display = 'none';

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
        } else {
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