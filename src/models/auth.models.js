const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');
const { supabase } = require('../config/db.postgres');

const allowedRoles = new Map([
  ['administrador', 'Administrador'],
  ['tutor', 'Tutor'],
  ['paciente', 'Paciente'],
  ['medico', 'M\u00e9dico'],
  ['psicologo', 'Psic\u00f3logo']
]);

function normalizeRole(role) {
  return String(role || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function accountError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function authClient() {
  const key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return createClient(process.env.SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

async function createAccount({ name, email, phone, password, role, patientId, birthDate, adminCode }) {
  const normalized = normalizeRole(role);
  const canonicalRole = allowedRoles.get(normalized);
  if (!canonicalRole) throw accountError('Tipo de cuenta no permitido.');
  if (['Administrador', 'Médico', 'Psicólogo'].includes(canonicalRole)) {
    const expectedCode = process.env.ADMIN_REGISTRATION_CODE || '';
    const suppliedCode = String(adminCode || '');
    const suppliedBytes = Buffer.from(suppliedCode);
    const expectedBytes = Buffer.from(expectedCode);
    const matches = expectedBytes.length > 0 && suppliedBytes.length === expectedBytes.length
      && crypto.timingSafeEqual(suppliedBytes, expectedBytes);
    if (!matches) throw accountError('El alta de personal requiere el código de configuración de la clínica.', 403);
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password || password.length < 8) {
    throw accountError('Ingresa un correo válido y una contraseña de al menos 8 caracteres.');
  }

  let accountName = String(name || '').trim();
  let linkedPatientId = null;
  if (canonicalRole === 'Paciente') {
    if (!patientId || !birthDate) throw accountError('Ingresa el folio y la fecha de nacimiento del paciente.');
    const { data: patient, error: patientError } = await supabase
      .from('pacientes')
      .select('id,nombre,fecha_nacimiento')
      .eq('id', patientId)
      .eq('fecha_nacimiento', birthDate)
      .maybeSingle();
    if (patientError) throw patientError;
    if (!patient) throw accountError('No se encontró un expediente con ese folio y fecha de nacimiento.');
    accountName = patient.nombre;
    linkedPatientId = patient.id;
  } else if (!accountName) {
    throw accountError('El nombre es obligatorio.');
  }

  const { data: authResult, error: authError } = await supabase.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: { full_name: accountName }
  });
  if (authError) {
    const duplicateEmail = ['email_exists', 'user_already_exists'].includes(authError.code)
      || /already registered|already exists/i.test(authError.message || '');
    if (duplicateEmail) {
      throw accountError('Ese correo ya tiene una cuenta. Inicia sesión con ese correo o registra otro.', 409);
    }
    throw accountError(authError.message, 409);
  }

  const authUser = authResult.user;
  try {
    const { data: existingUsers, error: lookupError } = await supabase
      .from('usuarios')
      .select('id')
      .eq('email', cleanEmail)
      .order('id', { ascending: true })
      .limit(1);
    if (lookupError) throw lookupError;

    let profile;
    if (existingUsers.length) {
      const { data, error } = await supabase
        .from('usuarios')
        .update({ nombre: accountName, telefono: phone || null, rol: canonicalRole })
        .eq('id', existingUsers[0].id)
        .select('id,nombre,email,telefono,rol')
        .single();
      if (error) throw error;
      profile = data;
    } else {
      const { data, error } = await supabase
        .from('usuarios')
        .insert({ nombre: accountName, email: cleanEmail, telefono: phone || null, rol: canonicalRole })
        .select('id,nombre,email,telefono,rol')
        .single();
      if (error) throw error;
      profile = data;
    }

    const { error: metadataError } = await supabase.auth.admin.updateUserById(authUser.id, {
      app_metadata: { role: canonicalRole, profile_id: profile.id, patient_id: linkedPatientId }
    });
    if (metadataError) throw metadataError;
    return { id: profile.id, name: profile.nombre, email: profile.email, role: canonicalRole };
  } catch (error) {
    await supabase.auth.admin.deleteUser(authUser.id);
    throw error;
  }
}

async function signIn({ email, password }) {
  const client = authClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password: String(password || '')
  });
  if (error) throw accountError('Correo o contraseña incorrectos.', 401);

  const role = data.user.app_metadata?.role;
  const { data: profile, error: profileError } = await supabase
    .from('usuarios')
    .select('id,nombre,email,telefono,rol')
    .eq('id', data.user.app_metadata?.profile_id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || normalizeRole(profile.rol) !== normalizeRole(role)) {
    throw accountError('La cuenta no tiene un perfil válido en el sistema.', 403);
  }

  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: {
      id: profile.id,
      authId: data.user.id,
      name: profile.nombre,
      email: profile.email,
      role,
      patientId: data.user.app_metadata?.patient_id || null
    }
  };
}

async function getAccountFromToken(token) {
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw accountError('La sesión no es válida o expiró.', 401);
  const role = data.user.app_metadata?.role;
  const profileId = data.user.app_metadata?.profile_id;
  const { data: profile, error: profileError } = await supabase
    .from('usuarios')
    .select('id,nombre,email,rol')
    .eq('id', profileId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || normalizeRole(profile.rol) !== normalizeRole(role)) {
    throw accountError('La cuenta no tiene un perfil válido en el sistema.', 403);
  }
  return {
    id: profile.id,
    authId: data.user.id,
    name: profile.nombre,
    email: profile.email,
    role,
    patientId: data.user.app_metadata?.patient_id || null
  };
}

module.exports = { createAccount, getAccountFromToken, normalizeRole, signIn };
