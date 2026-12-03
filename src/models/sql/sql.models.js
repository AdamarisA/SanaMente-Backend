const { supabase } = require('../../config/db.postgres');

async function createStayContractPayment({ user, patient, stay, contract, payment }) {
  const { data, error } = await supabase.rpc('crear_internamiento_contrato_cuota', {
    p_user: user,
    p_patient: patient,
    p_stay: stay,
    p_contract: contract,
    p_payment: payment
  });
  if (error?.code === 'PGRST202') {
    const setupError = new Error('La función de registro no está instalada en Supabase. Ejecuta backend/supabase/crear_internamiento_contrato_cuota.sql en el SQL Editor de tu proyecto.');
    setupError.status = 503;
    throw setupError;
  }
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

async function dischargePatient(patientId) {
  const { data: stays, error: staysError } = await supabase
    .from('internamientos')
    .select('id,estado')
    .eq('paciente_id', patientId)
    .order('fecha_ingreso', { ascending: false })
    .limit(1);
  if (staysError) throw staysError;
  const stay = stays[0];
  if (!stay) {
    const error = new Error('El paciente no tiene un internamiento registrado.');
    error.status = 404;
    throw error;
  }
  if (/alta|egres|finaliz/i.test(String(stay.estado))) return stay;

  const { data, error } = await supabase
    .from('internamientos')
    .update({ estado: 'alta', fecha_salida: new Date().toISOString() })
    .eq('id', stay.id)
    .select('id,paciente_id,fecha_ingreso,fecha_salida,estado')
    .single();
  if (error) throw error;
  return data;
}
async function getPatientClinicalData(patientId) {
  const { data, error } = await supabase
    .from('pacientes')
    .select('id,nombre,diagnostico,tutor_id')
    .eq('id', patientId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
async function listPatients(account) {
  let patientQuery = supabase.from('pacientes').select('id,nombre,fecha_nacimiento,diagnostico,tutor_id');
  if (account.role === 'Tutor') patientQuery = patientQuery.eq('tutor_id', account.id);
  if (account.role === 'Paciente') patientQuery = patientQuery.eq('id', account.patientId || -1);
  patientQuery = patientQuery.order('id', { ascending: true });
  const { data: patientRows, error: patientError } = await patientQuery;
  if (patientError) throw patientError;
  const patientIds = patientRows.map((patient) => patient.id);
  const tutorIds = [...new Set(patientRows.map((patient) => patient.tutor_id).filter(Boolean))];
  const staffRoles = ['Administrador', 'Médico', 'Psicólogo'];
  const tutorQuery = staffRoles.includes(account.role)
    ? supabase.from('usuarios').select('id,nombre')
    : tutorIds.length
      ? supabase.from('usuarios').select('id,nombre').in('id', tutorIds)
      : Promise.resolve({ data: [], error: null });
  const stayQuery = patientIds.length
    ? supabase.from('internamientos').select('id,paciente_id,fecha_ingreso,estado').in('paciente_id', patientIds).order('fecha_ingreso', { ascending: false })
    : Promise.resolve({ data: [], error: null });
  const [tutors, stays] = await Promise.all([tutorQuery, stayQuery]);
  const patients = { data: patientRows, error: null };
  if (patients.error) throw patients.error;
  if (tutors.error) throw tutors.error;
  if (stays.error) throw stays.error;

  const tutorNames = new Map(tutors.data.map((tutor) => [String(tutor.id), tutor.nombre]));
  const latestStayByPatient = new Map();
  for (const stay of stays.data) {
    const patientId = String(stay.paciente_id);
    if (!latestStayByPatient.has(patientId)) latestStayByPatient.set(patientId, stay);
  }

  return patients.data.map((patient) => {
    const stay = latestStayByPatient.get(String(patient.id));
    const stayStatus = String(stay?.estado || '').toLowerCase();
    const status = /alta|finaliz|egres|inactiv/.test(stayStatus) ? 'Alta'
      : /seguimiento/.test(stayStatus) ? 'En seguimiento'
      : 'En tratamiento';
    return {
      id: patient.id,
      name: patient.nombre,
      dob: patient.fecha_nacimiento,
      tutorId: patient.tutor_id,
      tutorName: tutorNames.get(String(patient.tutor_id)) || 'Tutor no registrado',
      status,
      addiction: patient.diagnostico || 'Sin diagnóstico registrado',
      bed: 'Sin asignar',
      hasAdmission: Boolean(stay),
      date: stay?.fecha_ingreso ? String(stay.fecha_ingreso).slice(0, 10) : ''
    };
  });
}
async function listTutors() {
  const { data, error } = await supabase
    .from('usuarios')
    .select('id,nombre,email,telefono')
    .eq('rol', 'Tutor')
    .order('nombre', { ascending: true });
  if (error) throw error;
  return data;
}
async function financialReport() {
  const [contracts, payments] = await Promise.all([
    supabase.from('contratos').select('*').order('id', { ascending: false }),
    supabase.from('cuotas').select('*')
  ]);
  if (contracts.error) throw contracts.error;
  if (payments.error) throw payments.error;
  return contracts.data.map((contract) => {
    const related = payments.data.filter((payment) => payment.contrato_id === contract.id);
    const totalPagado = related.filter((payment) => payment.estado === 'pagada').reduce((sum, payment) => sum + Number(payment.monto || 0), 0);
    const saldoPendiente = related.filter((payment) => payment.estado !== 'pagada').reduce((sum, payment) => sum + Number(payment.monto || 0), 0);
    return { ...contract, total_pagado: totalPagado, saldo_pendiente: saldoPendiente };
  });
}

module.exports = { createStayContractPayment, getPatientClinicalData, listPatients, listTutors, dischargePatient, financialReport };
