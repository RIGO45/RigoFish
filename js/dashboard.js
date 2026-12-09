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

    function cerrarSidebarMovil() {
        if (sidebar) sidebar.classList.remove('open');
        if (sidebarOverlay) sidebarOverlay.classList.remove('active');
    }

    if (btnCerrarMenuMovil) {
        btnCerrarMenuMovil.addEventListener('click', cerrarSidebarMovil);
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

    // Variables globales de estado
    let clientesData = [];
    let capitanesData = [];
    let especiesData = [];
    let capturasData = [];
    let gruposData = [];
    let clienteSeleccionado = null;
    let clienteIdParaCaptura = null;
    let capitanEdicion = null;
    let embarcacionEdicion = null;
    const LIMITE_HOTEL = 120; // kg

    ['reg-telefono', 'modal-capitan-telefono'].forEach(idCampo => {
        const inputTel = document.getElementById(idCampo);
        if (inputTel) {
            inputTel.addEventListener('input', function() {
                // \D busca cualquier carácter que NO sea número (0-9) y lo borra
                // .slice(0, 10) corta el texto si intentan pegar más de 10 números
                this.value = this.value.replace(/\D/g, '').slice(0, 10);
            });
        }
    });

    // Función para cambiar de vista
    function cambiarVista(viewId, titulo, subtitulo) {
        views.forEach(view => view.classList.remove('active'));
        navItems.forEach(item => item.classList.remove('active'));

        const vistaSeleccionada = document.getElementById(viewId);
        if (vistaSeleccionada) {
            vistaSeleccionada.classList.add('active');
        }

        const navActivo = document.querySelector(`[data-view="${viewId.replace('view-', '')}"]`);
        if (navActivo) {
            navActivo.classList.add('active');
        }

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
                cambiarVista('view-clientes', 'Gestión de Clientes', 'Registro de huéspedes, grupos y control de peso acumulado');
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
                if (clienteIdParaCaptura) {
                    seleccionarClienteParaCaptura(clienteIdParaCaptura);
                }
                cargarClimaMarino();
            } else if (viewName === 'grupos') {
                cambiarVista('view-grupos', 'Gestión de Grupos', 'Control de grupos de huéspedes, fechas de llegada y salida');
                cargarGrupos();
                await inicializarFormularioGrupo();
                cargarClimaMarino();
            }
        });
    });

    // ==========================================
    // CLIENTES
    // ==========================================

    async function cargarClientes(terminoBusqueda = '') {
        const tbody = document.getElementById('tbody-clientes');
        const mensaje = document.getElementById('mensaje-clientes');

        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Cargando clientes...</td></tr>';
        mensaje.style.display = 'none';

        try {
            const query = terminoBusqueda ? `?buscar=${encodeURIComponent(terminoBusqueda)}` : '';
            const respuesta = await fetch(`php/clientes.php${query}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarClientes(datos.clientes);
                clientesData = datos.clientes;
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
            const porcentajeCaptura = Math.min(Math.round((pesoCaptura / LIMITE_HOTEL) * 100), 100);
            const barraWidth = porcentajeCaptura + '%';

            const clienteInactivo = cliente.estado === 0 || cliente.estado === '0';
            const filaClase = clienteInactivo ? 'cliente-inactivo' : '';

            const fila = document.createElement('tr');
            fila.className = filaClase;
            fila.innerHTML = `
                <td>
                    <span class="cliente-nombre">${escapeHtml(nombreCompleto)}</span>
                    <span class="cliente-contacto">${escapeHtml(telefono)}</span>
                </td>
                <td>
                    <div class="grupo-info">
                        <span class="grupo-badge">${escapeHtml(grupoInfo)}</span>
                        <span class="grupo-fechas">${escapeHtml(grupoFechas)}</span>
                    </div>
                </td>
                <td>
                    <div class="embarcacion-info">
                        <span class="embarcacion-nombre">${escapeHtml(embarcacion)}</span>
                        ${embarcacionMatricula ? `<span class="embarcacion-matricula">${escapeHtml(embarcacionMatricula)}</span>` : ''}
                    </div>
                </td>
                <td>
                    <div class="especie-favorita-info">
                        <span class="especie-favorita-badge">${escapeHtml(cliente.especie_favorita_nombre || 'Sin especificar')}</span>
                    </div>
                </td>
                <td>
                    <div class="captura-info">
                        <span class="captura-peso">${pesoCaptura} kg / ${LIMITE_HOTEL} kg</span>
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

        agregarListenersEditar();
        agregarListenersRegistrarCaptura();
        agregarListenersEliminar();
    }

    // Buscador de clientes conectado al filtro del backend (con debounce)
    const inputBuscar = document.getElementById('buscar-clientes');
    let timerBusquedaClientes = null;
    if (inputBuscar) {
        inputBuscar.addEventListener('input', function() {
            clearTimeout(timerBusquedaClientes);
            const termino = this.value.trim();
            timerBusquedaClientes = setTimeout(() => {
                cargarClientes(termino);
            }, 300);
        });
    }

    // ==========================================
    // FORMULARIO DE EDITAR / CREAR CLIENTE
    // ==========================================

    let modoEditar = false;
    let idClienteEditar = null;

    function modoEditarActivar(cliente) {
        modoEditar = true;
        idClienteEditar = cliente.id;

        document.getElementById('reg-nombres').value = cliente.nombres || '';
        document.getElementById('reg-apellido-p').value = cliente.apellido_p || '';
        document.getElementById('reg-apellido-m').value = cliente.apellido_m || '';
        document.getElementById('reg-telefono').value = cliente.telefono || '';
        document.getElementById('reg-id-grupo').value = cliente.id_grupo || '';

        const selectEstado = document.getElementById('reg-estado');
        if (selectEstado) {
            selectEstado.value = cliente.estado !== null && cliente.estado !== undefined
                ? cliente.estado.toString()
                : '1';
        }

        const selectEspecieFav = document.getElementById('reg-especie-favorita');
        if (selectEspecieFav) {
            selectEspecieFav.value = cliente.id_especie_favorita
                ? cliente.id_especie_favorita.toString()
                : '';
        }

        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Actualizar Cliente';
            btnRegistrar.classList.remove('btn-primary');
            btnRegistrar.classList.add('btn-secondary');
        }

        const form = document.querySelector('#view-clientes .capture-form');
        if (form) {
            form.style.display = 'block';
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function modoCrearActivar() {
        modoEditar = false;
        idClienteEditar = null;

        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Registrar Cliente';
            btnRegistrar.classList.remove('btn-secondary');
            btnRegistrar.classList.add('btn-primary');
        }

        const selectEspecieFav = document.getElementById('reg-especie-favorita');
        if (selectEspecieFav) {
            selectEspecieFav.value = '';
        }
    }

    function agregarListenersEditar() {
        const btnsEditar = document.querySelectorAll('.btn-editar');
        btnsEditar.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                if (clientesData && clientesData.length > 0) {
                    const cliente = clientesData.find(c => c.id == clienteId);
                    if (cliente) {
                        modoEditarActivar(cliente);
                    }
                }
            });
        });
    }

    function agregarListenersEliminar() {
        const btnsEliminar = document.querySelectorAll('.btn-eliminar');
        btnsEliminar.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                let nombreCliente = 'este cliente';
                if (clientesData && clientesData.length > 0) {
                    const cliente = clientesData.find(c => c.id == clienteId);
                    if (cliente) {
                        nombreCliente = `${cliente.nombres || ''} ${cliente.apellido_p || ''}`.trim();
                    }
                }

                if (!confirm(`¿Estás seguro de que deseas dar de baja al cliente "${nombreCliente}"?\n\nSi tiene capturas registradas, se desactivará (baja lógica) para conservar su historial.`)) {
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Procesando...';

                try {
                    const respuesta = await fetch('php/eliminar_cliente.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: parseInt(clienteId) })
                    });

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        alert(datos.mensaje || 'Operación completada correctamente.');
                        cargarClientes(inputBuscar ? inputBuscar.value.trim() : '');
                    } else {
                        alert(datos.mensaje || 'Error al procesar la baja del cliente.');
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

    // ==========================================
    // MODALES DE CAPITÁN Y PASAJEROS
    // ==========================================

    function abrirModalCapitan(capitan) {
        capitanEdicion = capitan;

        document.getElementById('modal-capitan-nombres').value = capitan.nombres || '';
        document.getElementById('modal-capitan-apellido-p').value = capitan.apellido_p || '';
        document.getElementById('modal-capitan-apellido-m').value = capitan.apellido_m || '';
        document.getElementById('modal-capitan-telefono').value = capitan.telefono || '';
        document.getElementById('modal-capitan-vencimiento-cartilla').value = capitan.vencimiento_cartilla || '';

        const msg = document.getElementById('mensaje-modal-capitan');
        msg.style.display = 'none';
        msg.textContent = '';

        const modal = document.getElementById('modal-capitan');
        if (modal) modal.classList.add('active');
    }

    function cerrarModalCapitan() {
        const modal = document.getElementById('modal-capitan');
        if (modal) modal.classList.remove('active');
        capitanEdicion = null;
    }

    function agregarListenersEditarCapitan() {
        const btns = document.querySelectorAll('.btn-editar-capitan');
        btns.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                if (capitanesData && capitanesData.length > 0) {
                    const capitan = capitanesData.find(c => c.id == id);
                    if (capitan) {
                        abrirModalCapitan(capitan);
                    }
                }
            });
        });
    }

    function agregarListenersRegistrarCaptura() {
        const btnsCaptura = document.querySelectorAll('.btn-registrar-captura');
        btnsCaptura.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const clienteId = this.getAttribute('data-id');

                clienteIdParaCaptura = parseInt(clienteId);

                cambiarVista('view-capturas', 'Control de Capturas', 'Registro de capturas por embarcación, pasajero y especie');
                cargarCapturas();
                await inicializarFormularioCaptura();
                if (clienteIdParaCaptura) {
                    seleccionarClienteParaCaptura(clienteIdParaCaptura);
                }
                cargarClimaMarino();
            });
        });
    }

    async function cargarClientesModalPasajeros(idEmbarcacionActual = null) {
        try {
            const respuesta = await fetch('php/capturas_clientes.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });
            const datos = await respuesta.json();

            if (datos.exito && datos.clientes) {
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
                    const valorActual = select.value;
                    select.innerHTML = '<option value="">-- Ninguno --</option>';
                    datos.clientes.forEach(c => {
                        const option = document.createElement('option');
                        option.value = c.id;
                        option.textContent = `${c.nombre_completo}`;
                        if (pasajerosOcupados.has(c.id)) {
                            option.disabled = true;
                            option.classList.add('cliente-ocupado');
                        }
                        select.appendChild(option);
                    });
                    if (valorActual) {
                        select.value = valorActual;
                    }
                });
            }
        } catch (error) {
            console.error('Error cargando clientes para modal:', error);
        }
    }

    function abrirModalPasajeros(embarcacion) {
        embarcacionEdicion = embarcacion;

        document.getElementById('modal-pasajero-1').value = embarcacion.id_pasajero || '';
        document.getElementById('modal-pasajero-2').value = embarcacion.id_pasajero2 || '';
        document.getElementById('modal-pasajero-3').value = embarcacion.id_pasajero3 || '';

        const msg = document.getElementById('mensaje-modal-pasajeros');
        msg.style.display = 'none';
        msg.textContent = '';

        const modal = document.getElementById('modal-pasajeros-embarcacion');
        if (modal) modal.classList.add('active');
    }

    function cerrarModalPasajeros() {
        const modal = document.getElementById('modal-pasajeros-embarcacion');
        if (modal) modal.classList.remove('active');
        embarcacionEdicion = null;
    }

    function agregarListenersEditarPasajeros() {
        const btns = document.querySelectorAll('.btn-editar-pasajeros');
        btns.forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');
                const p1 = this.getAttribute('data-p1') || null;
                const p2 = this.getAttribute('data-p2') || null;
                const p3 = this.getAttribute('data-p3') || null;

                await cargarClientesModalPasajeros(parseInt(id));

                abrirModalPasajeros({
                    id: parseInt(id),
                    id_pasajero: p1 ? parseInt(p1) : null,
                    id_pasajero2: p2 ? parseInt(p2) : null,
                    id_pasajero3: p3 ? parseInt(p3) : null
                });
            });
        });
    }

    const btnCerrarModal = document.getElementById('btn-cerrar-modal-pasajeros');
    const btnCancelarModal = document.getElementById('btn-cancelar-modal-pasajeros');
    const btnGuardarModal = document.getElementById('btn-guardar-modal-pasajeros');
    const modalOverlay = document.getElementById('modal-pasajeros-embarcacion');

    if (btnCerrarModal) btnCerrarModal.addEventListener('click', cerrarModalPasajeros);
    if (btnCancelarModal) btnCancelarModal.addEventListener('click', cerrarModalPasajeros);
    if (modalOverlay) {
        modalOverlay.addEventListener('click', function(e) {
            if (e.target === modalOverlay) cerrarModalPasajeros();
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

    const btnCerrarModalCapitan = document.getElementById('btn-cerrar-modal-capitan');
    const btnCancelarModalCapitan = document.getElementById('btn-cancelar-modal-capitan');
    const btnGuardarModalCapitan = document.getElementById('btn-guardar-modal-capitan');
    const modalOverlayCapitan = document.getElementById('modal-capitan');

    if (btnCerrarModalCapitan) btnCerrarModalCapitan.addEventListener('click', cerrarModalCapitan);
    if (btnCancelarModalCapitan) btnCancelarModalCapitan.addEventListener('click', cerrarModalCapitan);
    if (modalOverlayCapitan) {
        modalOverlayCapitan.addEventListener('click', function(e) {
            if (e.target === modalOverlayCapitan) cerrarModalCapitan();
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

            if (!/^\d{10}$/.test(telefono)) {
                mostrarMensajeModalCapitan('El teléfono debe tener exactamente 10 dígitos.', 'error');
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

    function mostrarMensajeModalCapitan(texto, tipo) {
        const mensaje = document.getElementById('mensaje-modal-capitan');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    function mostrarMensajeModalPasajeros(texto, tipo) {
        const mensaje = document.getElementById('mensaje-modal-pasajeros');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    function seleccionarClienteParaCaptura(idCliente) {
        const selectCliente = document.getElementById('select-cliente-captura');
        if (!selectCliente) return;

        if (selectCliente.options.length <= 1) {
            setTimeout(() => seleccionarClienteParaCaptura(idCliente), 100);
            return;
        }

        for (let i = 0; i < selectCliente.options.length; i++) {
            if (String(selectCliente.options[i].value) === String(idCliente)) {
                selectCliente.selectedIndex = i;
                selectCliente.dispatchEvent(new Event('change'));
                break;
            }
        }

        clienteIdParaCaptura = null;
    }

    // ==========================================
    // EMBARCACIONES
    // ==========================================

    async function cargarCapitanesData() {
        try {
            const fechaReferencia = new Date().toISOString().split('T')[0];
            const respuesta = await fetch(`php/capitanes.php?fecha_referencia=${fechaReferencia}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();
            if (datos.exito) {
                capitanesData = datos.capitanes;
            }
        } catch (error) {
            console.error('Error cargando capitanes para embarcaciones:', error);
        }
    }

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

    async function cargarEmbarcaciones() {
        const contenedor = document.getElementById('contenedor-embarcaciones');
        const badge = document.getElementById('badge-embarcaciones');

        contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">Cargando embarcaciones...</div>';

        try {
            await cargarCapitanesData();

            const respuesta = await fetch('php/embarcaciones.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarEmbarcaciones(datos.embarcaciones);
                if (badge) badge.textContent = datos.total;
            } else {
                contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error: ' + escapeHtml(datos.mensaje || 'No se pudieron cargar las embarcaciones') + '</div>';
            }
        } catch (error) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error de conexión con el servidor.</div>';
            console.error(error);
        }
    }

    function renderizarEmbarcaciones(embarcaciones) {
        const contenedor = document.getElementById('contenedor-embarcaciones');
        contenedor.innerHTML = '';

        if (!embarcaciones || embarcaciones.length === 0) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">No se encontraron embarcaciones registradas.</div>';
            return;
        }

        embarcaciones.forEach(emb => {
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

            const limitePesoTotal = emb.total_pasajeros * LIMITE_HOTEL;
            const pesoPorcentaje = limitePesoTotal > 0
                ? Math.min(Math.round((emb.peso_acumulado / limitePesoTotal) * 100), 100)
                : 0;
            const pesoClase = pesoPorcentaje >= 100 ? 'peligro' : pesoPorcentaje >= 80 ? 'alerta' : '';

            const estadoMapa = {
                'activa': 'Activo',
                'inactiva': 'Inactivo',
                'mantenimiento': 'Mantenimiento'
            };

            let estadoClase = 'estado-activo';
            if (emb.estado === 'mantenimiento') {
                estadoClase = 'estado-mantenimiento';
            } else if (emb.estado === 'inactiva') {
                estadoClase = 'estado-inactivo';
            }

            const estadoDisplay = estadoMapa[emb.estado] || 'Activo';
            const estadoParaEnviar = emb.estado;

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
                        <span class="tarjeta-matricula">${escapeHtml(emb.matricula || 'Sin matrícula')}</span>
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

        document.querySelectorAll('.select-estado').forEach(select => {
            select.addEventListener('change', async function() {
                const id = this.getAttribute('data-id');
                const nuevoEstado = this.value;

                try {
                    const respuesta = await fetch('php/actualizar_estado_embarcacion.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id, estado: nuevoEstado })
                    });

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        this.style.borderColor = '#22c55e';
                        setTimeout(() => { this.style.borderColor = ''; }, 1000);
                    } else {
                        alert('Error: ' + datos.mensaje);
                        cargarEmbarcaciones();
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    cargarEmbarcaciones();
                }
            });
        });

        document.querySelectorAll('.select-capitan').forEach(select => {
            select.addEventListener('change', async function() {
                const id = this.getAttribute('data-id');
                const idCapitan = this.value === '' ? null : parseInt(this.value);

                try {
                    const respuesta = await fetch('php/actualizar_capitan_embarcacion.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id, id_capitan: idCapitan })
                    });

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        this.style.borderColor = '#22c55e';
                        setTimeout(() => { this.style.borderColor = ''; }, 1000);
                    } else {
                        alert('Error: ' + datos.mensaje);
                        cargarEmbarcaciones();
                    }
                } catch (error) {
                    alert('Error de conexión con el servidor.');
                    console.error(error);
                    cargarEmbarcaciones();
                }
            });
        });

        agregarListenersEditarPasajeros();
    }

    // ==========================================
    // CAPITANES
    // ==========================================

    async function cargarCapitanes() {
        const tbody = document.getElementById('tbody-capitanes');
        const badge = document.getElementById('badge-capitanes');

        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Cargando capitanes...</td></tr>';

        const fechaReferencia = new Date().toISOString().split('T')[0];

        try {
            const respuesta = await fetch(`php/capitanes.php?fecha_referencia=${fechaReferencia}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarCapitanes(datos.capitanes);
                capitanesData = datos.capitanes;
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error: ' + escapeHtml(datos.mensaje || 'No se pudieron cargar los capitanes') + '</td></tr>';
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            console.error(error);
        }
    }

    function renderizarCapitanes(capitanes) {
        const tbody = document.getElementById('tbody-capitanes');
        tbody.innerHTML = '';

        if (!capitanes || capitanes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">No se encontraron capitanes registrados.</td></tr>';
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
                <td class="text-right">
                    <button class="btn-editar-capitan" data-id="${cap.id}">
                        <span class="btn-icon">✏️</span>
                        Editar
                    </button>
                </td>
            `;
            tbody.appendChild(fila);
        });

        agregarListenersEditarCapitan();
    }

    // ==========================================
    // GRUPOS
    // ==========================================

    let modoEditarGrupo = false;
    let idGrupoEditar = null;

    async function cargarGrupos() {
        const tbody = document.getElementById('tbody-grupos');
        const badge = document.getElementById('badge-grupos');
        const mensaje = document.getElementById('mensaje-grupos');

        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Cargando grupos...</td></tr>';
        if (mensaje) mensaje.style.display = 'none';

        try {
            const respuesta = await fetch('php/grupos.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarGrupos(datos.grupos);
                gruposData = datos.grupos;
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error: ' + escapeHtml(datos.mensaje || 'No se pudieron cargar los grupos') + '</td></tr>';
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

    function renderizarGrupos(grupos) {
        const tbody = document.getElementById('tbody-grupos');
        tbody.innerHTML = '';

        if (!grupos || grupos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">No se encontraron grupos registrados.</td></tr>';
            return;
        }

        grupos.forEach(grupo => {
            const fechaLlegada = grupo.fecha_llegada || '-';
            const fechaIda = grupo.fecha_ida || '-';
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

        agregarListenersEditarGrupo();
        agregarListenersEliminarGrupo();
    }

    function agregarListenersEditarGrupo() {
        document.querySelectorAll('.btn-editar-grupo').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                if (gruposData && gruposData.length > 0) {
                    const grupo = gruposData.find(g => g.id == id);
                    if (grupo) {
                        modoEditarGrupoActivar(grupo);
                    }
                }
            });
        });
    }

    function agregarListenersEliminarGrupo() {
        document.querySelectorAll('.btn-eliminar-grupo').forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const idNum = parseInt(this.getAttribute('data-id'));

                if (!idNum || idNum <= 0) {
                    alert('ID de grupo inválido. Intente recargar la página.');
                    return;
                }

                let infoGrupo = 'este grupo';
                if (gruposData && gruposData.length > 0) {
                    const grupo = gruposData.find(g => g.id == idNum);
                    if (grupo) {
                        infoGrupo = `Grupo #${grupo.id} (${grupo.cantidad} personas, ${grupo.fecha_llegada} → ${grupo.fecha_ida})`;
                    }
                }

                if (!confirm(`¿Estás seguro de que deseas eliminar ${infoGrupo}?

Esta acción no se puede deshacer.`)) {
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Eliminando...';

                try {
                    const respuesta = await fetch('php/eliminar_grupo.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: idNum })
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
                        alert('Grupo eliminado correctamente.');
                        cargarGrupos();
                    } else {
                        alert(datos.mensaje || 'Error al eliminar el grupo.');
                        btn.disabled = false;
                        btn.textContent = 'Eliminar';
                    }
                } catch (error) {
                    console.error('Error de conexión:', error);
                    alert('Error de conexión con el servidor.');
                    btn.disabled = false;
                    btn.textContent = 'Eliminar';
                }
            });
        });
    }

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

        const form = document.querySelector('#view-grupos .capture-form');
        if (form) {
            form.style.display = 'block';
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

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

    async function inicializarFormularioGrupo() {
        const btnRegistrar = document.getElementById('btn-registrar-grupo');
        const btnLimpiar = document.getElementById('btn-limpiar-grupo');

        if (!btnRegistrar) return;

        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        let enviando = false;

        const hoy = new Date().toISOString().split('T')[0];
        const manana = new Date(Date.now() + 86400000).toISOString().split('T')[0];
        const inputFechaLlegada = document.getElementById('grupo-fecha-llegada');
        const inputFechaIda = document.getElementById('grupo-fecha-ida');
        if (inputFechaLlegada && !inputFechaLlegada.value) inputFechaLlegada.value = hoy;
        if (inputFechaIda && !inputFechaIda.value) inputFechaIda.value = manana;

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
                    ? { id: idGrupoEditar, cantidad: parseInt(cantidad), fecha_llegada: fechaLlegada, fecha_ida: fechaIda }
                    : { cantidad: parseInt(cantidad), fecha_llegada: fechaLlegada, fecha_ida: fechaIda };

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

        btnLimpiarNuevo.addEventListener('click', function(e) {
            e.preventDefault();
            modoCrearGrupoActivar();
        });
    }

    function mostrarMensajeRegistroGrupo(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro-grupo');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // ==========================================
    // CAPTURAS
    // ==========================================

    const btnRefreshCapturas = document.getElementById('btn-refresh-capturas');
    if (btnRefreshCapturas) {
        btnRefreshCapturas.addEventListener('click', () => {
            cargarCapturas();
        });
    }

    async function cargarCapturas() {
        const tbody = document.getElementById('tbody-capturas');
        const badge = document.getElementById('badge-capturas');

        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">Cargando capturas...</td></tr>';

        try {
            const respuesta = await fetch('php/capturas.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarCapturas(datos.capturas);
                capturasData = datos.capturas;
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#991b1b;">Error: ' + escapeHtml(datos.mensaje || 'No se pudieron cargar las capturas') + '</td></tr>';
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            console.error(error);
        }
    }

    function renderizarCapturas(capturas) {
        const tbody = document.getElementById('tbody-capturas');
        tbody.innerHTML = '';

        if (!capturas || capturas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">No se encontraron capturas registradas.</td></tr>';
            return;
        }

        capturas.forEach(cap => {
            const fecha = cap.fecha || '-';
            const especie = cap.especie_nombre || 'Sin especificar';
            const peso = cap.peso_kg ? cap.peso_kg + ' kg' : '0 kg';
            const embarcacion = cap.embarcacion_info || 'Sin asignar';
            const pasajero = cap.pasajero_nombre_completo || 'Sin pasajero';
            const cantidad = cap.pescado_cantidad || 0;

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
                    <span class="cantidad-captura">${escapeHtml(String(cantidad))}</span>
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

        agregarListenersEditarCaptura();
        agregarListenersEliminarCaptura();
    }

    function agregarListenersEditarCaptura() {
        document.querySelectorAll('.btn-editar-captura').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                if (capturasData && capturasData.length > 0) {
                    const captura = capturasData.find(c => c.id == id);
                    if (captura) {
                        modoEditarCapturaActivar(captura);
                    }
                }
            });
        });
    }

    function agregarListenersEliminarCaptura() {
        document.querySelectorAll('.btn-eliminar-captura').forEach(btn => {
            btn.addEventListener('click', async function(e) {
                e.stopPropagation();
                const id = this.getAttribute('data-id');

                let infoCaptura = 'esta captura';
                if (capturasData && capturasData.length > 0) {
                    const captura = capturasData.find(c => c.id == id);
                    if (captura) {
                        infoCaptura = `${captura.especie_nombre || 'captura'} - ${captura.pasajero_nombre_completo || 'sin pasajero'} (${captura.fecha || 'sin fecha'})`;
                    }
                }

                if (!confirm(`¿Estás seguro de que deseas eliminar la captura "${infoCaptura}"?

Esta acción no se puede deshacer.`)) {
                    return;
                }

                btn.disabled = true;
                btn.textContent = 'Eliminando...';

                try {
                    const respuesta = await fetch('php/eliminar_captura.php', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: parseInt(id) })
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

    let modoEditarCaptura = false;
    let idCapturaEditar = null;

    function modoEditarCapturaActivar(captura) {
        modoEditarCaptura = true;
        idCapturaEditar = captura.id;

        const selectCliente = document.getElementById('select-cliente-captura');
        const selectEspecie = document.getElementById('select-especie-captura');
        const inputPeso = document.getElementById('input-peso-captura');
        const inputCantidad = document.getElementById('input-cantidad-captura');
        const inputFecha = document.getElementById('input-fecha-captura');

        if (selectCliente && captura.id_pasajero) {
            selectCliente.value = captura.id_pasajero;
            selectCliente.dispatchEvent(new Event('change'));
        }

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
                hint.textContent = 'Tel: - · Acumulado: 0 kg';
                hint.style.color = '#64748b';
            }
            if (pesoAcumSpan) {
                pesoAcumSpan.textContent = '0 kg';
                pesoAcumSpan.style.color = '#0f172a';
            }
        }

        if (selectEspecie && captura.id_especie) {
            selectEspecie.value = captura.id_especie;
        }

        if (inputPeso) inputPeso.value = captura.peso_kg || '';
        if (inputCantidad) inputCantidad.value = captura.pescado_cantidad || 1;
        if (inputFecha && captura.fecha) inputFecha.value = captura.fecha;

        const btnRegistrar = document.getElementById('btn-registrar-captura');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Actualizar Captura';
            btnRegistrar.classList.remove('btn-primary');
            btnRegistrar.classList.add('btn-secondary');
        }

        const form = document.querySelector('#view-capturas .capture-form');
        if (form) {
            form.style.display = 'block';
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function modoCrearCapturaActivar() {
        modoEditarCaptura = false;
        idCapturaEditar = null;
        clienteSeleccionado = null;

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
            inputFecha.value = new Date().toISOString().split('T')[0];
        }

        const hint = document.getElementById('cliente-info');
        if (hint) hint.textContent = '';

        const btnRegistrar = document.getElementById('btn-registrar-captura');
        if (btnRegistrar) {
            btnRegistrar.textContent = 'Registrar Captura';
            btnRegistrar.classList.remove('btn-secondary');
            btnRegistrar.classList.add('btn-primary');
        }

        document.getElementById('calculo-acumulado').textContent = '0 kg';
        document.getElementById('calculo-nueva').textContent = '0.0 kg';
        document.getElementById('calculo-total').textContent = '0 kg';
        document.getElementById('calculo-porcentaje').textContent = '0%';
        document.getElementById('progress-fill').style.width = '0%';
        document.getElementById('progress-fill').className = 'progress-fill';
        document.getElementById('mensaje-registro').style.display = 'none';
    }

    async function inicializarFormularioCaptura() {
        const selectCliente = document.getElementById('select-cliente-captura');
        const selectEspecie = document.getElementById('select-especie-captura');
        const inputPeso = document.getElementById('input-peso-captura');
        const inputCantidad = document.getElementById('input-cantidad-captura');
        const inputFecha = document.getElementById('input-fecha-captura');
        const btnRegistrar = document.getElementById('btn-registrar-captura');
        const btnLimpiar = document.getElementById('btn-limpiar-captura');

        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        let enviando = false;

        const hoy = new Date().toISOString().split('T')[0];
        inputFecha.value = hoy;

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

        btnRegistrarNuevo.addEventListener('click', async function(e) {
            e.preventDefault();
            if (enviando) return;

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
            if (cantidad < 1) {
                mostrarMensajeRegistro('Ingrese una cantidad válida mayor a 0.', 'error');
                return;
            }

            const fecha = inputFecha.value || hoy;

            enviando = true;
            btnRegistrarNuevo.disabled = true;
            btnRegistrarNuevo.textContent = modoEditarCaptura ? 'Actualizando...' : 'Registrando...';

            try {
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
                    return;
                }

                const datos = await resp.json();

                if (datos.exito) {
                    const msgExito = esEditar ? '¡Captura actualizada correctamente!' : '¡Captura registrada correctamente!';
                    mostrarMensajeRegistro(msgExito, 'exito');
                    modoCrearCapturaActivar();
                    cargarCapturas();
                } else {
                    mostrarMensajeRegistro(datos.mensaje || 'Error al guardar la captura.', 'error');
                }
            } catch (error) {
                mostrarMensajeRegistro('Error de conexión con el servidor.', 'error');
                console.error(error);
            } finally {
                enviando = false;
                btnRegistrarNuevo.disabled = false;
                btnRegistrarNuevo.textContent = modoEditarCaptura ? 'Actualizar Captura' : 'Registrar Captura';
            }
        });

        btnLimpiarNuevo.addEventListener('click', function(e) {
            e.preventDefault();
            modoCrearCapturaActivar();
        });
    }

    function actualizarCalculo() {
        const pesoAcumulado = clienteSeleccionado ? clienteSeleccionado.peso_acumulado : 0;
        const pesoNueva = parseFloat(document.getElementById('input-peso-captura').value) || 0;
        const nuevoTotal = pesoAcumulado + pesoNueva;
        const porcentaje = Math.min(Math.round((nuevoTotal / LIMITE_HOTEL) * 100), 100);

        document.getElementById('calculo-acumulado').textContent = `${pesoAcumulado} kg`;
        document.getElementById('calculo-nueva').textContent = `${pesoNueva.toFixed(1)} kg`;
        document.getElementById('calculo-total').textContent = `${nuevoTotal.toFixed(1)} kg`;
        document.getElementById('calculo-porcentaje').textContent = `${porcentaje}%`;

        const progressFill = document.getElementById('progress-fill');
        progressFill.style.width = `${porcentaje}%`;

        if (porcentaje >= 100) {
            progressFill.className = 'progress-fill peligro';
        } else if (porcentaje >= 80) {
            progressFill.className = 'progress-fill alerta';
        } else {
            progressFill.className = 'progress-fill';
        }
    }

    function mostrarMensajeRegistro(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    function mostrarMensajeRegistroCliente(texto, tipo) {
        const mensaje = document.getElementById('mensaje-registro-cliente');
        mensaje.textContent = texto;
        mensaje.className = `mensaje-registro ${tipo}`;
        mensaje.style.display = 'block';
    }

    // ==========================================
    // FORMULARIO DE REGISTRO DE CLIENTE
    // ==========================================

    async function inicializarFormularioCliente() {
        const btnRegistrar = document.getElementById('btn-registrar-cliente');
        const btnLimpiar = document.getElementById('btn-limpiar-cliente');
        const selectEspecieFav = document.getElementById('reg-especie-favorita');

        if (!btnRegistrar) return;

        const btnRegistrarNuevo = btnRegistrar.cloneNode(true);
        btnRegistrar.parentNode.replaceChild(btnRegistrarNuevo, btnRegistrar);
        const btnLimpiarNuevo = btnLimpiar.cloneNode(true);
        btnLimpiar.parentNode.replaceChild(btnLimpiarNuevo, btnLimpiar);

        let enviando = false;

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

            if (!/^\d{10}$/.test(telefono)) {
                mostrarMensajeRegistroCliente('El teléfono debe tener exactamente 10 dígitos.', 'error');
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
                        const textoError = await respuesta.text();
                        mostrarMensajeRegistroCliente(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        mostrarMensajeRegistroCliente('¡Cliente actualizado correctamente!', 'exito');
                        modoCrearActivar();
                        document.getElementById('reg-nombres').value = '';
                        document.getElementById('reg-apellido-p').value = '';
                        document.getElementById('reg-apellido-m').value = '';
                        document.getElementById('reg-telefono').value = '';
                        document.getElementById('reg-id-grupo').value = '';
                        document.getElementById('reg-estado').value = '1';
                        await cargarClientes();
                    } else {
                        mostrarMensajeRegistroCliente(datos.mensaje || 'Error al actualizar.', 'error');
                    }
                } else {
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
                        const textoError = await respuesta.text();
                        mostrarMensajeRegistroCliente(`Error del servidor (${respuesta.status}): ${textoError}`, 'error');
                        return;
                    }

                    const datos = await respuesta.json();

                    if (datos.exito) {
                        mostrarMensajeRegistroCliente('¡Cliente registrado correctamente!', 'exito');
                        document.getElementById('reg-nombres').value = '';
                        document.getElementById('reg-apellido-p').value = '';
                        document.getElementById('reg-apellido-m').value = '';
                        document.getElementById('reg-telefono').value = '';
                        document.getElementById('reg-id-grupo').value = '';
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

    async function cargarStats() {
        const contenedor = document.getElementById('stats-grid');
        contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">Cargando estadísticas...</div>';

        try {
            const respuesta = await fetch('php/dashboard_stats.php', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarStats(datos.stats);
            } else {
                contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error: ' + escapeHtml(datos.mensaje || 'No se pudieron cargar las estadísticas') + '</div>';
            }
        } catch (error) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#991b1b; padding:40px;">Error de conexión con el servidor.</div>';
            console.error(error);
        }
    }

    function renderizarStats(stats) {
        const contenedor = document.getElementById('stats-grid');
        contenedor.innerHTML = '';

        if (!stats) {
            contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">No se encontraron estadísticas.</div>';
            return;
        }

        const tarjetas = [
            {
                titulo: 'CAPTURAS HOY',
                icono: '🐟',
                valor: stats.capturas_hoy ? stats.capturas_hoy.valor : 0,
                unidad: stats.capturas_hoy ? stats.capturas_hoy.unidad : 'kg',
                subtitulo: stats.capturas_hoy ? stats.capturas_hoy.subtitulo : ''
            },
            {
                titulo: 'ACTIVAS',
                icono: '🚤',
                valor: stats.embarcaciones_mar ? stats.embarcaciones_mar.valor : 0,
                unidad: stats.embarcaciones_mar ? stats.embarcaciones_mar.unidad : 'barcos',
                subtitulo: stats.embarcaciones_mar ? stats.embarcaciones_mar.subtitulo : ''
            },
            {
                titulo: 'CLIENTES ACTIVOS',
                icono: '👥',
                valor: stats.clientes_activos ? stats.clientes_activos.valor : 0,
                unidad: stats.clientes_activos ? stats.clientes_activos.unidad : 'huéspedes',
                subtitulo: stats.clientes_activos ? stats.clientes_activos.subtitulo : ''
            },
            {
                titulo: 'PESO DEL MES',
                icono: '⚖️',
                valor: stats.peso_mes ? stats.peso_mes.valor : 0,
                unidad: stats.peso_mes ? stats.peso_mes.unidad : 'kg',
                subtitulo: stats.peso_mes ? stats.peso_mes.subtitulo : ''
            },
            {
                titulo: 'ESPECIE TOP',
                icono: '🏆',
                valor: stats.especie_top ? stats.especie_top.valor : 'N/A',
                unidad: stats.especie_top ? stats.especie_top.unidad : 'kg',
                subtitulo: stats.especie_top ? stats.especie_top.subtitulo : ''
            },
            {
                titulo: 'SALIDAS HOY',
                icono: '⛵',
                valor: stats.salidas_hoy ? stats.salidas_hoy.valor : 0,
                unidad: stats.salidas_hoy ? stats.salidas_hoy.unidad : 'embarcaciones',
                subtitulo: stats.salidas_hoy ? stats.salidas_hoy.subtitulo : ''
            },
            {
                titulo: 'CAPITANES LIBRES',
                icono: '🧑‍✈️',
                valor: stats.capitanes_disponibles ? stats.capitanes_disponibles.valor : 0,
                unidad: stats.capitanes_disponibles ? stats.capitanes_disponibles.unidad : 'capitanes',
                subtitulo: stats.capitanes_disponibles ? stats.capitanes_disponibles.subtitulo : ''
            },
            {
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
                : `<div class="stat-value">${parseFloat(tarjeta.valor).toLocaleString()}<span class="stat-unit"> ${escapeHtml(tarjeta.unidad)}</span></div>`;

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

    async function cargarClimaMarino() {
        try {
            const lat = 31.8500;
            const lon = -116.6500;

            const respuesta = await fetch(`php/clima_openmeteo.php?lat=${lat}&lon=${lon}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!respuesta.ok) {
                throw new Error(`Error HTTP: ${respuesta.status}`);
            }

            const clima = await respuesta.json();

            if (!clima || !clima.exito) {
                throw new Error(clima.mensaje || 'Respuesta inválida del servidor.');
            }

            renderizarClimaHeader(clima);
        } catch (error) {
            renderizarClimaHeaderError();
            console.error('Error Clima Marino:', error);
        }
    }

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
        if (elEstadoTexto) {
            elEstadoTexto.textContent = estado.texto;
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

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function aplicarPermisosPorRol(rol) {
        if (rol !== 'admin') {
            document.body.classList.add('solo-lectura');
        } else {
            cargarStats();
            cargarClimaMarino();
        }

        if (rol === 'capitan') {
            document.body.classList.add('rol-capitan');
            ['dashboard', 'capitanes', 'grupos', 'capturas'].forEach(vista => {
                const nav = document.querySelector(`.nav-item[data-view="${vista}"]`);
                if (nav) nav.style.display = 'none';
            });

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