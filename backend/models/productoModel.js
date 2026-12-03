import pool from '../config/db.js';

export const obtenerProductosDB = async () => {
       const query = `
        SELECT p.*, t.nombre AS nombre_tienda, t.ubicacion AS ubicacion_tienda,
               t.tipo AS tipo_tienda, t.direccion AS direccion_tienda,
               t.lat AS lat_tienda, t.lng AS lng_tienda, t.horario AS horario_tienda, t.logo AS logo_tienda
        FROM productos p
        LEFT JOIN tiendas t ON p.id_tienda = t.id_tienda
        WHERE p.disponible = true 
        ORDER BY p.id_producto ASC`;
    const result = await pool.query(query);
    return result.rows;
};

export const crearProductoDB = async (productoData) => {
    const { id_tienda, nombre, precio, categoria, subcategoria, descripcion, imagen, stock } = productoData;
    const query = `
        INSERT INTO productos (id_tienda, nombre, precio, categoria, subcategoria, descripcion, imagen, stock, disponible) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
        RETURNING *`;
    const values = [id_tienda, nombre, precio, categoria || 'Snacks', subcategoria || 'General', descripcion || '', imagen || 'placeholder.jpg', stock || 10];
    const result = await pool.query(query, values);
    return result.rows[0];
};

export const actualizarStockDB = async (id_producto, stock) => {
    await pool.query('UPDATE productos SET stock = $1 WHERE id_producto = $2', [stock, id_producto]);
};

export const eliminarProductoDB = async (id_producto) => {
    await pool.query('DELETE FROM productos WHERE id_producto = $1', [id_producto]);
};

export const obtenerProductosTopDB = async (limite = 6) => {
    const top = await pool.query(`
        SELECT pr.id_producto, pr.nombre, pr.descripcion, pr.precio, pr.imagen, pr.stock,
               t.id_tienda, t.nombre AS tienda, t.ubicacion, pr.categoria, t.tipo AS tipo_tienda,
               SUM(d.cantidad)::int AS vendidos
        FROM detalle_pedido d
        JOIN pedidos p   ON p.id_pedido = d.id_pedido
        JOIN productos pr ON pr.id_producto = d.id_producto
        JOIN tiendas t   ON t.id_tienda = pr.id_tienda
        WHERE p.estado IN ('Entregado', 'Finalizado')
          AND p.fecha_pedido >= CURRENT_DATE - INTERVAL '30 days'
          AND pr.disponible = true
          AND pr.stock > 0
          AND t.tipo = 'campus'
        GROUP BY pr.id_producto, t.id_tienda
        ORDER BY vendidos DESC
        LIMIT $1
    `, [limite]);

    // Si hay pocas ventas aún, se completa con los marcados como destacado
    if (top.rows.length >= limite) return top.rows;

    const ids = top.rows.map(r => r.id_producto);
    const relleno = await pool.query(`
        SELECT pr.id_producto, pr.nombre, pr.descripcion, pr.precio, pr.imagen, pr.stock,
               t.id_tienda, t.nombre AS tienda, t.ubicacion, 0 AS vendidos
        FROM productos pr
        JOIN tiendas t ON t.id_tienda = pr.id_tienda
        WHERE pr.disponible = true AND pr.stock > 0
          AND NOT (pr.id_producto = ANY($1::int[]))
        ORDER BY pr.destacado DESC, pr.id_producto DESC
        LIMIT $2
    `, [ids, limite - top.rows.length]);

    return [...top.rows, ...relleno.rows];
};