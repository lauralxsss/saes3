const router = require('express').Router();
const { ADMIN_PASS, creerJeton } = require('../middleware/auth');
const { erreur } = require('../services/outils');

router.post('/admin-login', (req, res) => {
    if (req.body.password === ADMIN_PASS) {
        return res.json({ success: true, token: creerJeton({ role: 'admin' }) });
    }
    erreur(res, 401, "Mot de passe incorrect");
});

module.exports = router;
