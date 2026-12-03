const router = require('express').Router();
const { createOrUpdateRecord, addEvolution, getTimeline } = require('../../controllers/nosql/clinical.controller');
const { requireRoles } = require('../../middlewares/authenticate');

router.put('/expedientes/:pacienteId', requireRoles('Administrador', 'M\u00e9dico', 'Psic\u00f3logo'), createOrUpdateRecord);
router.post('/expedientes/:pacienteId/bitacoras', requireRoles('Administrador', 'M\u00e9dico', 'Psic\u00f3logo'), addEvolution);
router.get('/expedientes/:pacienteId/timeline', getTimeline);
module.exports = router;
