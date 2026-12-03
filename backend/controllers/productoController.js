import { obtenerProductosDB, crearProductoDB, actualizarStockDB, eliminarProductoDB } from '../models/productoModel.js';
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