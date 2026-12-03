import { obtenerProductosDB, crearProductoDB, actualizarStockDB, eliminarProductoDB, obtenerProductosTopDB } from '../models/productoModel.js';
import { validarImagenConGemini } from '../utils/validarImagenGemini.js';
import pool from '../db.js';

export const obtenerProductos = async (req, res) => {
    try {
        const productos = await obtenerProductosDB();
        res.status(200).json(productos);
    } catch (error) {
        console.error('Error al obtener productos:', error.message);
        res.status(500).json({ error: 'Error al obtener los productos.' });
    }
};

export const crearProducto = async (req, res) => {
    try {
        const { id_tienda, nombre, categoria, imagen } = req.body;

        if (!imagen) {
            return res.status(400).json({ error: 'La imagen del producto es obligatoria.' });
        }

        const tiendaRes = await pool.query('SELECT nombre FROM tiendas WHERE id_tienda = $1', [id_tienda]);

        // 🛡️ VALIDACIÓN DE IMAGEN CON IA (Gemini)
        const validacion = await validarImagenConGemini(imagen, {
            tipo: 'producto',
            nombre,
            categoria,
            tienda: tiendaRes.rows[0]?.nombre
        });
        if (!validacion.esValida) {
            return res.status(validacion.tecnico ? 503 : 400).json({ error: validacion.motivo });
        }

        const producto = await crearProductoDB(req.body);
        res.status(201).json({ success: true, message: 'Producto agregado al catálogo exitosamente.', producto });
    } catch (error) {
        console.error('Error al crear producto:', error.message);
        res.status(500).json({ error: 'Error al guardar el producto.' });
    }
};

export const actualizarStock = async (req, res) => {
    try {
        const { id } = req.params;
        const { stock } = req.body;
        await actualizarStockDB(id, stock);
        res.status(200).json({ success: true, message: 'Stock actualizado correctamente.' });
    } catch (error) {
        console.error('Error al actualizar stock:', error.message);
        res.status(500).json({ error: 'Error al actualizar el stock.' });
    }
};

export const eliminarProducto = async (req, res) => {
    try {
        const { id } = req.params;
        await eliminarProductoDB(id);
        res.status(200).json({ success: true, message: 'Producto eliminado.' });
    } catch (error) {
        console.error('Error al eliminar producto:', error.message);
        res.status(500).json({ error: 'Error al eliminar el producto.' });
    }
};

export const actualizarImagenProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const { imagen } = req.body;

        if (!imagen) {
            return res.status(400).json({ error: 'La imagen del producto es obligatoria.' });
        }

        const prodRes = await pool.query(
            `SELECT p.nombre, p.categoria, t.nombre AS nombre_tienda
             FROM productos p
             LEFT JOIN tiendas t ON p.id_tienda = t.id_tienda
             WHERE p.id_producto = $1`,
            [id]
        );
        if (prodRes.rows.length === 0) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }
        const { nombre, categoria, nombre_tienda } = prodRes.rows[0];

        // 🛡️ VALIDACIÓN DE IMAGEN CON IA (Gemini)
        const validacion = await validarImagenConGemini(imagen, {
            tipo: 'producto',
            nombre,
            categoria,
            tienda: nombre_tienda
        });
        if (!validacion.esValida) {
            return res.status(validacion.tecnico ? 503 : 400).json({ error: validacion.motivo });
        }

        await pool.query('UPDATE productos SET imagen = $1 WHERE id_producto = $2', [imagen, id]);
        res.status(200).json({ success: true, message: 'Imagen del producto actualizada.' });
    } catch (error) {
        console.error('Error al actualizar imagen del producto:', error.message);
        res.status(500).json({ error: 'Error al actualizar la imagen.' });
    }
};

export const actualizarNombreProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const nombre = String(req.body.nombre ?? '').trim();

        if (!nombre) {
            return res.status(400).json({ error: 'El nombre no puede estar vacío.' });
        }
        if (nombre.length > 255) {
            return res.status(400).json({ error: 'El nombre es demasiado largo (máximo 255 caracteres).' });
        }

        const result = await pool.query('UPDATE productos SET nombre = $1 WHERE id_producto = $2', [nombre, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }

        res.status(200).json({ success: true, message: 'Nombre del producto actualizado.' });
    } catch (error) {
        console.error('Error al actualizar nombre del producto:', error.message);
        res.status(500).json({ error: 'Error al actualizar el nombre.' });
    }
};

export const actualizarSubcategoriaProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const subcategoria = String(req.body.subcategoria ?? '').trim();

        if (!subcategoria) {
            return res.status(400).json({ error: 'La sección no puede estar vacía.' });
        }
        if (subcategoria.length > 50) {
            return res.status(400).json({ error: 'El nombre de la sección es demasiado largo (máximo 50 caracteres).' });
        }

        const result = await pool.query('UPDATE productos SET subcategoria = $1 WHERE id_producto = $2', [subcategoria, id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }

        res.status(200).json({ success: true, message: 'Sección del producto actualizada.' });
    } catch (error) {
        console.error('Error al actualizar sección del producto:', error.message);
        res.status(500).json({ error: 'Error al actualizar la sección.' });
    }
};

export const obtenerProductosTop = async (req, res) => {
    try {
        res.status(200).json(await obtenerProductosTopDB(6));
    } catch (error) {
        console.error("Error en GET /api/productos/top:", error.message);
        res.status(500).json({ error: 'Error al consultar productos top.' });
    }
};