import pool from '../config/db.js';

export const obtenerUsuariosAdminDB = async () => {
    const result = await pool.query(`
        SELECT id_usuario, codigo_alumno AS codigo, nombre_completo, carrera, id_rol, is_blocked, verificado 
        FROM usuarios 
        ORDER BY CASE WHEN id_rol = 3 THEN 0 ELSE 1 END, id_usuario ASC
    `);
    return result.rows;
};

export const cambiarBloqueoUsuarioDB = async (codigo, blocked) => {
    await pool.query(
        'UPDATE usuarios SET is_blocked = $1 WHERE codigo_alumno = $2',
        [blocked, codigo]
    );
};

export const cambiarRolRunnerDB = async (codigo, isRunner) => {
    const nuevoRol = isRunner ? 2 : 1;
    const bloqueadoRunner = !isRunner;

    await pool.query(
        `UPDATE usuarios 
         SET id_rol = $1, bloqueado_runner = $2 
         WHERE codigo_alumno = $3`,
        [nuevoRol, bloqueadoRunner, codigo]
    );
};

export const obtenerKpisAdminDB = async () => {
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

        const tiendaLider = await pool.query(`
        SELECT t.nombre
        FROM pedidos p
        JOIN detalle_pedido d ON d.id_pedido = p.id_pedido
        JOIN productos pr ON pr.id_producto = d.id_producto
        JOIN tiendas t ON t.id_tienda = pr.id_tienda
        WHERE p.estado <> 'Cancelado'
        GROUP BY t.nombre
        ORDER BY COUNT(DISTINCT p.id_pedido) DESC
        LIMIT 1
    `);

    return {
        pedidos: pedidosHoy.rows[0],
        usuarios: usuariosTotales.rows[0],
        topTienda: tiendaLider.rows[0]?.nombre || 'Sin pedidos aún'
    };
};

export const obtenerGraficosAdminDB = async () => {
    const [pedidos, propinas, tiendas] = await Promise.all([
        pool.query(`
            SELECT to_char(DATE(fecha_pedido), 'YYYY-MM-DD') AS fecha, COUNT(*)::int AS total
            FROM pedidos
            WHERE fecha_pedido >= CURRENT_DATE - INTERVAL '6 days'
            GROUP BY 1
            ORDER BY 1
        `),
        pool.query(`
            SELECT to_char(DATE(fecha_pedido), 'YYYY-MM-DD') AS fecha,
                   COALESCE(SUM(tarifa_entrega), 0)::float AS total
            FROM pedidos
            WHERE estado IN ('Entregado', 'Finalizado')
              AND fecha_pedido >= CURRENT_DATE - INTERVAL '6 days'
            GROUP BY 1
            ORDER BY 1
        `),
        pool.query(`
            SELECT t.nombre, COUNT(DISTINCT p.id_pedido)::int AS total
            FROM pedidos p
            JOIN detalle_pedido d ON d.id_pedido = p.id_pedido
            JOIN productos pr ON pr.id_producto = d.id_producto
            JOIN tiendas t ON t.id_tienda = pr.id_tienda
            WHERE p.fecha_pedido >= CURRENT_DATE - INTERVAL '6 days'
              AND p.estado <> 'Cancelado'
            GROUP BY t.nombre
            ORDER BY total DESC
            LIMIT 5
        `)
    ]);

    return {
        pedidos_7dias: pedidos.rows,
        propinas_7dias: propinas.rows,
        top_tiendas: tiendas.rows
    };
};