const { createClient } = require('@supabase/supabase-js');

const requiredVariables = () => ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
  .filter((name) => !process.env[name]);

const supabase = createClient(
  process.env.SUPABASE_URL || 'https://invalid.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'missing-key',
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function checkPostgres() {
  const { error } = await supabase.from('usuarios').select('id').limit(1);
  if (error) throw error;
}

module.exports = { supabase, checkPostgres, validateEnvironment: requiredVariables };
