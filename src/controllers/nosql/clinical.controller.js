const { ClinicalRecord, EvolutionLog } = require('../../models/nosql/clinical.models');
const sql = require('../../models/sql/sql.models');
const { supabase } = require('../../config/db.postgres');

function mongoUnavailable() {
  const error = new Error('MongoDB no está conectado');
  error.status = 503;
  return error;
}

async function createOrUpdateRecord(req, res, next) {
  try {
    if (ClinicalRecord.db.readyState !== 1) throw mongoUnavailable();
    const record = await ClinicalRecord.findOneAndUpdate({ pacienteId: req.params.pacienteId }, { ...req.body, pacienteId: req.params.pacienteId }, { new: true, upsert: true, runValidators: true });
    res.status(200).json(record);
  } catch (error) { next(error); }
}

async function addEvolution(req, res, next) {
  try {
    if (EvolutionLog.db.readyState !== 1) throw mongoUnavailable();
    const log = await EvolutionLog.create({ ...req.body, pacienteId: req.params.pacienteId });
    res.status(201).json(log);
  } catch (error) { next(error); }
}

async function getTimeline(req, res, next) {
  try {
    const pacienteId = req.params.pacienteId;
    const patient = await sql.getPatientClinicalData(pacienteId);
    if (!patient) return res.status(404).json({ error: 'Paciente no encontrado.' });
    const account = req.account;
    const isClinicalStaff = ['Administrador', 'M\u00e9dico', 'Psic\u00f3logo'].includes(account.role);
    const ownsPatient = account.role === 'Paciente' && String(account.patientId) === String(patient.id);
    let isTutor = account.role === 'Tutor' && String(account.id) === String(patient.tutor_id);
    if (account.role === 'Tutor' && !isTutor) {
      const { data: matchingProfiles, error: matchingProfilesError } = await supabase
        .from('usuarios')
        .select('id')
        .eq('email', account.email);
      if (matchingProfilesError) throw matchingProfilesError;
      isTutor = (matchingProfiles || []).some(profile => String(profile.id) === String(patient.tutor_id));
    }
    if (!isClinicalStaff && !ownsPatient && !isTutor) {
      return res.status(403).json({ error: 'No tienes acceso a este expediente.' });
    }
    const [clinicalRecord, logs] = await Promise.all([
      ClinicalRecord.db.readyState === 1 ? ClinicalRecord.findOne({ pacienteId }).lean() : null,
      EvolutionLog.db.readyState === 1 ? EvolutionLog.find({ pacienteId }).sort({ fecha: 1 }).lean() : []
    ]);
    res.json({
      pacienteId,
      diagnostico: clinicalRecord?.diagnostico || patient?.diagnostico || '',
      antecedentes: clinicalRecord?.antecedentes || {},
      alergias: clinicalRecord?.alergias || [],
      timeline: logs
    });
  } catch (error) { next(error); }
}

module.exports = { createOrUpdateRecord, addEvolution, getTimeline };
