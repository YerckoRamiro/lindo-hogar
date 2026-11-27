-- =========================================================
-- LINDO HOGAR · Seguridad: roles, RLS en todas las tablas, columnas ocultas,
-- alta de usuarios, auditoría y almacenamiento.
-- Regla: nadie borra filas (no hay políticas DELETE). Dinero y stock solo
-- cambian con funciones RPC (security definer) de la etapa 2.
-- =========================================================

-- ---------- Rol del usuario actual ----------
create function rol_actual() returns text
language sql stable security definer set search_path = public as $$
  select rol from perfiles where id = auth.uid() and activo
$$;

-- ---------- Alta de usuarios ----------
-- El primer usuario que se registra es la dueña (propietario, activo).
-- Los siguientes entran como vendedor INACTIVO: no ven nada hasta que la
-- dueña los active y les asigne rol en Más → Usuarios.
create function crear_perfil_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare primero boolean;
begin
  perform pg_advisory_xact_lock(4242);
  primero := not exists (select 1 from perfiles);
  insert into perfiles (id, nombre, rol, activo)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'nombre', ''), split_part(new.email, '@', 1)),
          case when primero then 'propietario' else 'vendedor' end,
          primero);
  return new;
end $$;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function crear_perfil_nuevo_usuario();

-- ---------- Sin acceso anónimo ----------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon, public;
revoke truncate, references, trigger on all tables in schema public from authenticated;

grant execute on function rol_actual() to authenticated;
-- generar_cuotas solo la llaman las funciones RPC; no se expone.

-- ---------- RLS en TODAS las tablas ----------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Lectura para todo usuario activo (propietario, encargado, vendedor)
do $$
declare t text;
begin
  foreach t in array array[
    'categorias','productos','variantes','ubicaciones','stock_ubicacion','configuracion',
    'clientes','garantes','apartados','apartado_items','apartado_pagos',
    'ventas','venta_items','unidades_serie','entregas','devoluciones','devolucion_items',
    'creditos','planes_pago','cuotas_credito','pagos_credito','pago_aplicaciones'] loop
    execute format('create policy leer on %I for select to authenticated using (rol_actual() is not null)', t);
  end loop;
end $$;

-- Lectura solo dueña y encargado
do $$
declare t text;
begin
  foreach t in array array[
    'documentos_cliente','proveedores','pedidos_proveedor','pedido_items','recepciones',
    'recepcion_items','reclamos_proveedor','transferencias','conteos_fisicos','conteo_items',
    'movimientos_inventario'] loop
    execute format($p$create policy leer on %I for select to authenticated
                     using (rol_actual() in ('propietario','encargado'))$p$, t);
  end loop;
end $$;

-- Lectura solo dueña
create policy leer on pagos_proveedor for select to authenticated using (rol_actual() = 'propietario');
create policy leer on auditoria       for select to authenticated using (rol_actual() = 'propietario');

-- Perfiles: cada uno ve el suyo; dueña y encargado ven todos (nombres de vendedores)
create policy leer on perfiles for select to authenticated
  using (id = auth.uid() or rol_actual() in ('propietario','encargado'));
create policy editar on perfiles for update to authenticated
  using (rol_actual() = 'propietario') with check (rol_actual() = 'propietario');

-- Escritura directa: catálogo y configuración (solo dueña)
do $$
declare t text;
begin
  foreach t in array array['categorias','productos','variantes','ubicaciones','configuracion'] loop
    execute format($p$create policy crear on %I for insert to authenticated with check (rol_actual() = 'propietario')$p$, t);
    execute format($p$create policy editar on %I for update to authenticated
                     using (rol_actual() = 'propietario') with check (rol_actual() = 'propietario')$p$, t);
  end loop;
end $$;

-- Escritura directa: clientes, garantes y documentos (todos los roles registran)
do $$
declare t text;
begin
  foreach t in array array['clientes','garantes','documentos_cliente'] loop
    execute format($p$create policy crear on %I for insert to authenticated with check (rol_actual() is not null)$p$, t);
  end loop;
  foreach t in array array['clientes','garantes'] loop
    execute format($p$create policy editar on %I for update to authenticated
                     using (rol_actual() is not null) with check (rol_actual() is not null)$p$, t);
  end loop;
end $$;
-- Solo la dueña marca cliente fijo (RN-54): se controla en el trigger de abajo.

-- Escritura directa: proveedores, pedidos, reclamos y conteos (dueña y encargado)
do $$
declare t text;
begin
  foreach t in array array['proveedores','pedidos_proveedor','pedido_items','reclamos_proveedor',
                           'conteos_fisicos','conteo_items'] loop
    execute format($p$create policy crear on %I for insert to authenticated
                     with check (rol_actual() in ('propietario','encargado'))$p$, t);
    execute format($p$create policy editar on %I for update to authenticated
                     using (rol_actual() in ('propietario','encargado'))
                     with check (rol_actual() in ('propietario','encargado'))$p$, t);
  end loop;
end $$;

-- Entregas: cualquier usuario activo cambia el estado (en camino, entregado)
create policy editar on entregas for update to authenticated
  using (rol_actual() is not null) with check (rol_actual() is not null);

-- Cliente fijo: lo marca la dueña o el encargado al aprobar (N14)
create function proteger_cliente_fijo() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.es_cliente_fijo is distinct from coalesce(old.es_cliente_fijo, false)
     and coalesce(rol_actual(), '') not in ('propietario','encargado') then
    raise exception 'Solo la dueña o el encargado pueden marcar a un cliente como fijo';
  end if;
  return new;
end $$;
create trigger cliente_fijo before insert or update on clientes
  for each row execute function proteger_cliente_fijo();

-- ---------- Costos ocultos (RN-08) ----------
-- Nadie lee columnas de costo por la API. La dueña los ve con costos_variantes().
-- OJO frontend: en estas tablas no usar select('*'); listar columnas.
revoke select on variantes from authenticated;
grant select (id, producto_id, sku, color, medida, material, presentacion, precio_contado,
  precio_credito, a_cuenta_sugerida, stock_minimo, foto_path, activo) on variantes to authenticated;

revoke select on venta_items from authenticated;
grant select (id, venta_id, variante_id, ubicacion_id, cantidad, precio_lista, precio_unitario,
  rebaja, subtotal) on venta_items to authenticated;

revoke select on movimientos_inventario from authenticated;
grant select (id, variante_id, ubicacion_id, tipo, cantidad, stock_resultante, referencia_tabla,
  referencia_id, motivo, usuario_id, creado_en) on movimientos_inventario to authenticated;

create function costos_variantes()
returns table (variante_id bigint, costo_ultimo numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(rol_actual(), '') <> 'propietario' then
    raise exception 'Solo la dueña ve los costos';
  end if;
  return query select v.id, v.costo_ultimo from variantes v;
end $$;
grant execute on function costos_variantes() to authenticated;

-- Stock y dinero: sin escritura directa (solo funciones RPC)
revoke insert, update, delete on stock_ubicacion, movimientos_inventario, ventas, venta_items,
  creditos, planes_pago, cuotas_credito, pagos_credito, pago_aplicaciones, apartados,
  apartado_items, apartado_pagos, devoluciones, devolucion_items, transferencias, recepciones,
  recepcion_items, pagos_proveedor, unidades_serie, auditoria from authenticated;

-- Deuda con proveedores: solo la dueña
create or replace view v_deuda_proveedores with (security_invoker = true) as
select pe.id as pedido_id, pe.numero, pr.nombre as proveedor, pe.total,
       coalesce(sum(pp.monto), 0)            as pagado,
       pe.total - coalesce(sum(pp.monto), 0) as saldo,
       pe.fecha_pago_acordada
from pedidos_proveedor pe
join proveedores pr on pr.id = pe.proveedor_id
left join pagos_proveedor pp on pp.pedido_id = pe.id
where pe.condicion_pago = 'credito' and pe.estado not in ('borrador','cancelado')
  and rol_actual() = 'propietario'
group by pe.id, pr.nombre
having pe.total - coalesce(sum(pp.monto), 0) > 0;

-- ---------- Auditoría (RN-43) ----------
create function auditar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into auditoria (tabla, registro_id, accion, antes, despues, usuario_id)
  values (tg_table_name,
          coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id'), (to_jsonb(new)->>'clave'), '?'),
          tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['perfiles','configuracion','variantes','clientes','ventas',
                           'creditos','planes_pago','pagos_credito','pagos_proveedor'] loop
    execute format('create trigger auditar after insert or update or delete on %I
                    for each row execute function auditar()', t);
  end loop;
end $$;

-- ---------- Almacenamiento ----------
insert into storage.buckets (id, name, public) values
  ('productos', 'productos', true),      -- fotos del catálogo
  ('documentos', 'documentos', false)    -- documentos de clientes (RN-44)
on conflict (id) do nothing;

create policy productos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'productos' and public.rol_actual() = 'propietario');
create policy productos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'productos' and public.rol_actual() = 'propietario');
create policy documentos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.rol_actual() is not null);
create policy documentos_ver on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.rol_actual() in ('propietario','encargado'));
