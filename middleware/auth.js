const crypto = require('crypto');
const { erreur } = require('../services/outils');

const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'test124';
const SECRET_KEY = process.env.AUTH_SECRET || 'super_secret_tradelab_2026';

function creerJeton(data) {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
    const signature = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64url');
    return `${payload}.${signature}`;
}

function verifierJeton(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token || token === 'null' || token === 'undefined') {
        return erreur(res, 401, "Jeton manquant, veuillez vous reconnecter.");
    }

    try {
        const parts = token.split('.');
        if (parts.length !== 2) return erreur(res, 403, "Format de jeton invalide.");

        const [payload, signature] = parts;
        const expectedUrl = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64url');
        const expectedStd = crypto.createHmac('sha256', SECRET_KEY).update(payload).digest('base64');

        if (signature === expectedUrl || signature === expectedStd) {
            req.user = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
            return next();
        }
        console.warn(" Signature de jeton invalide");
    } catch (e) {
        console.warn(" Erreur lecture jeton :", e.message);
    }
    return erreur(res, 403, "Jeton invalide, veuillez vous reconnecter.");
}

function adminSeulement(req, res, next) {
    if (req.user.role !== 'admin') return erreur(res, 403, "Accès refusé");
    next();
}

module.exports = { ADMIN_PASS, creerJeton, verifierJeton, adminSeulement };
