import { Router } from 'express';
import { obtenerProductos, crearProducto, actualizarStock, actualizarImagenProducto, actualizarNombreProducto, actualizarSubcategoriaProducto, eliminarProducto } from '../controllers/productoController.js';

const router = Router();

router.get('/productos', obtenerProductos);
router.post('/admin/productos', crearProducto);
router.patch('/admin/productos/:id/stock', actualizarStock);
router.patch('/admin/productos/:id/imagen', actualizarImagenProducto);
router.patch('/admin/productos/:id/nombre', actualizarNombreProducto);
router.patch('/admin/productos/:id/subcategoria', actualizarSubcategoriaProducto);
router.delete('/admin/productos/:id', eliminarProducto);

export default router;