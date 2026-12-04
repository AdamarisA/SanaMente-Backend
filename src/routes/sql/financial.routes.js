const router = require('express').Router();
const { createAdmission, dischargePatient, getPatients, getTutors, getSpecialists, getFinancialReport } = require('../../controllers/sql/financial.controller');
const { requireFields } = require('../../middlewares/validate');
const { requireRoles } = require('../../middlewares/authenticate');

router.post('/internamientos', requireRoles('Administrador'), requireFields(['user', 'patient', 'stay', 'contract', 'payment']), createAdmission);
router.get('/pacientes', getPatients);
router.get('/tutores', requireRoles('Administrador'), getTutors);
router.get('/especialistas', requireRoles('Administrador'), getSpecialists);
router.patch('/pacientes/:pacienteId/alta', requireRoles('Administrador'), dischargePatient);
router.get('/reportes/finanzas', requireRoles('Administrador'), getFinancialReport);
module.exports = router;
