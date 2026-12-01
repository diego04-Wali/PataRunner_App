import jwt from 'jsonwebtoken';

// Exige un token real y deja al usuario en req.user
export const autenticar = (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Debes iniciar sesión.' });
    }
    try {
        const payload = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        req.user = { id_usuario: payload.id_usuario, id_rol: payload.id_rol };
        next();
    } catch (e) {
        return res.status(401).json({ error: 'Sesión inválida o expirada. Vuelve a iniciar sesión.' });
    }
};

// Limita una ruta a ciertos roles (3 = admin, 2 = runner)
export const soloRol = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.id_rol)) {
        return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    }
    next();
};

// Solo permite ver datos propios (el admin puede ver todos)
export const soloPropio = (param) => (req, res, next) => {
    if (req.user.id_rol === 3 || String(req.params[param]) === String(req.user.id_usuario)) return next();
    return res.status(403).json({ error: 'No puedes ver datos de otra persona.' });
};

export const soloEntornoLocal = (req, res, next) => {
    const host = (req.hostname || req.headers.host || '').toLowerCase();
    const esRender = Boolean(process.env.RENDER || process.env.RENDER_EXTERNAL_URL);
    const esLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');

    if (esRender || !esLocalhost) {
        return res.status(404).json({ error: 'Ruta no disponible.' });
    }
    next();
};