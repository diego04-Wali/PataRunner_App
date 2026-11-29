import { Router } from 'express';
import { obtenerHistorialCliente, crearPedido, obtenerPedidosPendientes } from '../controllers/pedidoController.js';
import { soloPropio } from '../middleware/autenticar.js';

const router = Router();

router.get('/pedidos/historial/:id_usuario', soloPropio('id_usuario'), obtenerHistorialCliente);
router.post('/pedidos', crearPedido);
router.get('/pedidos', obtenerPedidosPendientes);

export default router;