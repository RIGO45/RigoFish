// Lógica del Dashboard Operativo
// Maneja la navegación entre vistas y la carga de datos desde la API REST

document.addEventListener('DOMContentLoaded', function() {
    // Verificar sesión y rol
    const rolUsuario = sessionStorage.getItem('usuarioRol');
    if (!rolUsuario) {
        window.location.replace('index.html');
        return;
    }

    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');


    // MENÚ RESPONSIVO (MÓVIL / TABLET)
    const btnMenuMovil = document.getElementById('btn-menu-movil');
    const sidebar = document.querySelector('.sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    const btnCerrarMenuMovil = document.getElementById('btn-cerrar-menu-movil');
    if (btnCerrarMenuMovil) {
        btnCerrarMenuMovil.addEventListener('click', cerrarSidebarMovil);
    }

    function cerrarSidebarMovil() {
        if (sidebar) sidebar.classList.remove('open');
        if (sidebarOverlay) sidebarOverlay.classList.remove('active');
    }

    if (btnMenuMovil && sidebar && sidebarOverlay) {
        btnMenuMovil.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            sidebarOverlay.classList.toggle('active');
        });

        sidebarOverlay.addEventListener('click', cerrarSidebarMovil);

        navItems.forEach(item => {
            item.addEventListener('click', cerrarSidebarMovil);
        });
    }

    // Variable global para almacenar datos de clientes (usada por editar)
    let clientesData = [];

    // Variable global para almacenar datos de capitanes (usada en dropdowns de embarcaciones y tabla de capitanes)
    let capitanesData = [];

    // Función para cambiar de vista
    function cambiarVista(viewId, titulo, subtitulo) {
        // Ocultar todas las vistas
        views.forEach(view => view.classList.remove('active'));

        // Remover clase active de todos los nav-items
        navItems.forEach(item => item.classList.remove('active'));

        // Mostrar la vista seleccionada
        const vistaSeleccionada = document.getElementById(viewId);
        if (vistaSeleccionada) {
            vistaSeleccionada.classList.add('active');
        }

        // Marcar el nav-item activo
        const navActivo = document.querySelector(`[data-view="${viewId.replace('view-', '')}"]`);
        if (navActivo) {
            navActivo.classList.add('active');
        }

        // Actualizar título y subtítulo
        if (pageTitle) pageTitle.textContent = titulo;
        if (pageSubtitle) pageSubtitle.textContent = subtitulo;
    }

    // Event listeners para los enlaces del sidebar
    navItems.forEach(item => {
        item.addEventListener('click', async function(e) {
            e.preventDefault();

            const viewName = this.getAttribute('data-view');

            if (viewName === 'dashboard') {
                cambiarVista('view-dashboard', 'Dashboard Operativo', 'Resumen en tiempo real de huéspedes, flota y capturas');
                cargarStats();
                cargarClimaMarino();
            } else if (viewName === 'clientes') {
                cambiarVista('view-clientes', 'Gestión de Clientes', 'Registro de huéspedes, habitaciones y control de peso acumulado');
                cargarClientes();
                inicializarFormularioCliente();
                cargarClimaMarino();
            } else if (viewName === 'embarcaciones') {
                cambiarVista('view-embarcaciones', 'Gestión de Embarcaciones', 'Flota de embarcaciones, pasajeros asignados y estados');
                cargarEmbarcaciones();
                cargarClimaMarino();
            } else if (viewName === 'capitanes') {
                cambiarVista('view-capitanes', 'Capitanes y Tripulación', 'Control de matrículas federales y vigencia de Libreta de Mar');
                cargarCapitanes();
                cargarClimaMarino();
            } else if (viewName === 'capturas') {
                cambiarVista('view-capturas', 'Control de Capturas', 'Registro de capturas por embarcación, pasajero y especie');
                cargarCapturas();
                await inicializarFormularioCaptura();
                // Seleccionar cliente pendiente si viene de la lista de clientes
                if (clienteIdParaCaptura) {
                    seleccionarClienteParaCaptura(clienteIdParaCaptura);
                }
                cargarClimaMarino();
            } else if (viewName === 'grupos') {
                cambiarVista('view-grupos', 'Gestión de Grupos', 'Control de grupos de huéspedes, fechas de llegada y salida');
                cargarGrupos();
                await inicializarFormularioGrupo();
                cargarClimaMarino();
            } else {
                // Para las demás vistas (capitanes, capturas) por ahora solo cambiamos el título
                const titulos = {
                    'capitanes': ['Capitanes', 'Personal de capitanes registrado'],
                    'capturas': ['Control de Capturas', 'Registro de capturas diarias']
                };
                const [t, s] = titulos[viewName] || [viewName, ''];
                cambiarVista(`view-${viewName}`, t, s);
                cargarClimaMarino();
            }
        });
    });

    // ==========================================
    // CLIENTES
    // ==========================================

    // Función para cargar clientes desde la API REST
    async function cargarClientes() {
        const tbody = document.getElementById('tbody-clientes');
        const mensaje = document.getElementById('mensaje-clientes');

        // Limpiar tabla y mostrar estado de carga
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#64748b;">Cargando clientes...</td></tr>';
        mensaje.style.display = 'none';

        try {
            const respuesta = await fetch('php/clientes.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarClientes(datos.clientes);
                // Guardar datos en variable global para usar en editar
                clientesData = datos.clientes;
                // Actualizar el badge con el total real
                const badge = document.getElementById('badge-clientes');
                if (badge) badge.textContent = datos.total;
            } else {
                mensaje.textContent = 'Error: ' + (datos.mensaje || 'No se pudieron cargar los clientes');
                mensaje.className = 'mensaje-tabla error';
                mensaje.style.display = 'block';
                tbody.innerHTML = '';
            }
        } catch (error) {
            mensaje.textContent = 'Error de conexión con el servidor.';
            mensaje.className = 'mensaje-tabla error';
            mensaje.style.display = 'block';
            tbody.innerHTML = '';
            console.error(error);
        }
    }

    // Función para renderizar la lista de clientes en la tabla
    function renderizarClientes(clientes) {
        const tbody = document.getElementById('tbody-clientes');
        tbody.innerHTML = '';

        if (!clientes || clientes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">No se encontraron clientes registrados.</td></tr>';
            return;
        }

        clientes.forEach(cliente => {
            const nombreCompleto = `${cliente.nombres || ''} ${cliente.apellido_p || ''} ${cliente.apellido_m || ''}`.trim();
            const telefono = cliente.telefono || '-';
            const grupoInfo = cliente.grupo_info || 'Sin grupo';
            const grupoFechas = cliente.grupo_fechas || '-';
            const embarcacion = cliente.embarcacion_nombre || 'Sin asignar';
            const embarcacionMatricula = cliente.embarcacion_matricula || '';
            const pesoCaptura = parseFloat(cliente.captura_peso) || 0;
            const porcentajeCaptura = Math.min(Math.round((pesoCaptura / 120) * 100), 100);
            const barraWidth = porcentajeCaptura + '%';

            // Determinar si el cliente está inactivo
            const clienteInactivo = cliente.estado === 0 || cliente.estado === '0';
            const filaClase = clienteInactivo ? 'cliente-inactivo' : '';

            const fila = document.createElement('tr');
            fila.className = filaClase;
            fila.innerHTML = `
                <td>
                    <span class="cliente-nombre">${nombreCompleto}</span>
                    <span class="cliente-contacto">${telefono}</span>
                </td>
                <td>
                    <div class="grupo-info">
                        <span class="grupo-badge">${grupoInfo}</span>
                        <span class="grupo-fechas">${grupoFechas}</span>
                    </div>
                </td>
                <td>
                    <div class="embarcacion-info">
                        <span class="embarcacion-nombre">${embarcacion}</span>
                        ${embarcacionMatricula ? `<span class="embarcacion-matricula">${embarcacionMatricula}</span>` : ''}
                    </div>
                </td>
                <td>
                    <div class="especie-favorita-info">
                        <span class="especie-favorita-badge">${escapeHtml(cliente.especie_favorita_nombre || 'Sin especificar')}</span>
                    </div>
                </td>
                <td>
                    <div class="captura-info">
                        <span class="captura-peso">${pesoCaptura} kg / 120 kg</span>
                        <div class="captura-progreso">
                            <div class="captura-barra" style="width: ${barraWidth};"></div>
                        </div>
                        <span class="captura-porcentaje">${porcentajeCaptura}%</span>
                    </div>
                </td>
                <td>
                    <div class="acciones">
                        <button class="btn-registrar-captura" data-id="${cliente.id}">
                            <span class="btn-icon">🎣</span>
                            Registrar Captura
                        </button>
                        <button class="btn-editar" data-id="${cliente.id}">
                            <span class="btn-icon">✏️</span>
                            Editar
                        </button>
                        <button class="btn-eliminar" data-id="${cliente.id}">
                            <span class="btn-icon">🗑️</span>
                            Eliminar
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(fila);
        });

        // Agregar event listeners a los botones "Editar"
        agregarListenersEditar();

        // Agregar event listeners a los botones "Registrar Captura"
        agregarListenersRegistrarCaptura();

        // Agregar event listeners a los botones "Eliminar"
        agregarListenersEliminar();
    }

    // Botón de agregar cliente (placeholder)
    const btnAgregar = document.getElementById('btn-agregar-cliente');
    if (btnAgregar) {
        btnAgregar.addEventListener('click', function(e) {
            e.preventDefault();
            alert('Funcionalidad de agregar cliente en desarrollo.');
        });
    }

    // Buscador de clientes (placeholder - filtra visualmente)
    const inputBuscar = document.getElementById('buscar-clientes');
    if (inputBuscar) {
        inputBuscar.addEventListener('input', function() {
            const termino = this.value.toLowerCase();
            const filas = document.querySelectorAll('#tbody-clientes tr');
            filas.forEach(fila => {
                const texto = fila.textContent.toLowerCase();
                fila.style.display = texto.includes(termino) ? '' : 'none';
            });
        });
    }

    // ==========================================
    // FORMULARIO DE EDITAR CLIENTE
    // ==========================================

    // Variables para rastrear modo editar
    let modoEditar = false;
    let idClienteEditar = null;

    // Función para poner el formulario en modo editar
    function modoEditarActivar(cliente) {
        modoEditar = true;
        idClienteEditar = cliente.id;

        // Llenar el formulario con los datos del cliente
        document.getElementById('reg-nombres').value = cliente.nombres || '';
        document.getElementById('reg-apellido-p').value = cliente.apellido_p || '';
        document.getElementById('reg-apellido-m').value = cliente.apellido_m || '';
        document.getElementById('reg-telefono').value = cliente.telefono || '';
        document.getElementById('reg-id-grupo').value = cliente.id_grupo || '';

        // Llenar el campo estado (1=activo, 0=inactivo)
        const selectEstado = document.getElementById('reg-estado');
        if (selectEstado) {
            selectEstado.value = cliente.estado !== null && cliente.estado !== undefined
                ? cliente.estado.toString()
                : '1';
        }

        // Llenar el campo especie favorita
        const selectEspecieFav = document.getElementById('reg-especie-favorita');
        if (selectEspecieFav) {
            selectEspecieFav.value = cliente.id_especie_favorita
                ? cliente.id_especie_favorita.toString()
                : '';
        }

        // Cambiar el botón de "Registrar" a "Actualizar"
        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Actualizar Cliente';
            btnRegistrar.classList.remove('btn-primary');
            btnRegistrar.classList.add('btn-secondary');
        }

        // Mostrar el formulario
        const form = document.querySelector('.capture-form');
        if (form) form.style.display = 'block';
    }

    // Función para poner el formulario en modo crear
    function modoCrearActivar() {
        modoEditar = false;
        idClienteEditar = null;

        // Restablecer el botón
        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Registrar Cliente';
            btnRegistrar.classList.remove('btn-secondary');
            btnRegistrar.classList.add('btn-primary');
        }

        // Limpiar el campo especie favorita
        const selectEspecieFav = document.getElementById('reg-especie-favorita');
        if (selectEspecieFav) {
            selectEspecieFav.value = '';
        }
    }

    // Función para agregar event listeners a los botones "Editar" después de renderizar clientes
    function agregarListenersEditar() {
        const btnsEditar = document.querySelectorAll('.btn-editar');
        btnsEditar.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                // Buscar los datos del cliente en la lista global (clientesData)
                if (typeof clientesData !== 'undefined' && clientesData && clientesData.length > 0) {
                    const cliente = clientesData.find(c => c.id == clienteId);
                    if (cliente) {
                        modoEditarActivar(cliente);
                    }
                }
            });
        });
    }

    // Función para agregar event listeners a los botones "Eliminar" después de renderizar clientes
    function agregarListenersEliminar() {
        const btnsEliminar = document.querySelectorAll('.btn-eliminar');
        btnsEliminar.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                // Buscar el nombre del cliente para mostrarlo en la confirmación
                let nombreCliente = 'este cliente';
                if (typeof clientesData !== 'undefined' && clientesData && clientesData.length > 0) {
                    const cliente = clientesData.find(c => c.id == clienteId);
                    if (cliente) {
                        nombreCliente = `${cliente.nombres || ''} ${cliente.apellido_p || ''}`.trim();
                    }
                }

                // Confirmar eliminación
                if (!confirm(`¿Estás seguro de que deseas eliminar al cliente "${nombreCliente}"?\n\nEsta acción no se puede deshacer.`)) {
                    return;
                }

                // Deshabilitar botón temporalmente
                btn.disabled = true;
                btn.textContent = 'Eliminando...';

                try {
                    const respuesta = await fetch('php/eliminar_cliente.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id: parseInt(clienteId)
                        })
                    });

                    if (!respuesta.ok) {
                        const textoError = await resp.text();
                        alert(`Error del servidor (${respuesta.status}): ${textoError}`);
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        alert('Cliente eliminado correctamente.');
                        // Recargar lista de clientes
                        cargarClientes();
                    } else {
                        alert(datos.mensaje || 'Error al eliminar el cliente.');
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    btn.disabled = false;
                    btn.textContent = 'Eliminar';
                }
            });
        });
    }

    // Variable para almacenar el capitán en edición
    let capitanEdicion = null;

    // Función para abrir el modal de edición de capitán
    function abrirModalCapitan(capitan) {
        capitanEdicion = capitan;

        // Llenar el formulario con los datos del capitán
        document.getElementById('modal-capitan-id').value = capitan.id;
        document.getElementById('modal-capitan-nombres').value = capitan.nombres || '';
        document.getElementById('modal-capitan-apellido-p').value = capitan.apellido_p || '';
        document.getElementById('modal-capitan-apellido-m').value = capitan.apellido_m || '';
        document.getElementById('modal-capitan-telefono').value = capitan.telefono || '';
        document.getElementById('modal-capitan-vencimiento-cartilla').value = capitan.vencimiento_cartilla || '';

        // Limpiar mensajes
        document.getElementById('mensaje-modal-capitan').style.display = 'none';
        document.getElementById('mensaje-modal-capitan').textContent = '';

        // Abrir el modal
        const modal = document.getElementById('modal-capitan');
        if (modal) {
            modal.classList.add('active');
        }
    }

    // Función para cerrar el modal de capitán
    function cerrarModalCapitan() {
        const modal = document.getElementById('modal-capitan');
        if (modal) {
            modal.classList.remove('active');
        }
        capitanEdicion = null;
    }

    // Función para agregar event listeners a los botones "Editar Capitán"
    function agregarListenersEditarCapitan() {
        const btns = document.querySelectorAll('.btn-editar-capitan');
        btns.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                // Buscar el capitán en los datos cargados
                if (typeof capitanesData !== 'undefined' && capitanesData && capitanesData.length > 0) {
                    const capitan = capitanesData.find(c => c.id == id);
                    if (capitan) {
                        abrirModalCapitan(capitan);
                    }
                }
            });
        });
    }

    // Variable para almacenar los datos de capitanes (usada por editar)
    if (typeof capitanesData === 'undefined') {
        let capitanesData = [];
    }
    let clienteIdParaCaptura = null;

    // Función para agregar event listeners a los botones "Registrar Captura" de la lista de clientes
    function agregarListenersRegistrarCaptura() {
        const btnsCaptura = document.querySelectorAll('.btn-registrar-captura');
        btnsCaptura.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                // Guardar el cliente pendiente y cambiar a la pestaña de capturas
                clienteIdParaCaptura = parseInt(clienteId);

                // Cambiar a la vista de capturas
                cambiarVista('view-capturas', 'Control de Capturas', 'Registro de capturas por embarcación, pasajero y especie');
                cargarCapturas();
                await inicializarFormularioCaptura();
                // Seleccionar el cliente pendiente en el dropdown
                if (clienteIdParaCaptura) {
                    seleccionarClienteParaCaptura(clienteIdParaCaptura);
                }
                cargarClimaMarino();
            });
        });
    }

    // Variable para almacenar la embarcación en edición
    let embarcacionEdicion = null;

    // Función para cargar todos los clientes en los dropdowns del modal
    async function cargarClientesModalPasajeros(idEmbarcacionActual = null) {
        try {
            const respuesta = await fetch('php/capturas_clientes.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });
            const datos = await respuesta.json();

            if (datos.exito && datos.clientes) {
                // Construir conjunto de pasajeros ocupados por OTRAS embarcaciones
                const pasajerosOcupados = new Set();
                if (idEmbarcacionActual) {
                    try {
                        const respEmb = await fetch('php/embarcaciones.php', {
                            method: 'GET',
                            headers: { 'Content-Type': 'application/json' }
                        });
                        const datosEmb = await respEmb.json();
                        if (datosEmb.exito && datosEmb.embarcaciones) {
                            datosEmb.embarcaciones.forEach(e => {
                                if (e.id != idEmbarcacionActual) {
                                    [e.id_pasajero, e.id_pasajero2, e.id_pasajero3].forEach(id => {
                                        if (id) pasajerosOcupados.add(id);
                                    });
                                }
                            });
                        }
                    } catch (err) {
                        console.warn('No se pudieron cargar ocupaciones de pasajeros:', err);
                    }
                }

                const selects = [
                    document.getElementById('modal-pasajero-1'),
                    document.getElementById('modal-pasajero-2'),
                    document.getElementById('modal-pasajero-3')
                ];

                selects.forEach(select => {
                    // Guardar el valor actual antes de limpiar
                    const valorActual = select.value;
                    select.innerHTML = '<option value="">-- Ninguno --</option>';
                    datos.clientes.forEach(c => {
                        const option = document.createElement('option');
                        option.value = c.id;
                        option.textContent = `${c.nombre_completo}`;
                        // Si el cliente está asignado a otra embarcación, deshabilitarlo con tono transparente
                        if (pasajerosOcupados.has(c.id)) {
                            option.disabled = true;
                            option.classList.add('cliente-ocupado');
                        }
                        select.appendChild(option);
                    });
                    // Restaurar el valor si existe
                    if (valorActual) {
                        select.value = valorActual;
                    }
                });
            }
        } catch (error) {
            console.error('Error cargando clientes para modal:', error);
        }
    }

    // Función para abrir el modal de edición de pasajeros
    function abrirModalPasajeros(embarcacion) {
        embarcacionEdicion = embarcacion;

        // Llenar el ID oculto
        document.getElementById('modal-embarcacion-id').value = embarcacion.id;

        // Llenar los dropdowns con los valores actuales
        document.getElementById('modal-pasajero-1').value = embarcacion.id_pasajero || '';
        document.getElementById('modal-pasajero-2').value = embarcacion.id_pasajero2 || '';
        document.getElementById('modal-pasajero-3').value = embarcacion.id_pasajero3 || '';

        // Limpiar mensajes
        document.getElementById('mensaje-modal-pasajeros').style.display = 'none';
        document.getElementById('mensaje-modal-pasajeros').textContent = '';

        // Abrir el modal
        const modal = document.getElementById('modal-pasajeros-embarcacion');
        if (modal) {
            modal.classList.add('active');
        }
    }

    // Función para cerrar el modal
    function cerrarModalPasajeros() {
        const modal = document.getElementById('modal-pasajeros-embarcacion');
        if (modal) {
            modal.classList.remove('active');
        }
        embarcacionEdicion = null;
    }

    // Función para agregar event listeners a los botones "Editar Pasajeros"
    function agregarListenersEditarPasajeros() {
        const btns = document.querySelectorAll('.btn-editar-pasajeros');
        btns.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');
                const p1 = this.getAttribute('data-p1') || null;
                const p2 = this.getAttribute('data-p2') || null;
                const p3 = this.getAttribute('data-p3') || null;

                // Cargar clientes en los dropdowns (pasando id para bloquear ocupados)
                await cargarClientesModalPasajeros(parseInt(id));

                // Abrir modal con los datos de la embarcación
                abrirModalPasajeros({
                    id: parseInt(id),
                    id_pasajero: p1 ? parseInt(p1) : null,
                    id_pasajero2: p2 ? parseInt(p2) : null,
                    id_pasajero3: p3 ? parseInt(p3) : null
                });
            });
        });
    }

    // Event listeners para el modal de pasajeros
    const btnCerrarModal = document.getElementById('btn-cerrar-modal-pasajeros');
    const btnCancelarModal = document.getElementById('btn-cancelar-modal-pasajeros');
    const btnGuardarModal = document.getElementById('btn-guardar-modal-pasajeros');
    const modalOverlay = document.getElementById('modal-pasajeros-embarcacion');

    if (btnCerrarModal) {
        btnCerrarModal.addEventListener('click', cerrarModalPasajeros);
    }

    if (btnCancelarModal) {
        btnCancelarModal.addEventListener('click', cerrarModalPasajeros);
    }

    if (modalOverlay) {
        // Cerrar al hacer clic fuera del modal
        modalOverlay.addEventListener('click', function(e) {
            if (e.target === modalOverlay) {
                cerrarModalPasajeros();
            }
        });
    }

    if (btnGuardarModal) {
        btnGuardarModal.addEventListener('click', async function(e) {
            e.preventDefault();

            if (!embarcacionEdicion) return;

            const btn = this;
            btn.disabled = true;
            btn.textContent = 'Guardando...';

            const mensaje = document.getElementById('mensaje-modal-pasajeros');
            mensaje.style.display = 'none';
            mensaje.className = 'mensaje-registro';

            const idPasajero1 = document.getElementById('modal-pasajero-1').value;
            const idPasajero2 = document.getElementById('modal-pasajero-2').value;
            const idPasajero3 = document.getElementById('modal-pasajero-3').value;

            // Verificar duplicados
            const valores = [idPasajero1, idPasajero2, idPasajero3].filter(v => v !== '');
            if (valores.length !== new Set(valores).size) {
                mostrarMensajeModalPasajeros('No se puede asignar el mismo pasajero dos veces.', 'error');
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
                return;
            }

            try {
                const respuesta = await fetch('php/actualizar_pasajeros_embarcacion.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: embarcacionEdicion.id,
                        id_pasajero: idPasajero1 ? parseInt(idPasajero1) : null,
                        id_pasajero2: idPasajero2 ? parseInt(idPasajero2) : null,
                        id_pasajero3: idPasajero3 ? parseInt(idPasajero3) : null
                    })
                });

                if (!respuesta.ok) {
                    const textoError = await respuesta.text();
                    mostrarMensajeModalPasajeros(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                    return;
                }

                const datos = await respuesta.json();

                if (datos.exito) {
                    mostrarMensajeModalPasajeros('¡Pasajeros actualizados correctamente!', 'exito');
                    // Resetear el botón antes de cerrar
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                    setTimeout(() => {
                        cerrarModalPasajeros();
                        cargarEmbarcaciones();
                    }, 800);
                } else {
                    mostrarMensajeModalPasajeros(datos.mensaje || 'Error al actualizar.', 'error');
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                }
            } catch (error) {
                mostrarMensajeModalPasajeros('Error de conexión con el servidor.', 'error');
                console.error(error);
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
            }
        });
    }

    // Event listeners para el modal de capitán
    const btnCerrarModalCapitan = document.getElementById('btn-cerrar-modal-capitan');
    const btnCancelarModalCapitan = document.getElementById('btn-cancelar-modal-capitan');
    const btnGuardarModalCapitan = document.getElementById('btn-guardar-modal-capitan');
    const modalOverlayCapitan = document.getElementById('modal-capitan');

    if (btnCerrarModalCapitan) {
        btnCerrarModalCapitan.addEventListener('click', cerrarModalCapitan);
    }

    if (btnCancelarModalCapitan) {
        btnCancelarModalCapitan.addEventListener('click', cerrarModalCapitan);
    }

    if (modalOverlayCapitan) {
        // Cerrar al hacer clic fuera del modal
        modalOverlayCapitan.addEventListener('click', function(e) {
            if (e.target === modalOverlayCapitan) {
                cerrarModalCapitan();
            }
        });
    }

    if (btnGuardarModalCapitan) {
        btnGuardarModalCapitan.addEventListener('click', async function(e) {
            e.preventDefault();

            if (!capitanEdicion) return;

            const btn = this;
            btn.disabled = true;
            btn.textContent = 'Guardando...';

            const mensaje = document.getElementById('mensaje-modal-capitan');
            mensaje.style.display = 'none';
            mensaje.className = 'mensaje-registro';

            const nombres = document.getElementById('modal-capitan-nombres').value.trim();
            const apellidoP = document.getElementById('modal-capitan-apellido-p').value.trim();
            const apellidoM = document.getElementById('modal-capitan-apellido-m').value.trim();
            const telefono = document.getElementById('modal-capitan-telefono').value.trim();
            const vencimientoCartilla = document.getElementById('modal-capitan-vencimiento-cartilla').value;

            if (!nombres) {
                mostrarMensajeModalCapitan('El nombre es requerido.', 'error');
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
                return;
            }

            if (!apellidoP) {
                mostrarMensajeModalCapitan('El apellido paterno es requerido.', 'error');
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
                return;
            }

            if (!telefono) {
                mostrarMensajeModalCapitan('El teléfono es requerido.', 'error');
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
                return;
            }

            try {
                const respuesta = await fetch('php/editar_capitan.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: capitanEdicion.id,
                        nombres: nombres,
                        apellido_p: apellidoP,
                        apellido_m: apellidoM,
                        telefono: telefono,
                        vencimiento_cartilla: vencimientoCartilla || null
                    })
                });

                if (!respuesta.ok) {
                    const textoError = await respuesta.text();
                    mostrarMensajeModalCapitan(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                    return;
                }

                const datos = await respuesta.json();

                if (datos.exito) {
                    mostrarMensajeModalCapitan('¡Capitán actualizado correctamente!', 'exito');
                    // Resetear el botón antes de cerrar
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                    setTimeout(() => {
                        cerrarModalCapitan();
                        cargarCapitanes();
                    }, 800);
                } else {
                    mostrarMensajeModalCapitan(datos.mensaje || 'Error al actualizar.', 'error');
                    btn.disabled = false;
                    btn.textContent = 'Guardar Cambios';
                }
            } catch (error) {
                mostrarMensajeModalCapitan('Error de conexión con el servidor.', 'error');
                console.error(error);
                btn.disabled = false;
                btn.textContent = 'Guardar Cambios';
            }
        });
    }

    // Función para mostrar mensaje en el modal de capitán
    function mostrarMensajeModalCapitan(texto, tipo) {
        const mensaje = document.getElementById('mensaje-modal-capitan');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // Función para mostrar mensaje en el modal de pasajeros
    function mostrarMensajeModalPasajeros(texto, tipo) {
        const mensaje = document.getElementById('mensaje-modal-pasajeros');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // Función para seleccionar un cliente específico en el dropdown de capturas
    function seleccionarClienteParaCaptura(idCliente) {
        const selectCliente = document.getElementById('select-cliente-captura');
        if (!selectCliente) {
            console.warn('select-cliente-captura no encontrado en el DOM');
            return;
        }

        // Si el dropdown está vacío, esperar un momento y reintentar
        if (selectCliente.options.length <= 1) {
            console.warn('Dropdown de clientes vacío, reintentando en 100ms...');
            setTimeout(() => {
                seleccionarClienteParaCaptura(idCliente);
            }, 100);
            return;
        }

        // Buscar la opción con el valor del cliente
        let encontrado = false;
        for (let i = 0; i < selectCliente.options.length; i++) {
            const optionValue = String(selectCliente.options[i].value);
            const clienteIdStr = String(idCliente);
            if (optionValue === clienteIdStr) {
                selectCliente.selectedIndex = i;
                selectCliente.dispatchEvent(new Event('change'));
                encontrado = true;
                console.log('Cliente seleccionado:', idCliente, selectCliente.options[i].textContent);
                break;
            }
        }

        if (!encontrado) {
            console.warn('Cliente no encontrado en el dropdown:', idCliente);
        }

        // Limpiar la variable pendiente
        clienteIdParaCaptura = null;
    }

// ==========================================
// EMBARCACIONES
// ==========================================

    // Función para cargar capitanes (sin renderizar tabla) para usar en los dropdowns de embarcaciones
    async function cargarCapitanesData() {
        try {
            // Obtener la fecha actual del cliente (YYYY-MM-DD) para evitar problemas con la fecha del servidor
            const hoy = new Date();
            const fechaReferencia = hoy.toISOString().split('T')[0];

            const respuesta = await fetch(`php/capitanes.php?fecha_referencia=${fechaReferencia}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                capitanesData = datos.capitanes;
            } else {
                console.warn('No se pudieron cargar los capitanes:', datos.mensaje);
            }
        } catch (error) {
            console.error('Error cargando capitanes para embarcaciones:', error);
        }
    }

    // Genera las opciones <option> del dropdown de capitán para una embarcación
    function generarOpcionesCapitan(idCapitanActual, capitanesOcupados = new Set()) {
        let html = '';
        if (capitanesData && capitanesData.length > 0) {
            capitanesData.forEach(cap => {
                const estaOcupadoPorOtra = capitanesOcupados.has(cap.id) && cap.id != idCapitanActual;
                const seleccionado = cap.id == idCapitanActual ? 'selected' : '';
                const disabled = estaOcupadoPorOtra ? 'disabled' : '';
                html += `<option value="${cap.id}" ${seleccionado} ${disabled}>Cap. ${escapeHtml(cap.nombre_completo)}</option>`;
            });
        }
        return html;
    }

    // Función para cargar embarcaciones desde la API REST
    async function cargarEmbarcaciones() {
        const contenedor = document.getElementById('contenedor-embarcaciones');
        const badge = document.getElementById('badge-embarcaciones');

        // Mostrar estado de carga
        contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">Cargando embarcaciones...</div>';

        try {
            // Cargar capitanes para llenar los dropdowns de selección de capitán
            await cargarCapitanesData();

            const respuesta = await fetch('php/embarcaciones.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarEmbarcaciones(datos.embarcaciones);
                // Actualizar el badge con el total real
                if (badge) badge.textContent = datos.total;
            } else {
                contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error: ' + (datos.mensaje || 'No se pudieron cargar las embarcaciones') + '</div>';
            }
        } catch (error) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error de conexión con el servidor.</div>';
            console.error(error);
        }
    }

    // Función para renderizar las tarjetas de embarcaciones
    function renderizarEmbarcaciones(embarcaciones) {
        const contenedor = document.getElementById('contenedor-embarcaciones');
        contenedor.innerHTML = '';

        if (!embarcaciones || embarcaciones.length === 0) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">No se encontraron embarcaciones registradas.</div>';
            return;
        }

        embarcaciones.forEach(emb => {
            // Capitanes ya asignados a OTRAS embarcaciones (para bloquearlos en este dropdown)
            const capitanesOcupados = new Set();
            embarcaciones.forEach(otra => {
                if (otra.id_capitan && otra.id !== emb.id) {
                    capitanesOcupados.add(otra.id_capitan);
                }
            });

            const porcentaje = emb.capacidad_maxima > 0
                ? Math.round((emb.total_pasajeros / emb.capacidad_maxima) * 100)
                : 0;
            const barraWidth = porcentaje + '%';
            // Límite de peso es 120 kg POR PASAJERO, así que el límite total depende de cuántos pasajeros haya
            const limitePesoPorPasajero = 120;
            const limitePesoTotal = emb.total_pasajeros * limitePesoPorPasajero;
            const pesoPorcentaje = limitePesoTotal > 0
                ? Math.round((emb.peso_acumulado / limitePesoTotal) * 100)
                : 0;
            const pesoClase = pesoPorcentaje >= 100 ? 'peligro' : pesoPorcentaje >= 80 ? 'alerta' : '';

            // Mapeo de valores de BD (minúsculas) a valores para mostrar
            const estadoMapa = {
                'activa': 'Activo',
                'inactiva': 'Inactivo',
                'mantenimiento': 'Mantenimiento'
            };

            // Clase CSS para el estado (mapeo de valores de BD a clases CSS)
            let estadoClase = 'estado-activo';
            if (emb.estado === 'mantenimiento') {
                estadoClase = 'estado-mantenimiento';
            } else if (emb.estado === 'inactiva') {
                estadoClase = 'estado-inactivo';
            }

            // Valor para mostrar en la interfaz
            const estadoDisplay = estadoMapa[emb.estado] || 'Activo';

            // Valor para enviar al servidor (minúsculas, como está en el ENUM)
            const estadoParaEnviar = emb.estado;

            // HTML de pasajeros asignados
            let pasajerosHTML = '';
            if (emb.pasajeros_asignados && emb.pasajeros_asignados.length > 0) {
                emb.pasajeros_asignados.forEach(p => {
                    pasajerosHTML += `<span class="pasajero-chip">${escapeHtml(p)}</span>`;
                });
            } else {
                pasajerosHTML = '<span class="sin-pasajeros">Sin huéspedes asignados</span>';
            }

            const tarjeta = document.createElement('div');
            tarjeta.className = 'tarjeta-embarcacion';
            tarjeta.innerHTML = `
                <div class="tarjeta-header">
                    <div>
                        <h3 class="tarjeta-nombre">${escapeHtml(emb.nombre || 'Sin nombre')}</h3>
                        <span class="tarjeta-matricula">${emb.matricula || 'Sin matrícula'}</span>
                    </div>
                    <span class="tarjeta-capitan">${escapeHtml(emb.capitan_nombre_completo || 'Sin capitán')}</span>
                    <span class="estado-badge ${estadoClase}">${escapeHtml(estadoDisplay)}</span>
                </div>
                <div class="tarjeta-contenido">
                    <div class="pasajeros-info">
                        <span class="pasajeros-label">Pasajeros asignados</span>
                        <div style="text-align: right;">
                            <span class="pasajeros-contador">${emb.total_pasajeros}</span>
                            <span class="pasajeros-maximo">/ ${emb.capacidad_maxima} máx.</span>
                        </div>
                    </div>
                    <div class="barra-ocupacion">
                        <div class="barra-ocupacion-fill" style="width: ${barraWidth};"></div>
                    </div>
                    <div class="peso-acumulado-section">
                        <div class="peso-acumulado-label">
                            <span>Peso Acumulado</span>
                            <span class="peso-acumulado-valor">${emb.peso_acumulado.toFixed(1)} kg / ${limitePesoTotal} kg</span>
                        </div>
                        <div class="barra-peso">
                            <div class="barra-peso-fill ${pesoClase}" style="width: ${pesoPorcentaje}%;"></div>
                        </div>
                    </div>
                    <div class="tripulacion-section">
                        <span class="tripulacion-titulo">TRIPULACIÓN TURÍSTICA</span>
                        <div class="pasajeros-lista">
                            ${pasajerosHTML}
                        </div>
                    </div>
                    <div class="cambio-estado">
                        <div class="fila-capitan">
                            <span class="cambio-estado-label">Capitán:</span>
                            <select class="select-capitan" data-id="${emb.id}" data-capitan-actual="${emb.id_capitan || ''}">
                                <option value="">-- Sin capitán --</option>
                                ${generarOpcionesCapitan(emb.id_capitan, capitanesOcupados)}
                            </select>
                        </div>
                        <div class="fila-estado">
                            <span class="cambio-estado-label">Cambiar estado:</span>
                            <select class="select-estado" data-id="${emb.id}" data-estado-actual="${estadoParaEnviar}">
                                <option value="activa" ${estadoParaEnviar === 'activa' ? 'selected' : ''}>Activo</option>
                                <option value="inactiva" ${estadoParaEnviar === 'inactiva' ? 'selected' : ''}>Inactivo</option>
                                <option value="mantenimiento" ${estadoParaEnviar === 'mantenimiento' ? 'selected' : ''}>Mantenimiento</option>
                            </select>
                            <button class="btn-editar-pasajeros" data-id="${emb.id}" data-p1="${emb.id_pasajero || ''}" data-p2="${emb.id_pasajero2 || ''}" data-p3="${emb.id_pasajero3 || ''}">
                                <span class="btn-icon">👥</span>
                                Editar Pasajeros
                            </button>
                        </div>
                    </div>
                </div>
            `;
            contenedor.appendChild(tarjeta);
        });

        // Agregar event listeners a los selects de estado después de renderizar
        const selectsEstado = document.querySelectorAll('.select-estado');
        selectsEstado.forEach(select => {
            select.addEventListener('change', async function(e) {
                const id = this.getAttribute('data-id');
                const nuevoEstado = this.value; // Ya viene en minúsculas: activa, inactiva, mantenimiento

                try {
                    const respuesta = await fetch('php/actualizar_estado_embarcacion.php', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ id, estado: nuevoEstado })
                    });

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        // Opcional: mostrar confirmación visual breve
                        this.style.borderColor = '#22c55e';
                        setTimeout(() => {
                            this.style.borderColor = '';
                        }, 1000);
                    } else {
                        alert('Error: ' + datos.mensaje);
                        // Revertir el select al valor anterior recargando
                        cargarEmbarcaciones();
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    cargarEmbarcaciones();
                }
            });
        });

        // Agregar event listeners a los selects de capitán
        const selectsCapitan = document.querySelectorAll('.select-capitan');
        selectsCapitan.forEach(select => {
            select.addEventListener('change', async function(e) {
                const id = this.getAttribute('data-id');
                const idCapitan = this.value === '' ? null : parseInt(this.value);

                try {
                    const respuesta = await fetch('php/actualizar_capitan_embarcacion.php', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ id, id_capitan: idCapitan })
                    });

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        // Confirmación visual breve
                        this.style.borderColor = '#22c55e';
                        setTimeout(() => {
                            this.style.borderColor = '';
                        }, 1000);
                    } else {
                        alert('Error: ' + datos.mensaje);
                        // Recargar para revertir el select al valor real
                        cargarEmbarcaciones();
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    cargarEmbarcaciones();
                }
            });
        });

        // Agregar event listeners a los botones "Editar Pasajeros"
        agregarListenersEditarPasajeros();
    }

    // ==========================================
    // CAPITANES
    // ==========================================

    // Función para cargar capitanes desde la API REST
    async function cargarCapitanes() {
        const tbody = document.getElementById('tbody-capitanes');
        const badge = document.getElementById('badge-capitanes');

        // Mostrar estado de carga
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#64748b;">Cargando capitanes...</td></tr>';

        // Obtener la fecha actual del cliente (YYYY-MM-DD) para evitar problemas con la fecha del servidor
        const hoy = new Date();
        const fechaReferencia = hoy.toISOString().split('T')[0];

        try {
            const respuesta = await fetch(`php/capitanes.php?fecha_referencia=${fechaReferencia}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarCapitanes(datos.capitanes);
                // Guardar datos en variable global para usar en editar
                capitanesData = datos.capitanes;
                // Actualizar el badge con el total real
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#991b1b;">Error: ' + (datos.mensaje || 'No se pudieron cargar los capitanes') + '</td></tr>';
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            console.error(error);
        }
    }

    // Función para renderizar la lista de capitanes en la tabla
    function renderizarCapitanes(capitanes) {
        const tbody = document.getElementById('tbody-capitanes');
        tbody.innerHTML = '';

        if (!capitanes || capitanes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#64748b;">No se encontraron capitanes registrados.</td></tr>';
            return;
        }

        capitanes.forEach(cap => {
            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td>
                    <span class="capitan-nombre">Cap. ${escapeHtml(cap.nombre_completo)}</span>
                </td>
                <td>
                    <span class="matricula-badge">${escapeHtml(cap.telefono)}</span>
                </td>
                <td>
                    <span class="libreta-badge ${cap.libreta_clase}">${escapeHtml(cap.libreta_estado)}</span>
                </td>
                <td>
                    <span class="embarcacion-badge">${escapeHtml(cap.embarcacion)}</span>
                </td>
                <td>
                    <span class="disponibilidad-badge ${cap.disp_clase}">${escapeHtml(cap.disponibilidad)}</span>
                </td>
                <td>
                    <button class="btn-editar-capitan" data-id="${cap.id}">
                        <span class="btn-icon">✏️</span>
                        Editar
                    </button>
                </td>
            `;
            tbody.appendChild(fila);
        });

        // Agregar event listeners a los botones "Editar Capitán"
        agregarListenersEditarCapitan();
    }

    // ==========================================
    // GRUPOS
    // ==========================================

    // Variable global para almacenar datos de grupos
    let gruposData = [];

    // Variables para rastrear modo editar grupo
    let modoEditarGrupo = false;
    let idGrupoEditar = null;

    // Función para cargar grupos desde la API REST
    async function cargarGrupos() {
        const tbody = document.getElementById('tbody-grupos');
        const badge = document.getElementById('badge-grupos');

        // Mostrar estado de carga
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Cargando grupos...</td></tr>';
        const mensaje = document.getElementById('mensaje-grupos');
        if (mensaje) mensaje.style.display = 'none';

        try {
            const respuesta = await fetch('php/grupos.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarGrupos(datos.grupos);
                gruposData = datos.grupos;
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error: ' + (datos.mensaje || 'No se pudieron cargar los grupos') + '</td></tr>';
                if (mensaje) {
                    mensaje.textContent = 'Error: ' + (datos.mensaje || 'No se pudieron cargar los grupos');
                    mensaje.className = 'mensaje-tabla error';
                    mensaje.style.display = 'block';
                }
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            if (mensaje) {
                mensaje.textContent = 'Error de conexión con el servidor.';
                mensaje.className = 'mensaje-tabla error';
                mensaje.style.display = 'block';
            }
            console.error(error);
        }
    }

    // Función para renderizar la lista de grupos en la tabla
    function renderizarGrupos(grupos) {
        const tbody = document.getElementById('tbody-grupos');
        tbody.innerHTML = '';

        if (!grupos || grupos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">No se encontraron grupos registrados.</td></tr>';
            return;
        }

        grupos.forEach(grupo => {
            const fechaLlegada = grupo.fecha_llegada ? grupo.fecha_llegada : '-';
            const fechaIda = grupo.fecha_ida ? grupo.fecha_ida : '-';
            const pasajerosAsignados = grupo.pasajeros_asignados || 0;

            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td>
                    <span class="grupo-id">#${grupo.id}</span>
                </td>
                <td>
                    <span class="grupo-cantidad">${grupo.cantidad} personas</span>
                </td>
                <td>
                    <span class="grupo-fecha">${escapeHtml(fechaLlegada)}</span>
                </td>
                <td>
                    <span class="grupo-fecha">${escapeHtml(fechaIda)}</span>
                </td>
                <td>
                    <span class="grupo-pasajeros">${pasajerosAsignados}</span>
                </td>
                <td>
                    <div class="acciones">
                        <button class="btn-editar-grupo" data-id="${grupo.id}">
                            <span class="btn-icon">✏️</span>
                            Editar
                        </button>
                        <button class="btn-eliminar-grupo" data-id="${grupo.id}">
                            <span class="btn-icon">🗑️</span>
                            Eliminar
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(fila);
        });

        // Agregar event listeners a los botones "Editar" y "Eliminar"
        agregarListenersEditarGrupo();
        agregarListenersEliminarGrupo();
    }

    // Función para agregar event listeners a los botones "Editar Grupo"
    function agregarListenersEditarGrupo() {
        const btns = document.querySelectorAll('.btn-editar-grupo');
        btns.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                if (typeof gruposData !== 'undefined' && gruposData && gruposData.length > 0) {
                    const grupo = gruposData.find(g => g.id == id);
                    if (grupo) {
                        modoEditarGrupoActivar(grupo);
                    }
                }
            });
        });
    }

    // Función para agregar event listeners a los botones "Eliminar Grupo"
    function agregarListenersEliminarGrupo() {
        const btns = document.querySelectorAll('.btn-eliminar-grupo');
        btns.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');
                const idNum = parseInt(id);

                // Validar que el ID sea un número válido
                if (!idNum || idNum <= 0) {
                    console.error('ID de grupo inválido:', id);
                    alert('ID de grupo inválido. Intente recargar la página.');
                    return;
                }

                console.log('Eliminando grupo ID:', idNum);

                let infoGrupo = 'este grupo';
                if (typeof gruposData !== 'undefined' && gruposData && gruposData.length > 0) {
                    const grupo = gruposData.find(g => g.id == idNum);
                    if (grupo) {
                        infoGrupo = `Grupo #${grupo.id} (${grupo.cantidad} personas, ${grupo.fecha_llegada} → ${grupo.fecha_ida})`;
                    }
                }

                if (!confirm(`¿Estás seguro de que deseas eliminar ${infoGrupo}?\n\nEsta acción no se puede deshacer.`)) {
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Eliminando...';

                try {
                    const respuesta = await fetch('php/eliminar_grupo.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id: idNum
                        })
                    });

                    console.log('Respuesta servidor:', respuesta.status, respuesta.statusText);

                    if (!respuesta.ok) {
                        const textoError = await respuesta.text();
                        console.error('Error servidor:', textoError);
                        alert(`Error del servidor (${respuesta.status}): ${textoError}`);
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                        return;
                    }

                    const datos = await respuesta.json();
                    console.log('Datos respuesta:', datos);

                    if (datos.exito) {
                        alert('Grupo eliminado correctamente.');
                        cargarGrupos();
                    } else {
                        alert(datos.mensaje || 'Error al eliminar el grupo.');
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                    }
                } catch (error) {
                    console.error('Error de conexión:', error);
                    alert('Error de conexión con el servidor. Revise la consola (F12) para más detalles.');
                    btn.disabled = false;
                    btn.textContent = 'Eliminar';
                }
            });
        });
    }

    // Función para poner el formulario de grupo en modo editar
    function modoEditarGrupoActivar(grupo) {
        modoEditarGrupo = true;
        idGrupoEditar = grupo.id;

        document.getElementById('grupo-cantidad').value = grupo.cantidad || '';
        document.getElementById('grupo-fecha-llegada').value = grupo.fecha_llegada || '';
        document.getElementById('grupo-fecha-ida').value = grupo.fecha_ida || '';

        const btnRegistrar = document.getElementById('btn-registrar-grupo');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Actualizar Grupo';
            btnRegistrar.classList.remove('btn-primary');
            btnRegistrar.classList.add('btn-secondary');
        }

        const form = document.querySelector('.capture-form');
        if (form) form.style.display = 'block';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Función para poner el formulario de grupo en modo crear
    function modoCrearGrupoActivar() {
        modoEditarGrupo = false;
        idGrupoEditar = null;

        document.getElementById('grupo-cantidad').value = '';
        document.getElementById('grupo-fecha-llegada').value = '';
        document.getElementById('grupo-fecha-ida').value = '';

        const btnRegistrar = document.getElementById('btn-registrar-grupo');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Registrar Grupo';
            btnRegistrar.classList.remove('btn-secondary');
            btnRegistrar.classList.add('btn-primary');
        }

        document.getElementById('mensaje-registro-grupo').style.display = 'none';
    }

    // ==========================================
    // FORMULARIO DE REGISTRO DE GRUPO
    // ==========================================

    // Función para inicializar el formulario de grupo
    async function inicializarFormularioGrupo() {
        const btnRegistrar = document.getElementById('btn-registrar-grupo');
        const btnLimpiar = document.getElementById('btn-limpiar-grupo');

        if (!btnRegistrar) return;

        // CLONAR botones para eliminar event listeners previos
        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        // Bandera para prevenir envíos múltiples
        let enviando = false;

        // Establecer fechas por defecto (hoy y mañana)
        const hoy = new Date().toISOString().split('T')[0];
        const manana = new Date(Date.now() + 86400000).toISOString().split('T')[0];
        const inputFechaLlegada = document.getElementById('grupo-fecha-llegada');
        const inputFechaIda = document.getElementById('grupo-fecha-ida');
        if (inputFechaLlegada && !inputFechaLlegada.value) inputFechaLlegada.value = hoy;
        if (inputFechaIda && !inputFechaIda.value) inputFechaIda.value = manana;

        // Botón registrar grupo
        btnRegistrarNuevo.addEventListener('click', async function(e) {
            e.preventDefault();

            if (enviando) return;

            const mensaje = document.getElementById('mensaje-registro-grupo');
            mensaje.style.display = 'none';
            mensaje.className = 'mensaje-registro';

            const cantidad = document.getElementById('grupo-cantidad').value.trim();
            const fechaLlegada = document.getElementById('grupo-fecha-llegada').value;
            const fechaIda = document.getElementById('grupo-fecha-ida').value;

            if (!cantidad || parseInt(cantidad) <= 0) {
                mostrarMensajeRegistroGrupo('Ingrese una cantidad válida mayor a 0.', 'error');
                return;
            }

            if (!fechaLlegada) {
                mostrarMensajeRegistroGrupo('La fecha de llegada es requerida.', 'error');
                return;
            }

            if (!fechaIda) {
                mostrarMensajeRegistroGrupo('La fecha de ida es requerida.', 'error');
                return;
            }

            if (fechaIda < fechaLlegada) {
                mostrarMensajeRegistroGrupo('La fecha de ida no puede ser anterior a la fecha de llegada.', 'error');
                return;
            }

            enviando = true;
            btnRegistrarNuevo.disabled = true;
            btnRegistrarNuevo.textContent = modoEditarGrupo ? 'Actualizando...' : 'Registrando...';

            try {
                const esEditar = modoEditarGrupo && idGrupoEditar;
                const url = esEditar ? 'php/editar_grupo.php' : 'php/crear_grupo.php';

                const body = esEditar
                    ? {
                        id: idGrupoEditar,
                        cantidad: parseInt(cantidad),
                        fecha_llegada: fechaLlegada,
                        fecha_ida: fechaIda
                    }
                    : {
                        cantidad: parseInt(cantidad),
                        fecha_llegada: fechaLlegada,
                        fecha_ida: fechaIda
                    };

                const resp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });

                if (!resp.ok) {
                    const textoError = await resp.text();
                    mostrarMensajeRegistroGrupo(`Error del servidor (${resp.status}): ${textoError}`, 'error');
                    return;
                }

                const datos = await resp.json();

                if (datos.exito) {
                    const msgExito = esEditar ? '¡Grupo actualizado correctamente!' : '¡Grupo registrado correctamente!';
                    mostrarMensajeRegistroGrupo(msgExito, 'exito');
                    modoCrearGrupoActivar();
                    cargarGrupos();
                } else {
                    mostrarMensajeRegistroGrupo(datos.mensaje || 'Error al guardar el grupo.', 'error');
                }
            } catch (error) {
                mostrarMensajeRegistroGrupo('Error de conexión con el servidor.', 'error');
                console.error(error);
            } finally {
                enviando = false;
                btnRegistrarNuevo.disabled = false;
                btnRegistrarNuevo.textContent = modoEditarGrupo ? 'Actualizar Grupo' : 'Registrar Grupo';
            }
        });

        // Botón limpiar grupo
        btnLimpiarNuevo.addEventListener('click', function(e) {
            e.preventDefault();
            modoCrearGrupoActivar();
        });
    }

    // Función para mostrar mensaje de registro de grupo
    function mostrarMensajeRegistroGrupo(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro-grupo');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // ==========================================
    // CAPTURAS
    // ==========================================

    // Función para cargar capturas desde la API REST
    async function cargarCapturas() {
        const tbody = document.getElementById('tbody-capturas');
        const badge = document.getElementById('badge-capturas');

        // Mostrar estado de carga
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">Cargando capturas...</td></tr>';

        try {
            const respuesta = await fetch('php/capturas.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarCapturas(datos.capturas);
                // Guardar datos en variable global para usar en editar
                capturasData = datos.capturas;
                // Actualizar el badge con el total real
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#991b1b;">Error: ' + (datos.mensaje || 'No se pudieron cargar las capturas') + '</td></tr>';
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            console.error(error);
        }
    }

    // Función para renderizar la lista de capturas en la tabla
    function renderizarCapturas(capturas) {
        const tbody = document.getElementById('tbody-capturas');
        tbody.innerHTML = '';

        if (!capturas || capturas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">No se encontraron capturas registradas.</td></tr>';
            return;
        }

        capturas.forEach(cap => {
            const fecha = cap.fecha ? cap.fecha : '-';
            const especie = cap.especie_nombre || 'Sin especificar';
            const peso = cap.peso_kg ? cap.peso_kg + ' kg' : '0 kg';
            const embarcacion = cap.embarcacion_info || 'Sin asignar';
            const pasajero = cap.pasajero_nombre_completo || 'Sin pasajero';
            const cantidad = cap.pescado_cantidad ? cap.pescado_cantidad : 0;

            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td>
                    <span class="fecha-captura">${escapeHtml(fecha)}</span>
                </td>
                <td>
                    <span class="especie-badge">${escapeHtml(especie)}</span>
                </td>
                <td>
                    <span class="peso-captura">${escapeHtml(peso)}</span>
                </td>
                <td>
                    <span class="embarcacion-badge">${escapeHtml(embarcacion)}</span>
                </td>
                <td>
                    <span class="pasajero-captura">${escapeHtml(pasajero)}</span>
                </td>
                <td>
                    <span class="cantidad-captura">${escapeHtml(cantidad)}</span>
                </td>
                <td>
                    <div class="acciones">
                        <button class="btn-editar-captura" data-id="${cap.id}">
                            <span class="btn-icon">✏️</span>
                            Editar
                        </button>
                        <button class="btn-eliminar-captura" data-id="${cap.id}">
                            <span class="btn-icon">🗑️</span>
                            Eliminar
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(fila);
        });

        // Agregar event listeners a los botones "Editar" y "Eliminar" después de renderizar
        agregarListenersEditarCaptura();
        agregarListenersEliminarCaptura();
    }

    // Función para agregar event listeners a los botones "Editar Captura"
    function agregarListenersEditarCaptura() {
        const btns = document.querySelectorAll('.btn-editar-captura');
        btns.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                // Buscar la captura en los datos cargados
                if (typeof capturasData !== 'undefined' && capturasData && capturasData.length > 0) {
                    const captura = capturasData.find(c => c.id == id);
                    if (captura) {
                        modoEditarCapturaActivar(captura);
                    }
                }
            });
        });
    }

    // Función para agregar event listeners a los botones "Eliminar Captura"
    function agregarListenersEliminarCaptura() {
        const btns = document.querySelectorAll('.btn-eliminar-captura');
        btns.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                // Buscar datos de la captura para mostrar en la confirmación
                let infoCaptura = 'esta captura';
                if (typeof capturasData !== 'undefined' && capturasData && capturasData.length > 0) {
                    const captura = capturasData.find(c => c.id == id);
                    if (captura) {
                        infoCaptura = `${captura.especie_nombre || 'captura'} - ${captura.pasajero_nombre_completo || 'sin pasajero'} (${captura.fecha || 'sin fecha'})`;
                    }
                }

                // Confirmar eliminación
                if (!confirm(`¿Estás seguro de que deseas eliminar la captura "${infoCaptura}"?\n\nEsta acción no se puede deshacer.`)) {
                    return;
                }

                // Deshabilitar botón temporalmente
                btn.disabled = true;
                btn.textContent = 'Eliminando...';

                try {
                    const respuesta = await fetch('php/eliminar_captura.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id: parseInt(id)
                        })
                    });

                    if (!respuesta.ok) {
                        const textoError = await respuesta.text();
                        alert(`Error del servidor (${respuesta.status}): ${textoError}`);
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        alert('Captura eliminada correctamente.');
                        // Recargar lista de capturas
                        cargarCapturas();
                    } else {
                        alert(datos.mensaje || 'Error al eliminar la captura.');
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    btn.disabled = false;
                    btn.textContent = 'Eliminar';
                }
            });
        });
    }

    // Función para poner el formulario de captura en modo editar
    function modoEditarCapturaActivar(captura) {
        modoEditarCaptura = true;
        idCapturaEditar = captura.id;

        // Llenar el formulario con los datos de la captura
        const selectCliente = document.getElementById('select-cliente-captura');
        const selectEspecie = document.getElementById('select-especie-captura');
        const inputPeso = document.getElementById('input-peso-captura');
        const inputCantidad = document.getElementById('input-cantidad-captura');
        const inputFecha = document.getElementById('input-fecha-captura');

        // Seleccionar cliente
        if (selectCliente && captura.id_pasajero) {
            selectCliente.value = captura.id_pasajero;
            // Disparar change para cargar info del cliente y acumulado
            selectCliente.dispatchEvent(new Event('change'));
        }

        // Si el cliente no está en el dropdown (por ejemplo, está inactivo),
        // crear un objeto mínimo para permitir editar los demás campos
        if (!clienteSeleccionado && captura.id_pasajero) {
            clienteSeleccionado = {
                id: captura.id_pasajero,
                nombres: captura.pasajero_nombres || '',
                apellido_p: captura.pasajero_apellido_p || '',
                apellido_m: captura.pasajero_apellido_m || '',
                telefono: '-',
                peso_acumulado: 0
            };
            const hint = document.getElementById('cliente-info');
            const pesoAcumSpan = document.getElementById('calculo-acumulado');
            if (hint) {
                hint.textContent = `Tel: - · Acumulado: 0 kg`;
                hint.style.color = '#64748b';
            }
            if (pesoAcumSpan) {
                pesoAcumSpan.textContent = '0 kg';
                pesoAcumSpan.style.color = '#0f172a';
            }
        }

        // Seleccionar especie
        if (selectEspecie && captura.id_especie) {
            selectEspecie.value = captura.id_especie;
        }

        // Llenar peso, cantidad y fecha
        if (inputPeso) inputPeso.value = captura.peso_kg || '';
        if (inputCantidad) inputCantidad.value = captura.pescado_cantidad || 1;
        if (inputFecha && captura.fecha) inputFecha.value = captura.fecha;

        // Cambiar el botón de "Registrar" a "Actualizar"
        const btnRegistrar = document.getElementById('btn-registrar-captura');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Actualizar Captura';
            btnRegistrar.classList.remove('btn-primary');
            btnRegistrar.classList.add('btn-secondary');
        }

        // Mostrar el formulario (asegurar que esté visible)
        const form = document.querySelector('.capture-form');
        if (form) form.style.display = 'block';

        // Hacer scroll al formulario
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Función para poner el formulario de captura en modo crear
    function modoCrearCapturaActivar() {
        modoEditarCaptura = false;
        idCapturaEditar = null;
        clienteSeleccionado = null;

        // Limpiar formulario
        const selectCliente = document.getElementById('select-cliente-captura');
        const selectEspecie = document.getElementById('select-especie-captura');
        const inputPeso = document.getElementById('input-peso-captura');
        const inputCantidad = document.getElementById('input-cantidad-captura');
        const inputFecha = document.getElementById('input-fecha-captura');

        if (selectCliente) selectCliente.value = '';
        if (selectEspecie) selectEspecie.value = '';
        if (inputPeso) inputPeso.value = '';
        if (inputCantidad) inputCantidad.value = '1';
        if (inputFecha) {
            const hoy = new Date().toISOString().split('T')[0];
            inputFecha.value = hoy;
        }

        const hint = document.getElementById('cliente-info');
        if (hint) hint.textContent = '';

        // Restablecer el botón
        const btnRegistrar = document.getElementById('btn-registrar-captura');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Registrar Captura';
            btnRegistrar.classList.remove('btn-secondary');
            btnRegistrar.classList.add('btn-primary');
        }

        // Restablecer cálculo
        document.getElementById('calculo-acumulado').textContent = '0 kg';
        document.getElementById('calculo-nueva').textContent = '0.0 kg';
        document.getElementById('calculo-total').textContent = '0 kg';
        document.getElementById('calculo-porcentaje').textContent = '0%';
        document.getElementById('progress-fill').style.width = '0%';
        document.getElementById('progress-fill').className = 'progress-fill';
        document.getElementById('mensaje-registro').style.display = 'none';
    }

    // ==========================================
    // FORMULARIO DE REGISTRO DE CAPTURA
    // ==========================================

    let especiesData = [];
    let capturasData = [];
    let clienteSeleccionado = null;
    const LIMITE_HOTEL = 120; // kg

    // Variables para rastrear modo editar captura
    let modoEditarCaptura = false;
    let idCapturaEditar = null;

    // Función para inicializar el formulario de captura
    async function inicializarFormularioCaptura() {
        const selectCliente = document.getElementById('select-cliente-captura');
        const selectEspecie = document.getElementById('select-especie-captura');
        const inputPeso = document.getElementById('input-peso-captura');
        const inputCantidad = document.getElementById('input-cantidad-captura');
        const inputFecha = document.getElementById('input-fecha-captura');
        const btnRegistrar = document.getElementById('btn-registrar-captura');
        const btnLimpiar = document.getElementById('btn-limpiar-captura');

        // CLONAR botones para eliminar event listeners previos (prevenir múltiples envíos)
        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        // Bandera para prevenir envíos múltiples simultáneos
        let enviando = false;

        // Establecer fecha por defecto (hoy)
        const hoy = new Date().toISOString().split('T')[0];
        inputFecha.value = hoy;

        // Cargar clientes
        try {
            const respClientes = await fetch('php/capturas_clientes.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });
            const datosClientes = await respClientes.json();

            if (datosClientes.exito) {
                clientesData = datosClientes.clientes;
                selectCliente.innerHTML = '<option value="">-- Elija un cliente --</option>';
                clientesData.forEach(c => {
                    const option = document.createElement('option');
                    option.value = c.id;
                    option.textContent = `${c.nombre_completo} (Acum: ${c.peso_acumulado} kg)`;
                    option.dataset.pesoAcumulado = c.peso_acumulado;
                    selectCliente.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error cargando clientes:', error);
        }

        // Cargar especies
        try {
            const respEspecies = await fetch('php/especies.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });
            const datosEspecies = await respEspecies.json();

            if (datosEspecies.exito) {
                especiesData = datosEspecies.especies;
                selectEspecie.innerHTML = '<option value="">-- Elija una especie --</option>';
                especiesData.forEach(e => {
                    const option = document.createElement('option');
                    option.value = e.id;
                    option.textContent = e.nombre;
                    selectEspecie.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error cargando especies:', error);
        }

        // Event listeners para cálculo en tiempo real
        selectCliente.addEventListener('change', function() {
            const id = this.value;
            clienteSeleccionado = clientesData.find(c => c.id == id) || null;

            const hint = document.getElementById('cliente-info');
            const pesoAcumSpan = document.getElementById('calculo-acumulado');

            if (clienteSeleccionado) {
                hint.textContent = `Tel: ${clienteSeleccionado.telefono} · Acumulado: ${clienteSeleccionado.peso_acumulado} kg`;
                hint.style.color = '#065f46';
                pesoAcumSpan.textContent = `${clienteSeleccionado.peso_acumulado} kg`;
                pesoAcumSpan.style.color = '#065f46';
            } else {
                hint.textContent = '';
                pesoAcumSpan.textContent = '0 kg';
                pesoAcumSpan.style.color = '#0f172a';
            }

            actualizarCalculo();
        });

        inputPeso.addEventListener('input', actualizarCalculo);
        inputCantidad.addEventListener('input', actualizarCalculo);
        selectEspecie.addEventListener('change', actualizarCalculo);

        // Botón registrar - con prevención de envíos múltiples
        btnRegistrarNuevo.addEventListener('click', async function(e) {
            e.preventDefault();

            // Si ya se está enviando, ignorar clicks adicionales
            if (enviando) {
                return;
            }

            const mensaje = document.getElementById('mensaje-registro');
            mensaje.style.display = 'none';
            mensaje.className = 'mensaje-registro';

            if (!clienteSeleccionado) {
                mostrarMensajeRegistro('Por favor seleccione un cliente.', 'error');
                return;
            }

            const idEspecie = selectEspecie.value;
            if (!idEspecie) {
                mostrarMensajeRegistro('Por favor seleccione una especie.', 'error');
                return;
            }

            const peso = parseFloat(inputPeso.value);
            if (!peso || peso <= 0) {
                mostrarMensajeRegistro('Ingrese un peso válido mayor a 0.', 'error');
                return;
            }

            const cantidad = parseInt(inputCantidad.value) || 1;
            if (!cantidad || cantidad < 1) {
                mostrarMensajeRegistro('Ingrese una cantidad válida mayor a 0.', 'error');
                return;
            }

            const fecha = inputFecha.value || hoy;

            // Deshabilitar botón y marcar como enviando
            enviando = true;
            btnRegistrarNuevo.disabled = true;
            btnRegistrarNuevo.textContent = modoEditarCaptura ? 'Actualizando...' : 'Registrando...';

            try {
                // Determinar endpoint según modo (crear o editar)
                const esEditar = modoEditarCaptura && idCapturaEditar;
                const url = esEditar ? 'php/editar_captura.php' : 'php/registrar_captura.php';

                const body = esEditar
                    ? {
                        id: idCapturaEditar,
                        id_pasajero: clienteSeleccionado.id,
                        id_especie: parseInt(idEspecie),
                        peso_kg: peso,
                        cantidad: cantidad,
                        fecha: fecha
                    }
                    : {
                        id_pasajero: clienteSeleccionado.id,
                        id_especie: parseInt(idEspecie),
                        peso_kg: peso,
                        cantidad: cantidad,
                        fecha: fecha
                    };

                const resp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });

                if (!resp.ok) {
                    const textoError = await resp.text();
                    mostrarMensajeRegistro(`Error del servidor (${resp.status}): ${textoError}`, 'error');
                    console.error('Error HTTP:', resp.status, textoError);
                    return;
                }

                const datos = await resp.json();

                if (datos.exito) {
                    const msgExito = esEditar ? '¡Captura actualizada correctamente!' : '¡Captura registrada correctamente!';
                    mostrarMensajeRegistro(msgExito, 'exito');
                    // Resetear modo y limpiar formulario
                    modoCrearCapturaActivar();

                    // Recargar capturas
                    cargarCapturas();
                } else {
                    mostrarMensajeRegistro(datos.mensaje || 'Error al guardar la captura.', 'error');
                }
            } catch (error) {
                mostrarMensajeRegistro('Error de conexión con el servidor. Verifique que Apache y PHP estén ejecutándose.', 'error');
                console.error(error);
            } finally {
                // Re-habilitar botón y limpiar bandera
                enviando = false;
                btnRegistrarNuevo.disabled = false;
                btnRegistrarNuevo.textContent = modoEditarCaptura ? 'Actualizar Captura' : 'Registrar Captura';
            }
        });

        // Botón limpiar
        btnLimpiarNuevo.addEventListener('click', function(e) {
            e.preventDefault();
            modoCrearCapturaActivar();
        });
    }

    // Función para actualizar el cálculo en tiempo real
    function actualizarCalculo() {
        const pesoAcumulado = clienteSeleccionado ? clienteSeleccionado.peso_acumulado : 0;
        const pesoNueva = parseFloat(document.getElementById('input-peso-captura').value) || 0;
        const cantidad = parseInt(document.getElementById('input-cantidad-captura').value) || 1;
        const nuevoTotal = pesoAcumulado + pesoNueva;
        const porcentaje = Math.min(Math.round((nuevoTotal / LIMITE_HOTEL) * 100), 100);

        // Actualizar valores en pantalla (peso es independiente de cantidad)
        document.getElementById('calculo-acumulado').textContent = `${pesoAcumulado} kg`;
        document.getElementById('calculo-nueva').textContent = `${pesoNueva.toFixed(1)} kg`;
        document.getElementById('calculo-total').textContent = `${nuevoTotal.toFixed(1)} kg`;
        document.getElementById('calculo-porcentaje').textContent = `${porcentaje}%`;

        // Actualizar barra de progreso
        const progressFill = document.getElementById('progress-fill');
        progressFill.style.width = `${porcentaje}%`;

        // Cambiar color según el porcentaje
        if (porcentaje >= 100) {
            progressFill.className = 'progress-fill peligro';
        } else if (porcentaje >= 80) {
            progressFill.className = 'progress-fill alerta';
        } else {
            progressFill.className = 'progress-fill';
        }
    }

    // Función para mostrar mensaje de registro
    function mostrarMensajeRegistro(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // Función para mostrar mensaje de registro de cliente
    function mostrarMensajeRegistroCliente(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro-cliente');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // ==========================================
    // FORMULARIO DE REGISTRO DE CLIENTE
    // ==========================================

    // Función para inicializar el formulario de clientes
    async function inicializarFormularioCliente() {
        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        const btnLimpiar = document.getElementById('btn-limpiar-cliente');
        const selectEspecieFav = document.getElementById('reg-especie-favorita');

        if (!btnRegistrar) return;

        // CLONAR botones para eliminar event listeners previos
        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        // Bandera para prevenir envíos múltiples
        let enviando = false;

        // Cargar especies para el dropdown de especie favorita
        try {
            const respEspecies = await fetch('php/especies.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });
            const datosEspecies = await respEspecies.json();

            if (datosEspecies.exito && selectEspecieFav) {
                especiesData = datosEspecies.especies;
                selectEspecieFav.innerHTML = '<option value="">-- Ninguna --</option>';
                especiesData.forEach(e => {
                    const option = document.createElement('option');
                    option.value = e.id;
                    option.textContent = e.nombre;
                    selectEspecieFav.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error cargando especies para cliente:', error);
        }

        btnRegistrarNuevo.addEventListener('click', async function(e) {
            e.preventDefault();

            if (enviando) return;

            const mensaje = document.getElementById('mensaje-registro-cliente');
            mensaje.style.display = 'none';
            mensaje.className = 'mensaje-registro';

            const nombres = document.getElementById('reg-nombres').value.trim();
            const apellidoP = document.getElementById('reg-apellido-p').value.trim();
            const apellidoM = document.getElementById('reg-apellido-m').value.trim();
            const telefono = document.getElementById('reg-telefono').value.trim();
            const idGrupo = document.getElementById('reg-id-grupo').value.trim();
            const estado = document.getElementById('reg-estado').value;
            const idEspecieFavorita = document.getElementById('reg-especie-favorita').value;

            if (!nombres || !apellidoP) {
                mostrarMensajeRegistroCliente('Nombres y apellido paterno son requeridos.', 'error');
                return;
            }

            if (!telefono) {
                mostrarMensajeRegistroCliente('El teléfono es requerido.', 'error');
                return;
            }

            if (!idGrupo) {
                mostrarMensajeRegistroCliente('El Grupo es requerido.', 'error');
                return;
            }

            if (!estado) {
                mostrarMensajeRegistroCliente('El estado es requerido.', 'error');
                return;
            }

            enviando = true;
            btnRegistrarNuevo.disabled = true;

            try {
                // Determinar si estamos en modo editar o crear
                if (modoEditar && idClienteEditar) {
                    btnRegistrarNuevo.textContent = 'Actualizando...';

                    const respuesta = await fetch('php/editar_cliente.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id: idClienteEditar,
                            nombres: nombres,
                            apellido_p: apellidoP,
                            apellido_m: apellidoM,
                            telefono: telefono,
                            id_grupo: parseInt(idGrupo),
                            estado: parseInt(estado),
                            id_especie_favorita: idEspecieFavorita ? parseInt(idEspecieFavorita) : null
                        })
                    });

                    if (!respuesta.ok) {
                        const textoError = await resp.text();
                        mostrarMensajeRegistroCliente(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        mostrarMensajeRegistroCliente('¡Cliente actualizado correctamente!', 'exito');
                        // Restablecer modo crear
                        modoCrearActivar();
                        // Limpiar formulario
                        document.getElementById('reg-nombres').value = '';
                        document.getElementById('reg-apellido-p').value = '';
                        document.getElementById('reg-apellido-m').value = '';
                        document.getElementById('reg-telefono').value = '';
                        document.getElementById('reg-id-grupo').value = '';
                        document.getElementById('reg-estado').value = '1';
                        // Recargar lista de clientes
                        await cargarClientes();
                    } else {
                        mostrarMensajeRegistroCliente(datos.mensaje || 'Error al actualizar.', 'error');
                    }
                } else {
                    // ===== MODO CREAR =====
                    btnRegistrarNuevo.textContent = 'Registrando...';

                    const respuesta = await fetch('php/crear_cliente.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            nombres: nombres,
                            apellido_p: apellidoP,
                            apellido_m: apellidoM,
                            telefono: telefono,
                            id_grupo: parseInt(idGrupo),
                            estado: parseInt(estado),
                            id_especie_favorita: idEspecieFavorita ? parseInt(idEspecieFavorita) : null
                        })
                    });

                    if (!respuesta.ok) {
                        const textoError = await resp.text();
                        mostrarMensajeRegistroCliente(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        mostrarMensajeRegistroCliente('¡Cliente registrado correctamente!', 'exito');
                        // Limpiar formulario
                        document.getElementById('reg-nombres').value = '';
                        document.getElementById('reg-apellido-p').value = '';
                        document.getElementById('reg-apellido-m').value = '';
                        document.getElementById('reg-telefono').value = '';
                        document.getElementById('reg-id-grupo').value = '';
                        // Recargar lista de clientes
                        await cargarClientes();
                    } else {
                        mostrarMensajeRegistroCliente(datos.mensaje || 'Error al registrar.', 'error');
                    }
                }
            } catch (error) {
                mostrarMensajeRegistroCliente('Error de conexión con el servidor.', 'error');
                console.error(error);
            } finally {
                enviando = false;
                btnRegistrarNuevo.disabled = false;
                btnRegistrarNuevo.textContent = modoEditar ? 'Actualizar Cliente' : 'Registrar Cliente';
            }
        });

        btnLimpiarNuevo.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('reg-nombres').value = '';
            document.getElementById('reg-apellido-p').value = '';
            document.getElementById('reg-apellido-m').value = '';
            document.getElementById('reg-telefono').value = '';
            document.getElementById('reg-id-grupo').value = '';
            document.getElementById('reg-estado').value = '1';
            document.getElementById('mensaje-registro-cliente').style.display = 'none';
            modoCrearActivar();
        });
    }

    // ==========================================
    // ESTADÍSTICAS DEL DASHBOARD
    // ==========================================

    // Función para cargar estadísticas desde la API REST
    async function cargarStats() {
        const contenedor = document.getElementById('stats-grid');
        contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">Cargando estadísticas...</div>';

        try {
            const respuesta = await fetch('php/dashboard_stats.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarStats(datos.stats);
            } else {
                contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error: ' + (datos.mensaje || 'No se pudieron cargar las estadísticas') + '</div>';
            }
        } catch (error) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error de conexión con el servidor.</div>';
            console.error(error);
        }
    }

    // Función para renderizar las tarjetas de estadísticas
    function renderizarStats(stats) {
        const contenedor = document.getElementById('stats-grid');
        contenedor.innerHTML = '';

        if (!stats) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">No se encontraron estadísticas.</div>';
            return;
        }

        // Definir las tarjetas con sus iconos y colores
        const tarjetas = [
            {
                clave: 'capturas_hoy',
                titulo: 'CAPTURAS HOY',
                icono: '🐟',
                valor: stats.capturas_hoy ? stats.capturas_hoy.valor : 0,
                unidad: stats.capturas_hoy ? stats.capturas_hoy.unidad : 'kg',
                subtitulo: stats.capturas_hoy ? stats.capturas_hoy.subtitulo : ''
            },
            {
                clave: 'embarcaciones_mar',
                titulo: 'ACTIVAS EN EL MAR',
                icono: '🚤',
                valor: stats.embarcaciones_mar ? stats.embarcaciones_mar.valor : 0,
                unidad: stats.embarcaciones_mar ? stats.embarcaciones_mar.unidad : 'barcos',
                subtitulo: stats.embarcaciones_mar ? stats.embarcaciones_mar.subtitulo : ''
            },
            {
                clave: 'clientes_activos',
                titulo: 'CLIENTES ACTIVOS',
                icono: '👥',
                valor: stats.clientes_activos ? stats.clientes_activos.valor : 0,
                unidad: stats.clientes_activos ? stats.clientes_activos.unidad : 'huéspedes',
                subtitulo: stats.clientes_activos ? stats.clientes_activos.subtitulo : ''
            },
            {
                clave: 'peso_mes',
                titulo: 'PESO DEL MES',
                icono: '⚖️',
                valor: stats.peso_mes ? stats.peso_mes.valor : 0,
                unidad: stats.peso_mes ? stats.peso_mes.unidad : 'kg',
                subtitulo: stats.peso_mes ? stats.peso_mes.subtitulo : ''
            },
            {
                clave: 'especie_top',
                titulo: 'ESPECIE TOP',
                icono: '🏆',
                valor: stats.especie_top ? stats.especie_top.valor : 'N/A',
                unidad: stats.especie_top ? stats.especie_top.unidad : 'kg',
                subtitulo: stats.especie_top ? stats.especie_top.subtitulo : ''
            },
            {
                clave: 'salidas_hoy',
                titulo: 'SALIDAS HOY',
                icono: '⛵',
                valor: stats.salidas_hoy ? stats.salidas_hoy.valor : 0,
                unidad: stats.salidas_hoy ? stats.salidas_hoy.unidad : 'embarcaciones',
                subtitulo: stats.salidas_hoy ? stats.salidas_hoy.subtitulo : ''
            },
            {
                clave: 'capitanes_disponibles',
                titulo: 'CAPITANES LIBRES',
                icono: '🧑‍✈️',
                valor: stats.capitanes_disponibles ? stats.capitanes_disponibles.valor : 0,
                unidad: stats.capitanes_disponibles ? stats.capitanes_disponibles.unidad : 'capitanes',
                subtitulo: stats.capitanes_disponibles ? stats.capitanes_disponibles.subtitulo : ''
            },
            {
                clave: 'cerca_limite',
                titulo: 'CERCA LÍMITE',
                icono: '⚠️',
                valor: stats.cerca_limite ? stats.cerca_limite.valor : 0,
                unidad: stats.cerca_limite ? stats.cerca_limite.unidad : 'clientes',
                subtitulo: stats.cerca_limite ? stats.cerca_limite.subtitulo : ''
            }
        ];

        tarjetas.forEach(tarjeta => {
            const esValorTexto = isNaN(parseFloat(tarjeta.valor)) || tarjeta.valor.toString().includes(' ');
            const valorHTML = esValorTexto
                ? `<div class="stat-value">${escapeHtml(tarjeta.valor)}</div>`
                : `<div class="stat-value">${parseFloat(tarjeta.valor).toLocaleString()}<span class="stat-unit"> ${tarjeta.unidad}</span></div>`;

            const fila = document.createElement('div');
            fila.className = 'stat-card';
            fila.innerHTML = `
                <div class="stat-header">
                    <span class="stat-title">${escapeHtml(tarjeta.titulo)}</span>
                    <span class="stat-icon">${escapeHtml(tarjeta.icono)}</span>
                </div>
                ${valorHTML}
                <div class="stat-footer">${escapeHtml(tarjeta.subtitulo)}</div>
            `;
            contenedor.appendChild(fila);
        });
    }

    // ==========================================
    // CONDICIONES MARINAS (Open-Meteo)
    // ==========================================

    // Función para cargar condiciones marinas desde la API REST (PHP)
    async function cargarClimaMarino() {
        const contenedor = document.getElementById('clima-marino-grid');

        try {
            // Coordenadas en Bahía de Todos Santos, Ensenada
            const lat = 31.8500;
            const lon = -116.6500;

            const respuesta = await fetch(`php/clima_openmeteo.php?lat=${lat}&lon=${lon}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!respuesta.ok) {
                throw new Error(`Error HTTP: ${respuesta.status}`);
            }

            const clima = await respuesta.json();

            if (!clima || !clima.exito) {
                throw new Error(clima.mensaje || 'Respuesta inválida del servidor.');
            }

            // Renderizar en el header superior
            renderizarClimaMarino(clima);
            renderizarClimaHeader(clima);

        } catch (error) {
            renderizarClimaHeaderError();
            console.error('Error Clima Marino:', error);
        }
    }

    // Función para renderizar las tarjetas de condiciones marinas (mantener para compatibilidad)
    function renderizarClimaMarino(clima) {
        const contenedor = document.getElementById('clima-marino-grid');
        if (!contenedor) return;

        contenedor.innerHTML = '';

        if (!clima || !clima.exito) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">No se encontraron datos marinos.</div>';
            return;
        }

        const olas = clima.olas ? clima.olas.valor : 0;
        const periodo = clima.periodo_oleaje ? clima.periodo_oleaje.valor : 0;
        const viento = clima.viento ? clima.viento.valor_knots : 0;
        const vientoDireccion = clima.viento ? clima.viento.direccion_texto : 'N/D';
        const agua = clima.temperatura_agua ? clima.temperatura_agua.valor : 0;
        const estado = clima.estado_mar ? clima.estado_mar : { texto: 'N/D', clase: '', emoji: '❓' };

        const tarjetas = [
            {
                icono: '🌊',
                titulo: 'ALTURA DE OLAS',
                valor: olas.toFixed(1),
                unidad: 'm',
                subtitulo: 'Olas significativas'
            },
            {
                icono: '⏱️',
                titulo: 'PERÍODO DE OLEAJE',
                valor: periodo.toFixed(1),
                unidad: 'seg',
                subtitulo: 'Entre crestas de olas'
            },
            {
                icono: '💨',
                titulo: 'VIENTO',
                valor: viento.toFixed(1),
                unidad: 'kt',
                subtitulo: vientoDireccion
            },
            {
                icono: '🌡️',
                titulo: 'TEMP. DEL AGUA',
                valor: agua.toFixed(1),
                unidad: '°C',
                subtitulo: 'Superficie del mar'
            },
            {
                icono: estado.emoji || '❓',
                titulo: 'ESTADO DEL MAR',
                valor: estado.texto || 'N/D',
                unidad: '',
                subtitulo: 'Condiciones de navegación',
                esEstado: true,
                claseEstado: estado.clase || ''
            }
        ];

        tarjetas.forEach(tarjeta => {
            const esValorTexto = tarjeta.esValorTexto || isNaN(parseFloat(tarjeta.valor));
            const valorHTML = esValorTexto
                ? `<div class="clima-valor">${escapeHtml(tarjeta.valor)}</div>`
                : `<div class="clima-valor">${parseFloat(tarjeta.valor).toFixed(1)}</div><div class="clima-unidad">${escapeHtml(tarjeta.unidad)}</div>`;

            const fila = document.createElement('div');
            fila.className = 'clima-card' + (tarjeta.esEstado ? ' estado-mar-card ' + tarjeta.claseEstado : '');
            fila.innerHTML = `
                <div class="clima-icono">${escapeHtml(tarjeta.icono)}</div>
                <div class="clima-titulo">${escapeHtml(tarjeta.titulo)}</div>
                ${valorHTML}
                <div class="clima-footer">${escapeHtml(tarjeta.subtitulo)}</div>
            `;
            contenedor.appendChild(fila);
        });
    }

    // Función para renderizar el clima en el header superior de cada pestaña
    function renderizarClimaHeader(clima) {
        if (!clima || !clima.exito) {
            renderizarClimaHeaderError();
            return;
        }

        const olas = clima.olas ? clima.olas.valor : 0;
        const viento = clima.viento ? clima.viento.valor_knots : 0;
        const agua = clima.temperatura_agua ? clima.temperatura_agua.valor : 0;
        const periodo = clima.periodo_oleaje ? clima.periodo_oleaje.valor : 0;
        const estado = clima.estado_mar ? clima.estado_mar : { texto: 'N/D', clase: '', emoji: '❓' };

        const elOlas = document.getElementById('clima-olas');
        const elViento = document.getElementById('clima-viento');
        const elAgua = document.getElementById('clima-agua');
        const elPeriodo = document.getElementById('clima-periodo');
        const elEstadoEmoji = document.getElementById('clima-estado-emoji');
        const elEstadoTexto = document.getElementById('clima-estado-texto');

        if (elOlas) elOlas.textContent = olas.toFixed(1) + ' m';
        if (elViento) elViento.textContent = viento.toFixed(1) + ' kt';
        if (elAgua) elAgua.textContent = agua.toFixed(1) + ' °C';
        if (elPeriodo) elPeriodo.textContent = periodo.toFixed(1) + ' seg';
        if (elEstadoEmoji) elEstadoEmoji.textContent = estado.emoji;
        if (elEstadoTexto) elEstadoTexto.textContent = estado.texto;

        // Aplicar color según el estado
        if (elEstadoTexto) {
            elEstadoTexto.style.color = estado.clase === 'peligro' ? '#7f1d1d' : estado.clase === 'agitado' ? '#92400e' : estado.clase === 'leve' ? '#6b5b0f' : '#065f46';
        }
    }

    function renderizarClimaHeaderError() {
        const elOlas = document.getElementById('clima-olas');
        const elViento = document.getElementById('clima-viento');
        const elAgua = document.getElementById('clima-agua');
        const elPeriodo = document.getElementById('clima-periodo');
        const elEstadoEmoji = document.getElementById('clima-estado-emoji');
        const elEstadoTexto = document.getElementById('clima-estado-texto');

        if (elOlas) elOlas.textContent = '-- m';
        if (elViento) elViento.textContent = '-- kt';
        if (elAgua) elAgua.textContent = '-- °C';
        if (elPeriodo) elPeriodo.textContent = '-- seg';
        if (elEstadoEmoji) elEstadoEmoji.textContent = '❓';
        if (elEstadoTexto) elEstadoTexto.textContent = '--';
    }

    // Función auxiliar para escapar HTML y prevenir XSS
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

     function aplicarPermisosPorRol(rol) {
        // 1. Si NO es admin (consultor o capitan), ocultar formularios y botones de edición/eliminación
        if (rol !== 'admin') {
            document.body.classList.add('solo-lectura');
        } else {
            cargarStats();
            cargarClimaMarino();
        }

        // 2. Si es capitan, ocultar pestañas que no le corresponden y abrir directo Embarcaciones
        if (rol === 'capitan') {
            document.body.classList.add('rol-capitan');
            ['dashboard', 'capitanes', 'grupos', 'capturas'].forEach(vista => {
                const nav = document.querySelector(`.nav-item[data-view="${vista}"]`);
                if (nav) nav.style.display = 'none';
            });

            // Cambiar a la vista de su embarcación por defecto
            cambiarVista('view-embarcaciones', 'Mi Embarcación', 'Información de tu navío y pasajeros asignados');
            cargarEmbarcaciones();
            cargarClimaMarino();
        }
    }
    aplicarPermisosPorRol(rolUsuario);

    const btnCerrarSesion = document.getElementById('btn-cerrar-sesion');
    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener('click', async function(e) {
            e.preventDefault();
            if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {
                await fetch('php/logout.php');
                sessionStorage.clear();
                localStorage.clear();
                window.location.replace('index.html');
            }
        });
    }
});
