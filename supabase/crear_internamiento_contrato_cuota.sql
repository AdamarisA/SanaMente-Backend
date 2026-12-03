-- Ejecuta este script una vez en Supabase > SQL Editor.
-- La API REST llama esta función RPC para conservar atomicidad.
create or replace function public.crear_internamiento_contrato_cuota(
  p_user jsonb,
  p_patient jsonb,
  p_stay jsonb,
  p_contract jsonb,
  p_payment jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user usuarios;
  v_patient pacientes;
  v_stay internamientos;
  v_contract contratos;
  v_payment cuotas;
begin
  if nullif(p_user->>'id', '') is not null then
    select * into v_user
    from usuarios
    where id = (p_user->>'id')::bigint
      and rol = 'Tutor';

    if not found then
      raise exception 'El tutor seleccionado ya no existe o no tiene rol de Tutor.';
    end if;
  else
    insert into usuarios (nombre, email, telefono, rol)
    values (p_user->>'nombre', p_user->>'email', p_user->>'telefono', 'Tutor')
    returning * into v_user;
  end if;

  insert into pacientes (tutor_id, nombre, fecha_nacimiento, diagnostico)
  values (
    v_user.id,
    p_patient->>'nombre',
    nullif(p_patient->>'fechaNacimiento', '')::date,
    p_patient->>'diagnostico'
  )
  returning * into v_patient;

  insert into internamientos (paciente_id, fecha_ingreso, fecha_salida, estado)
  values (
    v_patient.id,
    coalesce(nullif(p_stay->>'fechaIngreso', '')::timestamptz, now()),
    nullif(p_stay->>'fechaSalida', '')::timestamptz,
    coalesce(nullif(p_stay->>'estado', ''), 'activo')
  )
  returning * into v_stay;

  insert into contratos (internamiento_id, monto_total, fecha_inicio, fecha_fin, estado)
  values (
    v_stay.id,
    (p_contract->>'montoTotal')::numeric,
    coalesce(nullif(p_contract->>'fechaInicio', '')::date, current_date),
    nullif(p_contract->>'fechaFin', '')::date,
    coalesce(nullif(p_contract->>'estado', ''), 'vigente')
  )
  returning * into v_contract;

  insert into cuotas (contrato_id, monto, fecha_vencimiento, estado)
  values (
    v_contract.id,
    (p_payment->>'monto')::numeric,
    coalesce(nullif(p_payment->>'fechaVencimiento', '')::date, current_date),
    coalesce(nullif(p_payment->>'estado', ''), 'pendiente')
  )
  returning * into v_payment;

  return jsonb_build_object(
    'tutor', to_jsonb(v_user),
    'paciente', to_jsonb(v_patient),
    'internamiento', to_jsonb(v_stay),
    'contrato', to_jsonb(v_contract),
    'cuotaInicial', to_jsonb(v_payment)
  );
exception when others then
  raise;
end;
$$;
