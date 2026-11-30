import { Router } from 'express';
import { registrarUsuario, verificarOtp, login } from '../controllers/authController.js';
import { registrarUsuario, verificarOtp, reenviarOtp, login } from '../controllers/authController.js';

const router = Router();

router.post('/usuarios/registro', registrarUsuario);
router.post('/usuarios/verificar-otp', verificarOtp);
router.post('/usuarios/reenviar-otp', reenviarOtp);
router.post('/login', login);

export default router;