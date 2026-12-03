import express from 'express';
import cors from 'cors';
import pool from './db.js';
import cron from 'node-cron';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import jwt from 'jsonwebtoken';
import resenaRoutes from './routes/resenaRoutes.js';
import productoRoutes from './routes/productoRoutes.js';
import authRoutes from './routes/authRoutes.js';
import pedidoRoutes from './routes/pedidoRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { autenticar, soloRol, soloPropio } from './middleware/autenticar.js';
import { validarNombreCompleto } from './utils/validarNombre.js';
import { validarImagenConGemini } from './utils/validarImagenGemini.js';

if (!process.env.JWT_SECRET) {
    console.error('Falta la variable JWT_SECRET. El servidor no arranca sin ella.');
    process.exit(1);
}

const app = express();
const port = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ==========================================
// RUTAS PÚBLICAS DE AUTENTICACIÓN (SIN TOKEN)
// ==========================================
app.use('/api', authRoutes);

// ==========================================
// CANDADO DE SESIÓN PARA RUTAS PROTEGIDAS
// ==========================================
app.use('/api/pedidos', autenticar);
app.use('/api/chat', autenticar);
app.use('/api/reportes', autenticar);
app.use('/api/usuarios', autenticar);
app.use('/api/admin', autenticar, soloRol(3));
// ==========================================
// RUTAS REFACTORIZADAS MVC
// ==========================================
app.use('/api', resenaRoutes);
app.use('/api', productoRoutes);
app.use('/api', pedidoRoutes);
app.use('/api', adminRoutes);

// ==========================================
// CONFIGURACIÓN FIREBASE ADMIN SDK
// ==========================================
let serviceAccount = null;

try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT && process.env.FIREBASE_SERVICE_ACCOUNT.trim() !== '') {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        if (serviceAccount.private_key) {
            serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
        }
    } else if (fs.existsSync('./firebase-service-account.json')) {
        const fileData = fs.readFileSync('./firebase-service-account.json', 'utf8').trim();
        if (fileData) {
            serviceAccount = JSON.parse(fileData);
        }
    }
} catch (error) {
    console.warn("⚠️ Credenciales de Firebase omitidas (autenticación local activada).");
}

if (serviceAccount && getApps().length === 0) {
    initializeApp({
        credential: cert(serviceAccount)
    });
    console.log("🔥 Firebase Admin inicializado.");
}

// Ruta de prueba base
app.get('/', (req, res) => {
    res.send('Servidor de PataRunner (Firebase & Email Ready) funcionando correctamente 🚀');
});

// ==========================================
// RUTA: ACTIVAR MODO RUNNER
// ==========================================
app.put('/api/usuarios/activar-runner', async (req, res) => {
    try {
        const id_usuario = req.user.id_usuario;

        const result = await pool.query(
            `UPDATE usuarios 
             SET id_rol = 2, bloqueado_runner = false 
             WHERE id_usuario = $1 AND bloqueado_runner = false
             RETURNING id_usuario, id_rol, bloqueado_runner`,
            [id_usuario]
        );

        if (result.rowCount === 0) {
            return res.status(403).json({ error: 'Tu cuenta tiene restringido el rol de Runner o no existe.' });
        }

        res.status(200).json({ 
            success: true, 
            message: '¡Ahora eres un Runner oficial!',
            usuario: result.rows[0]
        });
    } catch (error) {
        console.error('Error al activar rol de runner:', error);
        res.status(500).json({ error: 'No se pudo actualizar el perfil en el servidor.' });
    }
});

// ==========================================
// RUTA: VERIFICAR ESTADO DEL USUARIO (ROL Y BLOQUEOS)
// ==========================================
app.get('/api/usuarios/estado/:id', soloPropio('id'), async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query(
            'SELECT id_usuario, id_rol, is_blocked, bloqueado_runner FROM usuarios WHERE id_usuario = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }

        const user = result.rows[0];
        res.status(200).json({
            id_usuario: user.id_usuario,
            id_rol: user.id_rol,
            blocked: user.is_blocked || false,
            bloqueado_runner: user.bloqueado_runner || false
        });
    } catch (error) {
        console.error('Error al consultar estado de usuario:', error);
        res.status(500).json({ error: 'Error del servidor al consultar estado.' });
    }
});

// ==========================================
// RUTA DE RECUPERACIÓN DE CONTRASEÑA CON ENLACE
// ==========================================
app.post('/api/auth/recuperar-password', async (req, res) => {
    try {
        const { correo } = req.body;

        if (!correo) {
            return res.status(400).json({ error: 'Debes proporcionar un correo o código.' });
        }

        const usuarioQuery = await pool.query(
            `SELECT id_usuario, nombre_completo, correo_personal FROM usuarios 
             WHERE LOWER(correo_personal) = LOWER($1) 
                OR LOWER(codigo_alumno) = LOWER($1)`,
            [correo.trim()]
        );

        if (usuarioQuery.rows.length === 0) {
            return res.status(404).json({ error: 'No se encontró una cuenta asociada a esos datos.' });
        }

        const usuario = usuarioQuery.rows[0];

        const tokenRecuperacion = jwt.sign(
            { id_usuario: usuario.id_usuario },
            process.env.JWT_SECRET,
            { expiresIn: '15m' }
        );

        res.status(200).json({
            success: true,
            mensaje: `Se ha enviado un enlace de recuperación a ${usuario.correo_personal}.`
        });

        const enlaceReset = `https://patarunnerapp-frontend.vercel.app/?token=${tokenRecuperacion}&reset=true`;

        fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json'
            },
            body: JSON.stringify({
                sender: { name: "PataRunner UTP", email: process.env.EMAIL_USER || "u23244283@utp.edu.pe" },
                to: [{ email: usuario.correo_personal, name: usuario.nombre_completo }],
                subject: "Restablece tu contraseña — PataRunner 🔒",
                htmlContent: `
                    <div style="font-family: Arial, sans-serif; padding: 25px; border: 1px solid #e0e0e0; border-radius: 12px; max-width: 500px; margin: auto;">
                        <h2 style="color: #2563eb; text-align: center;">PataRunner</h2>
                        <p>Hola <strong>${usuario.nombre_completo}</strong>,</p>
                        <p>Has solicitado restablecer tu contraseña. Haz clic en el siguiente botón para crear una nueva contraseña:</p>
                        <div style="text-align: center; margin: 25px 0;">
                            <a href="${enlaceReset}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Actualizar mi contraseña</a>
                        </div>
                        <p style="color: #666; font-size: 12px; text-align: center;">Este enlace expirará en 15 minutos. Si no solicitaste esto, puedes ignorar este correo.</p>
                    </div>
                `
            })
        }).catch(err => console.error("Error al enviar correo por Brevo:", err));

    } catch (error) {
        console.error("Error en recuperar-password:", error.message);
        res.status(500).json({ error: 'Error interno del servidor al procesar la solicitud.' });
    }
});

// ==========================================
// RUTA PARA GUARDAR LA NUEVA CONTRASEÑA
// ==========================================
app.post('/api/auth/actualizar-password-token', async (req, res) => {
    try {
        const { token, nuevaPassword } = req.body;

        if (!token || !nuevaPassword) {
            return res.status(400).json({ error: 'Faltan datos obligatorios.' });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (jwtError) {
            console.error("Error de verificación JWT:", jwtError.message);
            return res.status(400).json({ error: 'El enlace ha expirado o no es válido.' });
        }

        const id_usuario = decoded.id_usuario;

        const updateResult = await pool.query(
            'UPDATE usuarios SET password_hash = $1 WHERE id_usuario = $2',
            [nuevaPassword, id_usuario]
        );

        if (updateResult.rowCount === 0) {
            return res.status(404).json({ error: 'No se encontró el usuario asociado.' });
        }

        res.status(200).json({ success: true, mensaje: '¡Contraseña actualizada con éxito!' });

    } catch (error) {
        console.error("Error general al actualizar contraseña por token:", error.message);
        res.status(400).json({ error: 'El enlace es inválido o ha expirado.' });
    }
});

// --- RUTA: Historial de pedidos cliente ---
app.get('/api/pedidos/historial/:id_usuario', soloPropio('id_usuario'), async (req, res) => {
    try {
        const { id_usuario } = req.params;
        const query = `
            SELECT 
                p.id_pedido, p.estado, p.ubicacion_entrega, p.fecha_pedido, 
                p.id_runner, p.calificacion,
                u.nombre_completo AS runner_nombre,
                COALESCE(STRING_AGG(pr.nombre, ', '), p.descripcion_pedido) AS productos_resumen
            FROM pedidos p
            LEFT JOIN usuarios u ON p.id_runner = u.id_usuario
            LEFT JOIN detalle_pedido dp ON p.id_pedido = dp.id_pedido
            LEFT JOIN productos pr ON dp.id_producto = pr.id_producto
            WHERE p.id_cliente = $1
              AND p.estado IN ('Finalizado', 'Entregado', 'Cancelado')
              AND p.fecha_pedido >= CURRENT_DATE - INTERVAL '5 days'
            GROUP BY p.id_pedido, p.estado, p.ubicacion_entrega, p.fecha_pedido, p.id_runner, p.calificacion, u.nombre_completo, p.descripcion_pedido
            ORDER BY p.fecha_pedido DESC
        `;
        const result = await pool.query(query, [id_usuario]);
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al cargar el historial" });
    }
});

// --- RUTA: Registrar un Pedido completo (Soporte para "Otro" / Favor personalizado) ---
app.post('/api/pedidos', async (req, res) => {
  const id_cliente = req.user.id_usuario;
  const { 
    direccion_entrega, 
    ubicacion_entrega, 
    tarifa_entrega, 
    metodo_pago, 
    descripcion_pedido, 
    costo_aproximado, 
    total, 
    carrito 
  } = req.body;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const ubicacionFinal = ubicacion_entrega || direccion_entrega || 'No especificada';
    const tarifaFinal = tarifa_entrega || 0;
    const metodoPagoFinal = metodo_pago || 'Efectivo';
    const costoAproxFinal = costo_aproximado || total || 0;

    const resPedido = await client.query(
      `INSERT INTO pedidos (
        id_cliente, 
        ubicacion_entrega, 
        tarifa_entrega, 
        metodo_pago, 
        descripcion_pedido, 
        costo_aproximado, 
        estado, 
        fecha_pedido
      ) VALUES ($1, $2, $3, $4, $5, $6, 'Pendiente', NOW()) 
      RETURNING id_pedido`,
      [id_cliente, ubicacionFinal, tarifaFinal, metodoPagoFinal, descripcion_pedido || null, costoAproxFinal]
    );
    
    const idPedido = resPedido.rows[0].id_pedido;

    if (carrito && Array.isArray(carrito)) {
      for (const item of carrito) {
        const precioUnitario = item.precio_unitario || item.precio || 0;
        const subtotal = item.subtotal || (precioUnitario * item.cantidad);

        const isNumericId = !isNaN(parseInt(item.id_producto)) && isFinite(item.id_producto);

        if (isNumericId) {
          await client.query(
            `INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_unitario, subtotal) 
             VALUES ($1, $2, $3, $4, $5)`,
            [idPedido, parseInt(item.id_producto), item.cantidad, precioUnitario, subtotal]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ ok: true, id_pedido: idPedido, mensaje: 'Pedido registrado exitosamente' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al procesar el pedido:', error.message);
    res.status(500).json({ error: 'Error al registrar el pedido: ' + error.message });
  } finally {
    client.release();
  }
});

// --- RUTA: Aceptar o Entregar Pedido (con seguridad de token y validación de dueño) ---
app.put('/api/pedidos/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;
        const id_runner = req.user.id_usuario;

        if (!['En Camino', 'Entregado'].includes(estado)) {
            return res.status(400).json({ error: 'Estado no permitido.' });
        }

        const actual = await pool.query(
            "SELECT id_cliente, id_runner, estado FROM pedidos WHERE id_pedido = $1",
            [id]
        );
        if (actual.rows.length === 0) {
            return res.status(404).json({ error: 'El pedido no existe.' });
        }
        const pedido = actual.rows[0];

        if (estado === 'En Camino') {
            const quien = await pool.query(
                'SELECT id_rol, is_blocked, bloqueado_runner FROM usuarios WHERE id_usuario = $1',
                [id_runner]
            );
            const u = quien.rows[0];
            if (!u || u.id_rol !== 2 || u.is_blocked || u.bloqueado_runner) {
                return res.status(403).json({ error: 'Tu cuenta no puede aceptar pedidos.' });
            }
            if (String(pedido.id_cliente) === String(id_runner)) {
                return res.status(403).json({ error: 'No puedes aceptar tu propio pedido.' });
            }
            const tomado = await pool.query(
                `UPDATE pedidos SET id_runner = $1, estado = 'En Camino'
                 WHERE id_pedido = $2 AND estado = 'Pendiente' AND id_runner IS NULL`,
                [id_runner, id]
            );
            if (tomado.rowCount === 0) {
                return res.status(409).json({ error: 'Este pedido ya fue tomado por otro runner.' });
            }
        } else {
            if (String(pedido.id_runner) !== String(id_runner)) {
                return res.status(403).json({ error: 'Este pedido no está asignado a ti.' });
            }
            await pool.query("UPDATE pedidos SET estado = $1 WHERE id_pedido = $2", [estado, id]);
        }

        const pedidoConRunner = await pool.query(`
            SELECT p.*, u.nombre_completo AS nombre_runner, u.telefono AS telefono_runner
            FROM pedidos p
            LEFT JOIN usuarios u ON p.id_runner = u.id_usuario
            WHERE p.id_pedido = $1
        `, [id]);

        res.status(200).json({
            mensaje: '¡Estado del pedido actualizado exitosamente!',
            pedido: pedidoConRunner.rows[0]
        });
    } catch (error) {
        console.error("Error al actualizar pedido:", error.message);
        res.status(500).json({ error: 'Error al actualizar el pedido.' });
    }
});

// --- RUTA: Directorio de Tiendas ---
app.get('/api/tiendas', async (req, res) => {
    try {
        const directorioTiendas = await pool.query('SELECT nombre, ubicacion, logo FROM tiendas ORDER BY nombre ASC');
        res.status(200).json(directorioTiendas.rows);
    } catch (error) {
        console.error("Error al obtener las tiendas:", error.message);
        res.status(500).json({ error: 'Error al obtener el directorio de tiendas.' });
    }
});

// --- RUTA: Obtener pedidos Pendientes (excluyendo los propios del runner) ---
app.get('/api/pedidos', async (req, res) => {
    try {
        const pedidosPendientes = await pool.query(`
            SELECT 
                p.*,
                u.nombre_completo AS alumno_nombre,
                u.foto_perfil AS alumno_foto,
                MAX(t.nombre) as tienda, 
                COALESCE(
                    json_agg(
                        json_build_object(
                            'nombre_producto', pr.nombre,
                            'cantidad', dp.cantidad,
                            'subtotal', dp.subtotal,
                            'tienda', t.nombre
                        )
                    ) FILTER (WHERE pr.nombre IS NOT NULL), 
                    '[]'
                ) as productos
            FROM pedidos p
            LEFT JOIN usuarios u ON p.id_cliente = u.id_usuario
            LEFT JOIN detalle_pedido dp ON p.id_pedido = dp.id_pedido
            LEFT JOIN productos pr ON dp.id_producto = pr.id_producto
            LEFT JOIN tiendas t ON pr.id_tienda = t.id_tienda
            WHERE p.estado = 'Pendiente'
              AND p.id_cliente != $1
            GROUP BY p.id_pedido, u.nombre_completo, u.foto_perfil
            ORDER BY p.id_pedido DESC
        `, [req.user.id_usuario]);

        res.status(200).json(pedidosPendientes.rows);
    } catch (error) {
        console.error("Error al obtener los pedidos:", error.message);
        res.status(500).json({ error: 'Error al obtener los pedidos.' });
    }
});

// --- RUTA: Obtener pedidos de un Alumno específico ---
app.get('/api/pedidos/cliente/:id_cliente', soloPropio('id_cliente'), async (req, res) => {
    try {
        const { id_cliente } = req.params;
        const misPedidos = await pool.query(`
            SELECT p.*, 
                   u.nombre_completo AS nombre_runner,
                   u.foto_perfil AS runner_foto
            FROM pedidos p
            LEFT JOIN usuarios u ON p.id_runner = u.id_usuario
            WHERE p.id_cliente = $1
            ORDER BY p.id_pedido DESC
        `, [id_cliente]);
        
        res.status(200).json(misPedidos.rows);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ error: 'Error al obtener los pedidos del cliente.' });
    }
});

// --- RUTA: Obtener entregas en curso de un Runner ---
app.get('/api/pedidos/runner/:id_runner', soloPropio('id_runner'), async (req, res) => {
    try {
        const { id_runner } = req.params;
        const entregas = await pool.query(`
            SELECT p.*,
                   u.nombre_completo AS nombre_cliente,
                   u.foto_perfil     AS alumno_foto,
                   MAX(t.nombre)     AS tienda,
                   MAX(t.direccion)  AS tienda_direccion,
                   MAX(t.horario)    AS tienda_horario,
                   MAX(t.lat)        AS tienda_lat,
                   MAX(t.lng)        AS tienda_lng
            FROM pedidos p
            JOIN usuarios u            ON p.id_cliente  = u.id_usuario
            LEFT JOIN detalle_pedido dp ON p.id_pedido   = dp.id_pedido
            LEFT JOIN productos pr      ON dp.id_producto = pr.id_producto
            LEFT JOIN tiendas t         ON pr.id_tienda   = t.id_tienda
            WHERE p.id_runner = $1 AND p.estado = 'En Camino'
            GROUP BY p.id_pedido, u.nombre_completo, u.foto_perfil
            ORDER BY p.id_pedido DESC
        `, [id_runner]);

        res.status(200).json(entregas.rows);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ error: 'Error al obtener las entregas.' });
    }
});

// --- RUTA: Obtener historial de entregas completadas/canceladas de un Runner ---
app.get('/api/pedidos/historial-runner/:id_runner', soloPropio('id_runner'), async (req, res) => {
    try {
        const { id_runner } = req.params;
        const historial = await pool.query(`
            SELECT 
                p.id_pedido,
                p.estado,
                p.ubicacion_entrega,
                p.tarifa_entrega,
                p.fecha_pedido,
                p.descripcion_pedido,
                p.costo_aproximado,
                COALESCE(u.nombre_completo, 'Alumno') AS nombre_cliente,
                u.foto_perfil AS alumno_foto,
                COALESCE(
                    (
                        SELECT STRING_AGG(pr.nombre, ', ')
                        FROM detalle_pedido dp
                        JOIN productos pr ON dp.id_producto = pr.id_producto
                        WHERE dp.id_pedido = p.id_pedido
                    ),
                    p.descripcion_pedido,
                    'Entrega realizada'
                ) AS productos_resumen
            FROM pedidos p
            LEFT JOIN usuarios u ON p.id_cliente = u.id_usuario
            WHERE p.id_runner = $1 
              AND LOWER(TRIM(p.estado)) IN ('entregado', 'finalizado', 'cancelado')
            ORDER BY p.fecha_pedido DESC
        `, [id_runner]);
        
        res.status(200).json(historial.rows);
    } catch (error) {
        console.error("Error al obtener historial del runner:", error.message);
        res.status(500).json({ error: 'Error interno al consultar el historial del runner.' });
    }
});

// --- RUTA: Enviar un mensaje al chat ---
app.post('/api/chat', async (req, res) => {
    try {
        const { id_pedido, id_rol, mensaje } = req.body;
        const id_remitente = req.user.id_usuario;
        
        const nuevoMensaje = await pool.query(
            "INSERT INTO chat_pedido (id_pedido, id_remitente, id_rol, mensaje) VALUES ($1, $2, $3, $4) RETURNING *",
            [id_pedido, id_remitente, id_rol, mensaje]
        );
        
        res.status(201).json({ exito: true, chat: nuevoMensaje.rows[0] });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ error: 'Error al enviar el mensaje.' });
    }
});

// --- RUTA: Obtener los mensajes del chat ---
app.get('/api/chat/:id_pedido', async (req, res) => {
    try {
        const { id_pedido } = req.params;
        const historialChat = await pool.query(`
            SELECT c.*, u.nombre_completo AS nombre_remitente
            FROM chat_pedido c
            JOIN usuarios u ON c.id_remitente = u.id_usuario
            WHERE c.id_pedido = $1
            ORDER BY c.fecha_envio ASC
        `, [id_pedido]);
        
        res.status(200).json(historialChat.rows);
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ error: 'Error al obtener el chat.' });
    }
});

// --- RUTA: Calificar a un Runner ---
app.put('/api/pedidos/:id/calificar', async (req, res) => {
    const { id } = req.params;
    const { calificacion, id_runner } = req.body;

    try {
        await pool.query('UPDATE pedidos SET calificacion = $1 WHERE id_pedido = $2', [calificacion, id]);

        const resultPromedio = await pool.query(
            'SELECT AVG(calificacion) as promedio FROM pedidos WHERE id_runner = $1 AND calificacion IS NOT NULL',
            [id_runner]
        );
        
        const nuevoPromedio = parseFloat(resultPromedio.rows[0].promedio).toFixed(2);

        await pool.query('UPDATE usuarios SET calificacion_runner = $1 WHERE id_usuario = $2', [nuevoPromedio, id_runner]);

        res.status(200).json({ success: true, mensaje: '¡Calificación enviada!', nuevoPromedio });
    } catch (error) {
        console.error("Error al calificar:", error);
        res.status(500).json({ error: 'Error interno del servidor al calificar.' });
    }
});

// --- RUTA: Crear un Reporte / Incidencia (Cliente Ausente) ---
app.post('/api/reportes', async (req, res) => {
    const { id_pedido, motivo } = req.body;
    const id_usuario = req.user.id_usuario;
    try {
        const nuevoReporte = await pool.query(
            'INSERT INTO reportes (id_pedido, id_usuario_reporta, motivo) VALUES ($1, $2, $3) RETURNING *',
            [id_pedido || null, id_usuario, motivo]
        );

        if (motivo && motivo.toLowerCase().includes('ausente') && id_pedido) {
            await pool.query(
                `UPDATE usuarios 
                 SET is_blocked = true 
                 WHERE id_usuario = (SELECT id_cliente FROM pedidos WHERE id_pedido = $1)`,
                [id_pedido]
            );
        }

        res.status(201).json({ success: true, mensaje: 'Reporte enviado con éxito', reporte: nuevoReporte.rows[0] });
    } catch (error) {
        console.error("Error al registrar reporte:", error);
        res.status(500).json({ success: false, error: 'Error al enviar el reporte' });
    }
});

// --- TAREA PROGRAMADA: Limpieza de registros y OTPs expirados cada hora ---
cron.schedule('0 * * * *', async () => {
    try {
        const resOTP = await pool.query('DELETE FROM codigos_otp WHERE expira_en < NOW()');
        const resReg = await pool.query("DELETE FROM registros_pendientes WHERE expira_en < NOW() - INTERVAL '24 hours'");
        
        if (resOTP.rowCount > 0 || resReg.rowCount > 0) {
            console.log(`🧹 Limpieza automática: ${resOTP.rowCount} OTPs y ${resReg.rowCount} registros expirados eliminados.`);
        }
    } catch (error) {
        console.error("Error en limpieza automática:", error);
    }
});

// ==========================================
// RUTAS DEL PANEL DE ADMINISTRACIÓN
// ==========================================

app.get('/api/admin/usuarios', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id_usuario, codigo_alumno AS codigo, nombre_completo, carrera, id_rol, is_blocked, verificado 
            FROM usuarios 
            ORDER BY CASE WHEN id_rol = 3 THEN 0 ELSE 1 END, id_usuario ASC
        `);

        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Error al obtener usuarios en admin:", error);
        res.status(500).json({ error: 'Error al consultar la base de datos.' });
    }
});

app.patch('/api/admin/usuarios/:codigo/bloquear', async (req, res) => {
    try {
        const { codigo } = req.params;
        const { blocked } = req.body;

        await pool.query(
            'UPDATE usuarios SET is_blocked = $1 WHERE codigo_alumno = $2',
            [blocked, codigo]
        );

        res.status(200).json({ 
            success: true, 
            message: `Usuario ${blocked ? 'bloqueado' : 'desbloqueado'} con éxito.` 
        });
    } catch (error) {
        console.error("Error al cambiar estado de bloqueo:", error.message);
        res.status(500).json({ error: 'No se pudo actualizar el estado de bloqueo.' });
    }
});

app.patch('/api/admin/usuarios/:codigo/runner', async (req, res) => {
    try {
        const { codigo } = req.params;
        const { isRunner } = req.body;
        const nuevoRol = isRunner ? 2 : 1;
        const bloqueadoRunner = !isRunner; 

        await pool.query(
            `UPDATE usuarios 
             SET id_rol = $1, bloqueado_runner = $2 
             WHERE codigo_alumno = $3`,
            [nuevoRol, bloqueadoRunner, codigo]
        );

        res.status(200).json({ 
            success: true, 
            message: isRunner 
                ? 'Rol actualizado a Runner correctamente.' 
                : 'Se le quitó el rol de Runner y se le restringieron futuras postulaciones.' 
        });
    } catch (error) {
        console.error("Error al actualizar rol de runner:", error.message);
        res.status(500).json({ error: 'No se pudo actualizar el rol.' });
    }
});

app.delete('/api/admin/usuarios/:codigo', async (req, res) => {
    const client = await pool.connect();
    try {
        const { codigo } = req.params;

        const userResult = await client.query('SELECT id_usuario FROM usuarios WHERE codigo_alumno = $1', [codigo]);

        if (userResult.rows.length === 0) {
            client.release();
            return res.status(404).json({ success: false, error: 'Usuario no encontrado.' });
        }

        const idUsuario = userResult.rows[0].id_usuario;

        await client.query('BEGIN');
        await client.query('DELETE FROM fotos_usuario WHERE id_usuario = $1', [idUsuario]);
        await client.query('DELETE FROM resenas_app WHERE id_usuario = $1', [idUsuario]);
        await client.query('DELETE FROM reportes WHERE id_usuario_reporta = $1', [idUsuario]);
        await client.query('DELETE FROM chat_pedido WHERE id_remitente = $1', [idUsuario]);
        await client.query(`
            DELETE FROM detalle_pedido 
            WHERE id_pedido IN (
                SELECT id_pedido FROM pedidos WHERE id_cliente = $1 OR id_runner = $1
            )
        `, [idUsuario]);
        await client.query(`
            DELETE FROM reportes 
            WHERE id_pedido IN (
                SELECT id_pedido FROM pedidos WHERE id_cliente = $1 OR id_runner = $1
            )
        `, [idUsuario]);
        await client.query(`
            DELETE FROM chat_pedido 
            WHERE id_pedido IN (
                SELECT id_pedido FROM pedidos WHERE id_cliente = $1 OR id_runner = $1
            )
        `, [idUsuario]);
        await client.query('DELETE FROM pedidos WHERE id_cliente = $1 OR id_runner = $1', [idUsuario]);
        await client.query('DELETE FROM usuarios WHERE id_usuario = $1', [idUsuario]);

        await client.query('COMMIT');
        client.release();

        res.status(200).json({ 
            success: true, 
            message: `Usuario ${codigo} y todos sus registros asociados han sido eliminados de la base de datos.` 
        });
    } catch (error) {
        await client.query('ROLLBACK');
        client.release();
        console.error("Error al eliminar usuario en administración:", error);
        res.status(500).json({ success: false, error: 'No se pudo eliminar el usuario por restricciones en la base de datos.' });
    }
});

// ==========================================
// MÓDULO ADMIN: MONITOREO DE OPERACIONES
// ==========================================
app.get('/api/admin/pedidos', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                p.id_pedido,
                p.estado,
                p.ubicacion_entrega,
                p.tarifa_entrega,
                p.descripcion_pedido,
                p.costo_aproximado,
                p.fecha_pedido,
                u1.nombre_completo AS nombre_cliente,
                u2.nombre_completo AS nombre_runner,
                COALESCE(SUM(dp.subtotal), 0) AS total_catalogo
            FROM pedidos p
            LEFT JOIN usuarios u1 ON p.id_cliente = u1.id_usuario
            LEFT JOIN usuarios u2 ON p.id_runner = u2.id_usuario
            LEFT JOIN detalle_pedido dp ON p.id_pedido = dp.id_pedido
            GROUP BY p.id_pedido, u1.nombre_completo, u2.nombre_completo
            ORDER BY p.id_pedido DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Error en GET /api/admin/pedidos:", error.message);
        res.status(500).json({ error: 'Error al consultar operaciones.' });
    }
});

// ==========================================
// MÓDULO ADMIN: GESTIÓN DE REPORTES
// ==========================================
app.get('/api/admin/reportes', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                r.id_reporte,
                r.id_pedido,
                r.motivo,
                r.estado,
                r.fecha_creacion,
                u.codigo_alumno AS codigo_reportador,
                u.nombre_completo AS reportador
            FROM reportes r
            LEFT JOIN usuarios u ON r.id_usuario_reporta = u.id_usuario
            ORDER BY r.id_reporte DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Error en GET /api/admin/reportes:", error.message);
        res.status(500).json({ error: 'Error al obtener reportes.' });
    }
});

app.patch('/api/admin/reportes/:id/estado', async (req, res) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        await pool.query(
            'UPDATE reportes SET estado = $1 WHERE id_reporte = $2',
            [estado, id]
        );

        res.status(200).json({ success: true, message: `Reporte #${id} actualizado a ${estado}.` });
    } catch (error) {
        console.error("Error al actualizar estado del reporte:", error.message);
        res.status(500).json({ error: 'No se pudo actualizar el reporte.' });
    }
});

// ==========================================
// MÓDULO ADMIN: KPIS Y ESTADÍSTICAS
// ==========================================
app.get('/api/admin/kpis', async (req, res) => {
    try {
        const pedidosHoy = await pool.query(`
            SELECT 
                COUNT(*) AS total_hoy,
                COUNT(*) FILTER (WHERE estado = 'Entregado' OR estado = 'Finalizado') AS entregados_hoy,
                COUNT(*) FILTER (WHERE estado = 'Pendiente') AS pendientes_hoy,
                COUNT(*) FILTER (WHERE estado = 'En Camino') AS en_camino_hoy,
                COUNT(*) FILTER (WHERE estado = 'Cancelado') AS cancelados_hoy,
                COALESCE(SUM(tarifa_entrega) FILTER (WHERE estado = 'Entregado' OR estado = 'Finalizado'), 0) AS ganancias_runners_hoy
            FROM pedidos 
            WHERE DATE(fecha_pedido) = CURRENT_DATE
        `);

        const usuariosTotales = await pool.query(`
            SELECT 
                COUNT(*) FILTER (WHERE id_rol = 1) AS total_alumnos,
                COUNT(*) FILTER (WHERE id_rol = 2) AS total_runners
            FROM usuarios
        `);

        res.status(200).json({
            pedidos: pedidosHoy.rows[0],
            usuarios: usuariosTotales.rows[0],
            topTienda: 'Frago Gourmet'
        });
    } catch (error) {
        console.error("Error en GET /api/admin/kpis:", error.message);
        res.status(500).json({ error: 'Error al consultar métricas.' });
    }
});

// ==========================================
// MÓDULO ADMIN: EXPORTAR DATOS (Excel / PDF)
// ==========================================
const FECHA_LIMA = `(p.fecha_pedido::timestamptz AT TIME ZONE 'America/Lima')`;
const ENTREGADO = `p.estado IN ('Entregado','Finalizado')`;

function leerRango(req) {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    const { desde, hasta } = req.query;
    if (!re.test(desde || '') || !re.test(hasta || '') || desde > hasta) return null;
    return { desde, hasta };
}

app.get('/api/admin/exportar/pedidos', async (req, res) => {
    const rango = leerRango(req);
    if (!rango) return res.status(400).json({ error: 'Rango de fechas inválido.' });
    const estado = String(req.query.estado || 'todos');
    try {
        const result = await pool.query(`
            SELECT
                p.id_pedido,
                to_char(${FECHA_LIMA}, 'YYYY-MM-DD HH24:MI') AS fecha,
                p.estado,
                u1.nombre_completo AS cliente,
                u2.nombre_completo AS runner,
                COALESCE(string_agg(DISTINCT t.nombre, ', '), '-') AS tienda,
                COALESCE(string_agg(DISTINCT pr.nombre || ' x' || dp.cantidad, ', '), p.descripcion_pedido) AS detalle,
                p.ubicacion_entrega,
                COALESCE(SUM(dp.subtotal), 0) AS total_catalogo,
                p.tarifa_entrega,
                p.calificacion
            FROM pedidos p
            LEFT JOIN usuarios u1 ON p.id_cliente = u1.id_usuario
            LEFT JOIN usuarios u2 ON p.id_runner = u2.id_usuario
            LEFT JOIN detalle_pedido dp ON dp.id_pedido = p.id_pedido
            LEFT JOIN productos pr ON dp.id_producto = pr.id_producto
            LEFT JOIN tiendas t ON pr.id_tienda = t.id_tienda
            WHERE ${FECHA_LIMA}::date BETWEEN $1::date AND $2::date
              AND ($3::text = 'todos' OR p.estado = $3::text
                   OR ($3::text = 'Entregado' AND p.estado = 'Finalizado'))
            GROUP BY p.id_pedido, u1.nombre_completo, u2.nombre_completo
            ORDER BY p.id_pedido DESC
            LIMIT 5000
        `, [rango.desde, rango.hasta, estado]);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error en GET /api/admin/exportar/pedidos:', error.message);
        res.status(500).json({ error: 'No se pudo generar el reporte de pedidos.' });
    }
});

app.get('/api/admin/exportar/runners', async (req, res) => {
    const rango = leerRango(req);
    if (!rango) return res.status(400).json({ error: 'Rango de fechas inválido.' });
    try {
        const result = await pool.query(`
            SELECT
                u.codigo_alumno AS codigo,
                u.nombre_completo,
                u.carrera,
                COUNT(p.id_pedido)::int AS pedidos_tomados,
                COUNT(*) FILTER (WHERE ${ENTREGADO})::int AS entregados,
                COUNT(*) FILTER (WHERE p.estado = 'Cancelado')::int AS cancelados,
                COALESCE(SUM(p.tarifa_entrega) FILTER (WHERE ${ENTREGADO}), 0) AS ganancia,
                ROUND(AVG(p.calificacion), 2) AS calificacion_promedio
            FROM usuarios u
            JOIN pedidos p ON p.id_runner = u.id_usuario
            WHERE ${FECHA_LIMA}::date BETWEEN $1::date AND $2::date
            GROUP BY u.id_usuario, u.codigo_alumno, u.nombre_completo, u.carrera
            ORDER BY ganancia DESC
        `, [rango.desde, rango.hasta]);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error en GET /api/admin/exportar/runners:', error.message);
        res.status(500).json({ error: 'No se pudo generar el reporte de runners.' });
    }
});

app.get('/api/admin/exportar/resumen', async (req, res) => {
    const rango = leerRango(req);
    if (!rango) return res.status(400).json({ error: 'Rango de fechas inválido.' });
    const params = [rango.desde, rango.hasta];
    const filtro = `WHERE ${FECHA_LIMA}::date BETWEEN $1::date AND $2::date`;
    try {
        const [tot, ventas, prods, tiendas, hora] = await Promise.all([
            pool.query(`
                SELECT COUNT(*)::int AS total,
                    COUNT(*) FILTER (WHERE ${ENTREGADO})::int AS entregados,
                    COUNT(*) FILTER (WHERE p.estado = 'Cancelado')::int AS cancelados,
                    COUNT(*) FILTER (WHERE p.estado IN ('Pendiente','En Camino'))::int AS en_curso,
                    COALESCE(SUM(p.tarifa_entrega) FILTER (WHERE ${ENTREGADO}), 0) AS tarifas
                FROM pedidos p ${filtro}`, params),
            pool.query(`
                SELECT COALESCE(SUM(dp.subtotal), 0) AS ventas
                FROM detalle_pedido dp JOIN pedidos p ON dp.id_pedido = p.id_pedido
                ${filtro} AND ${ENTREGADO}`, params),
            pool.query(`
                SELECT pr.nombre, SUM(dp.cantidad)::int AS unidades
                FROM detalle_pedido dp
                JOIN pedidos p ON dp.id_pedido = p.id_pedido
                JOIN productos pr ON dp.id_producto = pr.id_producto
                ${filtro} AND p.estado <> 'Cancelado'
                GROUP BY pr.nombre ORDER BY unidades DESC LIMIT 5`, params),
            pool.query(`
                SELECT t.nombre, COUNT(DISTINCT p.id_pedido)::int AS pedidos,
                       COALESCE(SUM(dp.subtotal), 0) AS ventas
                FROM detalle_pedido dp
                JOIN pedidos p ON dp.id_pedido = p.id_pedido
                JOIN productos pr ON dp.id_producto = pr.id_producto
                JOIN tiendas t ON pr.id_tienda = t.id_tienda
                ${filtro} AND p.estado <> 'Cancelado'
                GROUP BY t.nombre ORDER BY pedidos DESC LIMIT 5`, params),
            pool.query(`
                SELECT EXTRACT(HOUR FROM ${FECHA_LIMA})::int AS hora, COUNT(*)::int AS pedidos
                FROM pedidos p ${filtro}
                GROUP BY 1 ORDER BY pedidos DESC, hora ASC LIMIT 1`, params)
        ]);

        res.status(200).json({
            ...tot.rows[0],
            ventas: ventas.rows[0].ventas,
            topProductos: prods.rows,
            topTiendas: tiendas.rows,
            horaPico: hora.rows[0] || null
        });
    } catch (error) {
        console.error('Error en GET /api/admin/exportar/resumen:', error.message);
        res.status(500).json({ error: 'No se pudo generar el resumen.' });
    }
});

// ==========================================
// MÓDULO ADMIN: TIENDAS Y CATÁLOGO
// ==========================================
app.get('/api/admin/tiendas', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM tiendas ORDER BY id_tienda ASC');
        res.status(200).json(result.rows);
    } catch (error) {
        console.error("Error en GET /api/admin/tiendas:", error.message);
        res.status(500).json({ error: 'Error al consultar tiendas.' });
    }
});

app.post('/api/admin/tiendas', async (req, res) => {
    try {
        const { nombre, ubicacion, logo } = req.body;

        if (!nombre || !ubicacion) {
            return res.status(400).json({ error: 'Nombre y ubicación son obligatorios.' });
        }
        if (!logo) {
            return res.status(400).json({ error: 'El logo de la tienda es obligatorio.' });
        }

        // 🛡️ VALIDACIÓN DE LOGO CON IA (Gemini)
        const validacion = await validarImagenConGemini(logo, { tipo: 'logo', tienda: nombre });
        if (!validacion.esValida) {
            return res.status(validacion.tecnico ? 503 : 400).json({ error: validacion.motivo });
        }

        await pool.query('INSERT INTO tiendas (nombre, ubicacion, logo) VALUES ($1, $2, $3)', [nombre, ubicacion, logo]);
        res.status(201).json({ success: true, message: 'Tienda registrada con éxito.' });
    } catch (error) {
        console.error("Error en POST /api/admin/tiendas:", error.message);
        res.status(500).json({ error: 'Error al guardar la tienda.' });
    }
});

app.patch('/api/admin/tiendas/:id/logo', async (req, res) => {
    try {
        const { id } = req.params;
        const { logo } = req.body;

        if (!logo) {
            return res.status(400).json({ error: 'El logo de la tienda es obligatorio.' });
        }

        const tiendaRes = await pool.query('SELECT nombre FROM tiendas WHERE id_tienda = $1', [id]);
        if (tiendaRes.rows.length === 0) {
            return res.status(404).json({ error: 'Tienda no encontrada.' });
        }

        // 🛡️ VALIDACIÓN DE LOGO CON IA (Gemini)
        const validacion = await validarImagenConGemini(logo, { tipo: 'logo', tienda: tiendaRes.rows[0].nombre });
        if (!validacion.esValida) {
            return res.status(validacion.tecnico ? 503 : 400).json({ error: validacion.motivo });
        }

        await pool.query('UPDATE tiendas SET logo = $1 WHERE id_tienda = $2', [logo, id]);
        res.status(200).json({ success: true, message: 'Logo de la tienda actualizado.' });
    } catch (error) {
        console.error('Error en PATCH /api/admin/tiendas/:id/logo:', error.message);
        res.status(500).json({ error: 'Error al actualizar el logo.' });
    }
});

app.patch('/api/admin/tiendas/:id/nombre', async (req, res) => {
    try {
        const { id } = req.params;
        const nombre = String(req.body.nombre ?? '').trim();

        if (!nombre) {
            return res.status(400).json({ error: 'El nombre no puede estar vacío.' });
        }
        if (nombre.length > 255) {
            return res.status(400).json({ error: 'El nombre es demasiado largo (máximo 255 caracteres).' });
        }

        // Evita dos tiendas con el mismo nombre (la app agrupa los productos por nombre de tienda)
        const repetida = await pool.query(
            'SELECT 1 FROM tiendas WHERE LOWER(nombre) = LOWER($1) AND id_tienda <> $2',
            [nombre, id]
        );
        if (repetida.rows.length > 0) {
            return res.status(409).json({ error: 'Ya existe una tienda con ese nombre.' });
        }

        const result = await pool.query('UPDATE tiendas SET nombre = $1 WHERE id_tienda = $2', [nombre, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Tienda no encontrada.' });
        }

        res.status(200).json({ success: true, message: 'Nombre de la tienda actualizado.' });
    } catch (error) {
        console.error('Error en PATCH /api/admin/tiendas/:id/nombre:', error.message);
        res.status(500).json({ error: 'Error al actualizar el nombre.' });
    }
});

app.delete('/api/admin/tiendas/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // No se borra una tienda que todavía tiene productos
        const productos = await pool.query('SELECT COUNT(*)::int AS total FROM productos WHERE id_tienda = $1', [id]);
        const total = productos.rows[0].total;
        if (total > 0) {
            return res.status(409).json({ error: `Esta tienda aún tiene ${total} producto(s). Elimínalos primero.` });
        }

        const result = await pool.query('DELETE FROM tiendas WHERE id_tienda = $1', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Tienda no encontrada.' });
        }

        res.status(200).json({ success: true, message: 'Tienda eliminada correctamente.' });
    } catch (error) {
        // 23503 = la base de datos impide borrar porque hay datos que dependen de esta tienda
        if (error.code === '23503') {
            return res.status(409).json({ error: 'No se puede eliminar: la tienda tiene datos asociados en el sistema.' });
        }
        console.error('Error en DELETE /api/admin/tiendas/:id:', error.message);
        res.status(500).json({ error: 'Error al eliminar la tienda.' });
    }
});

// ==========================================
// ACTUALIZAR PERFIL DE USUARIO
// ==========================================
app.put('/api/usuarios/perfil', async (req, res) => {
    try {
        const id_usuario = req.user.id_usuario;
        const nombre = req.body.nombre_completo || req.body.nombre;
        const carrera = req.body.carrera;

        if (!nombre || !carrera) {
            return res.status(400).json({ error: 'El nombre y la carrera son obligatorios.' });
        }

        const validacionNombre = validarNombreCompleto(nombre);
        if (!validacionNombre.ok) {
            return res.status(400).json({ error: validacionNombre.mensaje });
        }

        const result = await pool.query(
            `UPDATE usuarios 
             SET nombre_completo = $1, carrera = $2 
             WHERE id_usuario = $3 
             RETURNING id_usuario, nombre_completo, carrera, codigo_alumno`,
            [validacionNombre.valor, carrera, id_usuario]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado en la base de datos.' });
        }

        res.status(200).json({
            mensaje: 'Perfil actualizado correctamente.',
            usuario: result.rows[0]
        });
    } catch (error) {
        console.error("Error en PUT /api/usuarios/perfil:", error);
        res.status(500).json({ error: 'Error interno al actualizar el perfil.' });
    }
});

// ==========================================
// ACTUALIZAR FOTO DE PERFIL (BASE64)
// ==========================================
app.put('/api/usuarios/foto', async (req, res) => {
    try {
        const id_usuario = req.user.id_usuario;
        const { foto_perfil } = req.body;

        if (!foto_perfil) {
            return res.status(400).json({ error: 'No se envió ninguna imagen.' });
        }

        const result = await pool.query(
            `UPDATE usuarios 
             SET foto_perfil = $1 
             WHERE id_usuario = $2 
             RETURNING id_usuario, foto_perfil`,
            [foto_perfil, id_usuario]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado.' });
        }

        res.status(200).json({
            mensaje: 'Foto de perfil actualizada correctamente.',
            usuario: result.rows[0]
        });
    } catch (error) {
        console.error("Error en PUT /api/usuarios/foto:", error);
        res.status(500).json({ error: 'Error interno al guardar la foto de perfil.' });
    }
});

// ==========================================
// ANULAR / CANCELAR PEDIDO POR PARTE DEL RUNNER
// ==========================================
app.put('/api/pedidos/:id/anular', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE pedidos 
             SET estado = 'Cancelado' 
             WHERE id_pedido = $1 
             RETURNING id_pedido, estado`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Pedido no encontrado.' });
        }

        res.status(200).json({
            success: true,
            mensaje: 'El pedido fue cancelado y el cliente ha sido notificado.',
            pedido: result.rows[0]
        });
    } catch (error) {
        console.error("Error en PUT /api/pedidos/:id/anular:", error.message);
        res.status(500).json({ error: 'Error interno al anular la entrega.' });
    }
});

// ==========================================
// OPCIÓN 1: VOLVER A PEDIR (REPUBLICAR PEDIDO)
// ==========================================
app.put('/api/pedidos/:id/republicar', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query(
            `UPDATE pedidos 
             SET estado = 'Pendiente', id_runner = NULL 
             WHERE id_pedido = $1`,
            [id]
        );
        res.status(200).json({ success: true, mensaje: 'Pedido vuelto a publicar correctamente.' });
    } catch (error) {
        console.error("Error al republicar pedido:", error);
        res.status(500).json({ error: 'Error al volver a publicar el pedido.' });
    }
});

// ==========================================
// OPCIÓN 2: NO, GRACIAS (CANCELAR DEFINITIVAMENTE)
// ==========================================
app.put('/api/pedidos/:id/cancelar-definitivo', async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query(
            `UPDATE pedidos 
             SET estado = 'Cancelado' 
             WHERE id_pedido = $1`,
            [id]
        );
        res.status(200).json({ success: true, mensaje: 'Pedido cancelado definitivamente.' });
    } catch (error) {
        console.error("Error al cancelar pedido definitivamente:", error);
        res.status(500).json({ error: 'Error al cancelar el pedido.' });
    }
});

// ==========================================
// CANCELAR PEDIDO DIRECTAMENTE POR EL ALUMNO
// ==========================================
app.put('/api/pedidos/:id/cancelar', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE pedidos 
             SET estado = 'Cancelado' 
             WHERE id_pedido = $1 AND estado = 'Pendiente'
             RETURNING *`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(400).json({ 
                error: 'El pedido no se puede cancelar porque ya fue tomado por un Runner o no existe.' 
            });
        }

        res.status(200).json({ 
            success: true, 
            mensaje: 'Pedido cancelado con éxito por el alumno.' 
        });
    } catch (error) {
        console.error("Error al cancelar pedido por el alumno:", error);
        res.status(500).json({ error: 'Error al procesar la cancelación.' });
    }
});

// Iniciar servidor Node.js
const PORT = process.env.PORT || port || 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor PataRunner ejecutándose en el puerto ${PORT}`);
});