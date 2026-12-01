// --- AUTO-LOGIN: RESTAURAR SESIÓN AL REFRESCAR ---
(function sincronizarSesionInmediata() {
    const tokenPersistente = localStorage.getItem('token');
    const usuarioPersistente = localStorage.getItem('usuario');

    if (tokenPersistente && usuarioPersistente) {
        sessionStorage.setItem('token', tokenPersistente);
        sessionStorage.setItem('usuario', usuarioPersistente);
        
        const userId = localStorage.getItem('userId');
        const isRunnerStatus = localStorage.getItem('isRunnerStatus');
        if (userId) sessionStorage.setItem('userId', userId);
        if (isRunnerStatus) sessionStorage.setItem('isRunnerStatus', isRunnerStatus);
    }
})();

// --- LÓGICA AL CARGAR EL DOM ---
document.addEventListener("DOMContentLoaded", () => {
    // 1. Restaurar sesión si existe
    restaurarSesionInterfaz();

    // 2. Configurar eventos de botones de inicio/registro y OTP
    configurarEventosAuth();

    // 3. Configurar navegabilidad automática entre las 6 cajas OTP
    configurarEntradaOTP();
});

// ==========================================
// 1. LÓGICA DE INICIO DE SESIÓN
// ==========================================
function configurarEventosAuth() {
    const loginBtn = document.getElementById("login-btn");
    if (loginBtn) {
        loginBtn.addEventListener("click", async () => {
            const identificador = document.getElementById("login-codigo").value.trim();
            const passwordInput = document.getElementById("login-password").value;

            if (!identificador || !passwordInput) {
                Swal.fire({
                    title: 'Campos incompletos',
                    text: 'Por favor, ingresa tu código de alumno, correo personal o teléfono y tu contraseña.',
                    icon: 'warning',
                    confirmButtonColor: '#2563eb'
                });
                return;
            }

            try {
                loginBtn.textContent = "Iniciando...";
                loginBtn.disabled = true;

                // Consulta directa a nuestro backend en Express/PostgreSQL
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ identificador, password: passwordInput })
                });

                const data = await response.json();

                if (response.ok) {
                    guardarSesion(data.token, data.usuario);
                    aplicarPermisosRol(data.usuario);
                } else {
                    Swal.fire({
                        title: 'Acceso denegado',
                        text: data.error || 'Ocurrió un error al ingresar.',
                        icon: 'error',
                        confirmButtonColor: '#2563eb'
                    });
                }

            } catch (error) {
                console.error("Error en el login:", error);
                Swal.fire({
                    title: 'Error de servidor',
                    text: 'No se pudo conectar con el servidor. Inténtalo más tarde.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb'
                });
            } finally {
                loginBtn.textContent = "Iniciar sesión";
                loginBtn.disabled = false;
            }
        });
    }

    // ==========================================
    // 2. LÓGICA DE REGISTRO (Paso 1: Datos + OTP a Correo Personal)
    // ==========================================
    const btnRegister = document.getElementById('btn-register');
    if (btnRegister) {
        btnRegister.addEventListener('click', async () => {
            const codigo = document.getElementById('register-codigo').value.trim().toUpperCase();
            const nombres = document.getElementById('register-nombres').value.trim();
            const apellidos = document.getElementById('register-apellidos').value.trim();
            const carrera = document.getElementById('register-carrera').value;
            const correoPersonal = document.getElementById('register-correo').value.trim();
            const telefono = document.getElementById('register-telefono').value.trim();
            const password = document.getElementById('register-password').value;
            const terms = document.getElementById('register-terms').checked;

            if (!codigo || !nombres || !apellidos || !carrera || !correoPersonal || !telefono || !password) {
                Swal.fire({ title: 'Atención', text: 'Por favor, completa todos los campos.', icon: 'warning' });
                return;
            }

            if (!terms) {
                Swal.fire({ title: 'Atención', text: 'Debes aceptar los términos y el uso de datos.', icon: 'warning' });
                return;
            }

            const regexTelefono = /^9\d{8}$/;
            if (!regexTelefono.test(telefono)) {
                Swal.fire({ title: 'Teléfono inválido', text: 'Ingresa un número de celular válido de 9 dígitos que empiece con 9.', icon: 'warning' });
                return;
            }

            const validacionNombre = window.validarNombreYApellido(nombres, apellidos);
            if (!validacionNombre.ok) {
                Swal.fire({ title: 'Revisa tu nombre', text: validacionNombre.mensaje, icon: 'warning', confirmButtonColor: '#2563eb', confirmButtonText: 'Entendido' });
                return;
            }

            const nombreCompleto = `${validacionNombre.nombres} ${validacionNombre.apellidos}`;

            try {
                btnRegister.textContent = "Enviando código a correo...";
                btnRegister.disabled = true;

                const respuesta = await fetch('/api/usuarios/registro', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        codigo_alumno: codigo,
                        nombre_completo: nombreCompleto,
                        carrera: carrera,
                        correo_personal: correoPersonal,
                        telefono: telefono,
                        password: password
                    })
                });

                const data = await respuesta.json();

                if (respuesta.ok) {
                    // Guardar correo y teléfono en memoria para la validación del modal
                    window.correoEnRegistro = correoPersonal;
                    window.telefonoEnRegistro = telefono;
                    
                    const phoneDisplay = document.getElementById('otp-display-phone');
                    if (phoneDisplay) phoneDisplay.textContent = correoPersonal;

                    // Mostrar modal OTP
                    const modalOTP = document.getElementById('modal-otp-whatsapp');
                    if (modalOTP) modalOTP.classList.remove('hidden');
                    limpiarCamposOTP();
                    iniciarCooldownReenvio(data.espera || 60);

                    Swal.fire({
                        title: '¡Código enviado!',
                        text: `Hemos enviado un código de 6 dígitos a tu correo personal (${correoPersonal}).`,
                        icon: 'success',
                        timer: 3000,
                        showConfirmButton: false
                    });
                } else {
                    Swal.fire({ title: 'Error', text: data.error || 'No se pudo enviar el código.', icon: 'error' });
                }

            } catch (error) {
                console.error("Error al registrar:", error);
                Swal.fire({ title: 'Error', text: 'Error de conexión con el servidor.', icon: 'error' });
            } finally {
                btnRegister.textContent = "Enviar código al correo";
                btnRegister.disabled = false;
            }
        });
    }

    // Botón de Confirmación OTP
    const btnConfirmOTP = document.getElementById('btn-confirm-otp');
    if (btnConfirmOTP) {
        btnConfirmOTP.addEventListener('click', async () => {
            let codigoIngresado = "";
            document.querySelectorAll('.otp-field').forEach(input => {
                codigoIngresado += input.value.trim();
            });

            if (codigoIngresado.length !== 6) {
                Swal.fire({ title: 'Código incompleto', text: 'Ingresa los 6 dígitos que recibiste en tu correo personal.', icon: 'warning' });
                return;
            }

            try {
                btnConfirmOTP.textContent = "Validando...";
                btnConfirmOTP.disabled = true;

                const response = await fetch('/api/usuarios/verificar-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        correo_personal: window.correoEnRegistro,
                        telefono: window.telefonoEnRegistro,
                        codigo: codigoIngresado
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    cerrarModalOTP();
                    
                    Swal.fire({
                        title: '¡Cuenta verificada!',
                        text: 'Tu registro ha sido exitoso. Ya puedes iniciar sesión en PataRunner.',
                        icon: 'success'
                    });

                    // Limpiar campos y alternar vistas
                    document.getElementById('register-form').classList.add('hidden');
                    document.getElementById('login-form').classList.remove('hidden');

                } else {
                    Swal.fire({ title: 'Error', text: data.error || 'Código incorrecto o expirado.', icon: 'error' });
                }

            } catch (error) {
                console.error("Error al validar OTP:", error);
                Swal.fire({ title: 'Error', text: 'Ocurrió un problema al validar el código.', icon: 'error' });
            } finally {
                btnConfirmOTP.textContent = "Validar y Crear Cuenta";
                btnConfirmOTP.disabled = false;
            }
        });

        // Botón "Reenviar código"
        const btnResend = document.getElementById('btn-resend-otp');
        if (btnResend) {
            btnResend.addEventListener('click', async () => {
                if (btnResend.disabled || !window.correoEnRegistro) return;

                btnResend.disabled = true;
                btnResend.textContent = 'Enviando...';

                try {
                    const respuesta = await fetch('/api/usuarios/reenviar-otp', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ correo_personal: window.correoEnRegistro })
                    });
                    const data = await respuesta.json();

                    if (respuesta.ok) {
                        limpiarCamposOTP();
                        iniciarCooldownReenvio(data.espera || 60);
                        Swal.fire({
                            toast: true, position: 'top', icon: 'success',
                            title: 'Nuevo código enviado a tu correo',
                            showConfirmButton: false, timer: 2200
                        });
                    } else if (respuesta.status === 429) {
                        iniciarCooldownReenvio(data.espera || 60);
                        Swal.fire({
                            toast: true, position: 'top', icon: 'info',
                            title: data.error, showConfirmButton: false, timer: 2200
                        });
                    } else {
                        habilitarReenvio();
                        Swal.fire({ title: 'No se pudo reenviar', text: data.error || 'Inténtalo de nuevo.', icon: 'error', confirmButtonColor: '#2563eb' });
                    }
                } catch (error) {
                    console.error('Error al reenviar OTP:', error);
                    habilitarReenvio();
                    Swal.fire({ title: 'Error de conexión', text: 'No se pudo conectar con el servidor.', icon: 'error', confirmButtonColor: '#2563eb' });
                }
            });
        }
    }
}

// ==========================================
// 3. CAJAS OTP: avanzar, retroceder, pegar y autocompletar
// ==========================================
function configurarEntradaOTP() {
    const campos = [...document.querySelectorAll('.otp-field')];

    const repartir = (digitos, desde) => {
        digitos.slice(0, campos.length - desde).split('').forEach((d, k) => {
            campos[desde + k].value = d;
        });
        campos[Math.min(desde + digitos.length, campos.length - 1)].focus();
    };

    campos.forEach((campo, i) => {
        campo.removeAttribute('maxlength');
        campo.setAttribute('inputmode', 'numeric');
        campo.setAttribute('autocomplete', i === 0 ? 'one-time-code' : 'off');

        campo.addEventListener('focus', () => campo.select());

        campo.addEventListener('input', () => {
            const digitos = campo.value.replace(/\D/g, '');
            if (digitos.length > 1) { repartir(digitos, i); return; }
            campo.value = digitos;
            if (digitos && i < campos.length - 1) campos[i + 1].focus();
        });

        campo.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !campo.value && i > 0) {
                e.preventDefault();
                campos[i - 1].value = '';
                campos[i - 1].focus();
            }
            if (e.key === 'Enter') document.getElementById('btn-confirm-otp')?.click();
        });

        campo.addEventListener('paste', (e) => {
            e.preventDefault();
            repartir((e.clipboardData.getData('text') || '').replace(/\D/g, ''), i);
        });
    });
}

function limpiarCamposOTP() {
    const campos = document.querySelectorAll('.otp-field');
    campos.forEach(c => c.value = '');
    if (campos[0]) setTimeout(() => campos[0].focus(), 50);
}

// ==========================================
// CUENTA REGRESIVA DEL BOTÓN "REENVIAR CÓDIGO"
// ==========================================
let temporizadorReenvio = null;

function iniciarCooldownReenvio(segundos) {
    const btn = document.getElementById('btn-resend-otp');
    if (!btn) return;
    clearInterval(temporizadorReenvio);

    let restante = segundos;
    const pintar = () => {
        btn.disabled = true;
        btn.textContent = `Reenviar en ${restante} s`;
        btn.classList.add('text-slate-400', 'cursor-not-allowed');
        btn.classList.remove('text-blue-600', 'hover:underline');
    };
    pintar();

    temporizadorReenvio = setInterval(() => {
        restante--;
        if (restante <= 0) habilitarReenvio();
        else pintar();
    }, 1000);
}

function habilitarReenvio() {
    clearInterval(temporizadorReenvio);
    const btn = document.getElementById('btn-resend-otp');
    if (!btn) return;
    btn.disabled = false;
    btn.textContent = 'Reenviar código';
    btn.classList.remove('text-slate-400', 'cursor-not-allowed');
    btn.classList.add('text-blue-600', 'hover:underline');
}

window.cerrarModalOTP = function() {
    const modalOTP = document.getElementById('modal-otp-whatsapp');
    if (modalOTP) modalOTP.classList.add('hidden');
    document.querySelectorAll('.otp-field').forEach(input => input.value = '');
    habilitarReenvio();
};

function guardarSesion(token, usuario) {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(usuario));
    localStorage.setItem('userId', usuario.id_usuario);
    localStorage.setItem('isRunnerStatus', usuario.id_rol === 2 ? 'true' : 'false');

    sessionStorage.setItem('token', token);
    sessionStorage.setItem('usuario', JSON.stringify(usuario));
    sessionStorage.setItem('userId', usuario.id_usuario);
    sessionStorage.setItem('isRunnerStatus', usuario.id_rol === 2 ? 'true' : 'false');
}

function aplicarPermisosRol(usuario) {
    const screenLogin = document.getElementById("screen-login");
    if (screenLogin) screenLogin.classList.add("hidden");

    const esEntornoLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);

    if (usuario && usuario.id_rol === 3) {
        if (!esEntornoLocal) {
            document.getElementById('tab-admin')?.remove();
            localStorage.clear();
            sessionStorage.clear();
            Swal.fire({
                title: 'Acceso restringido',
                text: 'El módulo de administración solo está habilitado en red local.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            }).then(() => location.reload());
            return;
        }

        const bottomNav = document.getElementById('bottom-nav-bar');
        if (bottomNav) bottomNav.classList.add('hidden');
        
        const topBar = document.getElementById('role-switcher-bar');
        if (topBar) topBar.classList.add('hidden');

        document.querySelectorAll('div[id^="tab-"]').forEach(tab => tab.classList.add('hidden'));

        const tabAdmin = document.getElementById('tab-admin');
        if (tabAdmin) {
            tabAdmin.classList.remove('hidden', 'pb-24');
            tabAdmin.classList.add('pb-6');
        }
        if (typeof cargarUsuariosAdmin === 'function') cargarUsuariosAdmin();

    } else {
        document.getElementById('tab-admin')?.remove();
        if (typeof window.aplicarEstadoRunner === 'function') window.aplicarEstadoRunner();
        if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
    }
}

function restaurarSesionInterfaz() {
    const usuarioGuardado = sessionStorage.getItem('usuario');
    const tokenGuardado = sessionStorage.getItem('token');

    if (usuarioGuardado && tokenGuardado) {
        try {
            const usuario = JSON.parse(usuarioGuardado);
            aplicarPermisosRol(usuario);
        } catch (e) {
            console.error("Error al restaurar sesión activa:", e);
        }
    }
}

window.iniciarCooldownReenvio = iniciarCooldownReenvio;