const sql = require('../../models/sql/sql.models');

async function createAdmission(req, res, next) {
  try {
    const result = await sql.createStayContractPayment(req.body);
    res.status(201).json(result);
  } catch (error) { next(error); }
}

async function dischargePatient(req, res, next) {
  try { res.json({ data: await sql.dischargePatient(req.params.pacienteId) }); } catch (error) { next(error); }
}
async function getPatients(req, res, next) {
  try { res.json({ data: await sql.listPatients(req.account) }); } catch (error) { next(error); }
}
async function getTutors(req, res, next) {
  try { res.json({ data: await sql.listTutors() }); } catch (error) { next(error); }
}
async function getSpecialists(req, res, next) {
  try { res.json({ data: await sql.listSpecialists() }); } catch (error) { next(error); }
}
async function getFinancialReport(req, res, next) {
  try { res.json({ data: await sql.financialReport() }); } catch (error) { next(error); }
}

module.exports = { createAdmission, dischargePatient, getPatients, getTutors, getSpecialists, getFinancialReport };
