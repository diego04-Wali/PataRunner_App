import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import {
    guardarOtpPendienteDB, verificarOtpDB, buscarUsuarioPorIdentificadorDB,
    buscarPendientePorCorreoDB, actualizarOtpPendienteDB
} from '../models/usuarioModel.js';
import { validarNombreCompleto } from '../utils/validarNombre.js';

const ESPERA_REENVIO_SEG = 60;

// Siempre 6 dígitos (100000–999999), generado de forma segura
const generarOtp = () => crypto.randomInt(100000, 1000000).toString();

// Envía el código por Brevo y lanza error si Brevo lo rechaza
const enviarCorreoOtp = async (correo, nombre, otp) => {
    const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'accept': 'application/json',
            'api-key': process.env.BREVO_API_KEY,
            'content-type': 'application/json'
        },
        body: JSON.stringify({
            sender: { name: "PataRunner UTP", email: process.env.EMAIL_USER || "u23244283@utp.edu.pe" },
            to: [{ email: correo, name: nombre }],
            subject: "Tu código de verificación de PataRunner 🏃‍♂️",
            htmlContent: `
                <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; max-width: 500px; margin: auto;">
                    <h2 style="color: #2563eb; text-align: center;">PataRunner</h2>
                    <p>Hola <strong>${nombre}</strong>,</p>
                    <p>Ingresa el siguiente código de 6 dígitos para verificar tu cuenta:</p>
                    <div style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 6px; padding: 15px 0; text-align: center; background-color: #f3f4f6; border-radius: 6px; margin: 15px 0;">
                        ${otp}
                    </div>
                    <p style="color: #666; font-size: 12px; text-align: center;">Este código expira en 10 minutos. Si pediste uno nuevo, el anterior ya no funciona.</p>
                </div>`
        })
    });

    if (!respuesta.ok) {
        const detalle = await respuesta.text();
        throw new Error(`Brevo respondió ${respuesta.status}: ${detalle}`);
    }
};

export const registrarUsuario = async (req, res) => {
    try {
        const {
            codigoEstudiantil, codigo_estudiantil, codigoAlumno, codigo_alumno, codigo,
            nombres, apellidos, nombreCompleto, nombre_completo,
            carrera, email, correo, correo_personal,
            telefono, celular, password, contrasena, password_hash
        } = req.body;

        const finalCodigo = codigoEstudiantil || codigo_estudiantil || codigoAlumno || codigo_alumno || codigo;
        const finalEmail = (correo_personal || correo || email || '').trim();
        const finalTelefono = telefono || celular;
        const finalPassword = password || contrasena || password_hash;
        let finalNombre = nombre_completo || nombreCompleto || `${nombres || ''} ${apellidos || ''}`.trim();

        if (!finalCodigo || !finalEmail || !finalPassword) {
            return res.status(400).json({
                success: false,
                error: 'Faltan datos obligatorios (código, correo personal o contraseña).'
            });
        }

                // Formato del código: U + 8 dígitos
        if (!/^U\d{8}$/.test(String(finalCodigo).trim().toUpperCase())) {
            return res.status(400).json({
                success: false,
                error: 'El código de alumno debe empezar con U y tener 8 dígitos (ej: U21227585).'
            });
        }

        // Ahora sí se valida (antes quedaba dentro del if de arriba y nunca corría)
        const validacionNombre = validarNombreCompleto(finalNombre);
        if (!validacionNombre.ok) {
            return res.status(400).json({ success: false, error: validacionNombre.mensaje });
        }
        finalNombre = validacionNombre.valor;

                const existente = await buscarUsuarioPorIdentificadorDB(String(finalCodigo).trim().toLowerCase());
        if (existente && existente.verificado) {
            return res.status(409).json({
                success: false,
                error: 'Ese código de alumno ya tiene una cuenta. Inicia sesión.'
            });
        }

        const correoExistente = await buscarUsuarioPorIdentificadorDB(String(finalEmail).trim().toLowerCase());
        if (correoExistente && correoExistente.verificado) {
            return res.status(409).json({
                success: false,
                error: 'Ese correo ya está registrado. Inicia sesión.'
            });
        }

        if (finalTelefono) {
            const telefonoExistente = await buscarUsuarioPorIdentificadorDB(String(finalTelefono).trim());
            if (telefonoExistente && telefonoExistente.verificado) {
                return res.status(409).json({
                    success: false,
                    error: 'Ese número de teléfono ya está registrado.'
                });
            }
        }

        const otp = generarOtp();
        await guardarOtpPendienteDB(finalTelefono, otp, {
            finalCodigo, finalEmail, finalNombre, finalPassword, carrera
        });

        try {
            await enviarCorreoOtp(finalEmail, finalNombre, otp);
        } catch (err) {
            console.error('Error enviando correo por Brevo:', err.message);
            return res.status(502).json({
                success: false,
                error: 'No pudimos enviar el correo. Revisa que tu correo esté bien escrito e inténtalo de nuevo.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Código de verificación enviado a tu correo personal.',
            espera: ESPERA_REENVIO_SEG
        });

    } catch (error) {
        console.error('Error general en registro:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
};

export const reenviarOtp = async (req, res) => {
    try {
        const correo = (req.body.correo_personal || '').trim();
        if (!correo) return res.status(400).json({ success: false, error: 'Falta el correo del registro.' });

        const pendiente = await buscarPendientePorCorreoDB(correo);
        if (!pendiente) {
            return res.status(404).json({
                success: false,
                error: 'No encontramos un registro pendiente con este correo. Vuelve a llenar el formulario.'
            });
        }

        const espera = ESPERA_REENVIO_SEG - pendiente.segundos_desde_envio;
        if (espera > 0) {
            return res.status(429).json({
                success: false,
                error: `Espera ${espera} s para pedir otro código.`,
                espera
            });
        }

        const otp = generarOtp();
        await actualizarOtpPendienteDB(pendiente.id_pendiente, otp);

        try {
            await enviarCorreoOtp(pendiente.correo_personal, pendiente.nombre_completo, otp);
        } catch (err) {
            console.error('Error reenviando correo por Brevo:', err.message);
            return res.status(502).json({ success: false, error: 'No pudimos reenviar el correo. Inténtalo en un momento.' });
        }

        return res.status(200).json({
            success: true,
            message: 'Te enviamos un nuevo código.',
            espera: ESPERA_REENVIO_SEG
        });
    } catch (error) {
        console.error('Error al reenviar OTP:', error);
        return res.status(500).json({ success: false, error: 'Error interno al reenviar el código.' });
    }
};

export const verificarOtp = async (req, res) => {
    try {
        const { correo_personal, telefono, codigo } = req.body;
        if (!codigo) return res.status(400).json({ error: 'Ingresa el código OTP.' });

        const pendiente = await verificarOtpDB(correo_personal, telefono, codigo);
        if (!pendiente) return res.status(400).json({ error: 'Código incorrecto o expirado.' });

        return res.status(200).json({ success: true, message: 'Cuenta verificada correctamente.' });
    } catch (error) {
        console.error('Error al verificar OTP:', error);
        return res.status(500).json({ error: 'Error interno al validar el código.' });
    }
};

export const login = async (req, res) => {
    try {
        const { identificador, password } = req.body;
        if (!identificador) return res.status(400).json({ error: 'Ingresa tu código, correo personal o teléfono.' });

        const idLimpio = identificador.trim().toLowerCase();
        const usuario = await buscarUsuarioPorIdentificadorDB(idLimpio);

        if (!usuario) return res.status(404).json({ error: 'Usuario no registrado en PataRunner.' });
        if (usuario.is_blocked) return res.status(403).json({ error: 'Tu cuenta ha sido suspendida por un administrador.' });

        if (usuario.id_rol === 3 || idLimpio === 'admin01') {
            const ADMIN_PASSWORD_CORRECTA = process.env.ADMIN_PASSWORD;
            if (!ADMIN_PASSWORD_CORRECTA || !password || password !== ADMIN_PASSWORD_CORRECTA) {
                return res.status(401).json({ error: 'Contraseña de administrador incorrecta.' });
            }
        } else {
            if (!password || usuario.password_hash !== password) {
                return res.status(401).json({ error: 'Contraseña incorrecta.' });
            }
        }

        res.json({
            message: 'Acceso concedido',
            token: jwt.sign(
                { id_usuario: usuario.id_usuario, id_rol: usuario.id_rol },
                process.env.JWT_SECRET,
                { expiresIn: '7d' }
            ),
            usuario: {
                id_usuario: usuario.id_usuario,
                codigo_alumno: usuario.codigo_alumno,
                correo_personal: usuario.correo_personal,
                nombre_completo: usuario.nombre_completo,
                carrera: usuario.carrera,
                telefono: usuario.telefono,
                id_rol: usuario.id_rol,
                verificado: usuario.verificado,
                foto_perfil: usuario.foto_perfil
            }
        });
    } catch (error) {
        console.error("Error en POST /api/login:", error.message);
        res.status(500).json({ error: 'Error interno del servidor al iniciar sesión.' });
    }
};