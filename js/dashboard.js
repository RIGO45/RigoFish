// Lógica del Dashboard Operativo
// Maneja la navegación entre vistas y la carga de datos desde la API REST

document.addEventListener('DOMContentLoaded', function() {
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');
    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');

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
        item.addEventListener('click', function(e) {
            e.preventDefault();

            const viewName = this.getAttribute('data-view');

            if (viewName === 'dashboard') {
                cambiarVista('view-dashboard', 'Dashboard Operativo', 'Resumen en tiempo real de huéspedes, flota y capturas');
            } else if (viewName === 'clientes') {
                cambiarVista('view-clientes', 'Gestión de Clientes', 'Registro de huéspedes, habitaciones y control de peso acumulado');
                cargarClientes();
            } else if (viewName === 'embarcaciones') {
                cambiarVista('view-embarcaciones', 'Gestión de Embarcaciones', 'Flota de embarcaciones, pasajeros asignados y estados');
                cargarEmbarcaciones();
            } else if (viewName === 'capitanes') {
                cambiarVista('view-capitanes', 'Capitanes y Tripulación', 'Control de matrículas federales y vigencia de Libreta de Mar');
                cargarCapitanes();
            } else if (viewName === 'capturas') {
                cambiarVista('view-capturas', 'Control de Capturas', 'Registro de capturas por embarcación, pasajero y especie');
                cargarCapturas();
            } else {
                // Para las demás vistas (capitanes, capturas) por ahora solo cambiamos el título
                const titulos = {
                    'capitanes': ['Capitanes', 'Personal de capitanes registrado'],
                    'capturas': ['Control de Capturas', 'Registro de capturas diarias']
                };
                const [t, s] = titulos[viewName] || [viewName, ''];
                cambiarVista(`view-${viewName}`, t, s);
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
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#64748b;">No se encontraron clientes registrados.</td></tr>';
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

            const fila = document.createElement('tr');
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
                        <button class="btn-registrar">
                            <span class="btn-icon">🎣</span>
                            Registrar Captura
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(fila);
        });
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
    // EMBARCACIONES
    // ==========================================

    // Función para cargar embarcaciones desde la API REST
    async function cargarEmbarcaciones() {
        const contenedor = document.getElementById('contenedor-embarcaciones');
        const badge = document.getElementById('badge-embarcaciones');

        // Mostrar estado de carga
        contenedor.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#64748b; padding:40px;">Cargando embarcaciones...</div>';

        try {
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
            const porcentaje = emb.capacidad_maxima > 0
                ? Math.round((emb.total_pasajeros / emb.capacidad_maxima) * 100)
                : 0;
            const barraWidth = porcentaje + '%';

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
                    <div class="tripulacion-section">
                        <span class="tripulacion-titulo">TRIPULACIÓN TURÍSTICA</span>
                        <div class="pasajeros-lista">
                            ${pasajerosHTML}
                        </div>
                    </div>
                    <div class="cambio-estado">
                        <span class="cambio-estado-label">Cambiar estado:</span>
                        <select class="select-estado" data-id="${emb.id}" data-estado-actual="${estadoParaEnviar}">
                            <option value="activa" ${estadoParaEnviar === 'activa' ? 'selected' : ''}>Activo</option>
                            <option value="inactiva" ${estadoParaEnviar === 'inactiva' ? 'selected' : ''}>Inactivo</option>
                            <option value="mantenimiento" ${estadoParaEnviar === 'mantenimiento' ? 'selected' : ''}>Mantenimiento</option>
                        </select>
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

        try {
            const respuesta = await fetch('php/capitanes.php', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            const datos = await respuesta.json();

            if (datos.exito) {
                renderizarCapitanes(datos.capitanes);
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
            `;
            tbody.appendChild(fila);
        });
    }

    // ==========================================
    // CAPTURAS
    // ==========================================

    // Función para cargar capturas desde la API REST
    async function cargarCapturas() {
        const tbody = document.getElementById('tbody-capturas');
        const badge = document.getElementById('badge-capturas');

        // Mostrar estado de carga
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Cargando capturas...</td></tr>';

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
                // Actualizar el badge con el total real
                if (badge) badge.textContent = datos.total;
            } else {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error: ' + (datos.mensaje || 'No se pudieron cargar las capturas') + '</td></tr>';
            }
        } catch (error) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#991b1b;">Error de conexión con el servidor.</td></tr>';
            console.error(error);
        }
    }

    // Función para renderizar la lista de capturas en la tabla
    function renderizarCapturas(capturas) {
        const tbody = document.getElementById('tbody-capturas');
        tbody.innerHTML = '';

        if (!capturas || capturas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">No se encontraron capturas registradas.</td></tr>';
            return;
        }

        capturas.forEach(cap => {
            const fecha = cap.fecha ? cap.fecha : '-';
            const especie = cap.especie_nombre || 'Sin especificar';
            const peso = cap.peso_kg ? cap.peso_kg + ' kg' : '0 kg';
            const embarcacion = cap.embarcacion_info || 'Sin asignar';
            const pasajero = cap.pasajero_nombre_completo || 'Sin pasajero';
            const capitan = cap.capitan_nombre_completo || 'Sin capitán';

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
                    <span class="capitan-captura">${escapeHtml(capitan)}</span>
                </td>
            `;
            tbody.appendChild(fila);
        });
    }

    // Función auxiliar para escapar HTML y prevenir XSS
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
