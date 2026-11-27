-- =========================================================
-- LINDO HOGAR · Etapa 2: ventas (contado o crédito), cobros y plazos.
-- Todo cambio de stock o dinero pasa por estas funciones (RN-04).
-- =========================================================

-- Costo de envío variable, anotado en cada entrega (N17, RN-61)
alter table entregas add column costo_envio numeric(12,2) not null default 0 check (costo_envio >= 0);

-- ---------- Ayudas ----------
create function cfg_num(p_clave text) returns numeric
language sql stable security definer set search_path = public as $$
  select (valor #>> '{}')::numeric from configuracion where clave = p_clave
$$;

-- La tienda y la mercadería están en el mismo lugar (N7): ubicación principal.
create function ubicacion_principal() returns bigint
language sql stable security definer set search_path = public as $$
  select id from ubicaciones where activo order by (tipo = 'tienda') desc, id limit 1
$$;

create function exigir_rol(p_roles text[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(rol_actual(), '') <> all (p_roles) then
    raise exception 'No tienes permiso para esta acción' using errcode = '42501';
  end if;
end $$;

-- ---------- Simular plan (no guarda nada) ----------
-- La última cuota absorbe el redondeo (RN-48 · ⚠ SUPUESTO — revisar N3)
create function simular_plan(p_monto numeric, p_modalidad text, p_numero_cuotas int, p_fecha_primera date)
returns table (numero int, fecha_vencimiento date, monto numeric)
language plpgsql immutable set search_path = public as $$
declare base numeric(12,2);
begin
  if p_monto <= 0 or p_numero_cuotas < 1 then raise exception 'Monto y número de cuotas deben ser mayores a 0'; end if;
  if p_modalidad not in ('diaria','semanal','quincenal','mensual') then raise exception 'Modalidad no válida'; end if;
  base := trunc(p_monto / p_numero_cuotas);
  for i in 1..p_numero_cuotas loop
    numero := i;
    fecha_vencimiento := case p_modalidad
      when 'diaria'    then p_fecha_primera + (i - 1)
      when 'semanal'   then p_fecha_primera + 7 * (i - 1)
      when 'quincenal' then p_fecha_primera + 15 * (i - 1)
      else (p_fecha_primera + make_interval(months => i - 1))::date end;
    monto := case when i = p_numero_cuotas then p_monto - base * (p_numero_cuotas - 1) else base end;
    return next;
  end loop;
end $$;

create or replace function generar_cuotas(p_plan_id bigint) returns void
language plpgsql set search_path = public as $$
begin
  insert into cuotas_credito (plan_id, numero, fecha_vencimiento, monto)
  select pl.id, s.numero, s.fecha_vencimiento, s.monto
  from planes_pago pl, simular_plan(pl.monto_plan, pl.modalidad, pl.numero_cuotas, pl.fecha_primera_cuota) s
  where pl.id = p_plan_id;
end $$;

-- ---------- Registrar venta (contado o crédito) en UNA transacción ----------
-- p = {
--   tipo: 'contado'|'credito', cliente_id?, medio_pago,
--   items: [{variante_id, cantidad, precio_unitario, series?: [text]}],
--   factura?: {numero, nit, razon},
--   credito?: {a_cuenta, modalidad, numero_cuotas, fecha_primera_cuota, garante_id?, documentos_archivados},
--   entrega?: {direccion, referencia?, fecha_programada, costo_envio?}
-- }
create function registrar_venta(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo        uuid := auth.uid();
  rol       text := rol_actual();
  v_tipo    text := p->>'tipo';
  v_cliente bigint := nullif(p->>'cliente_id', '')::bigint;
  v_ub      bigint := ubicacion_principal();
  it        jsonb;
  var       record;
  stk       record;
  serie     text;
  v_lista   numeric(12,2);
  v_precio  numeric(12,2);
  v_rebaja_max numeric := 0;
  v_total_lista numeric(12,2) := 0;
  v_total   numeric(12,2) := 0;
  v_unidades int := 0;
  v_venta   ventas%rowtype;
  v_item_id bigint;
  cr        jsonb := p->'credito';
  v_credito creditos%rowtype;
  v_plan_id bigint;
  v_a_cuenta numeric(12,2);
  v_recibo  int;
  hist      record;
  v_limite  int;
begin
  if rol is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if v_tipo not in ('contado','credito') then raise exception 'La venta es al contado o a crédito'; end if;
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'Agrega al menos un producto'; end if;
  if coalesce(p->>'medio_pago','') not in ('efectivo','qr','transferencia') then
    raise exception 'Elige el medio de pago: efectivo, QR o transferencia';
  end if;

  -- 1. Validar productos, precios, rebaja y stock (con bloqueo FOR UPDATE, RN-05)
  for it in select * from jsonb_array_elements(p->'items') loop
    select v.*, pr.nombre as producto, pr.lleva_serie into var
    from variantes v join productos pr on pr.id = v.producto_id
    where v.id = (it->>'variante_id')::bigint and v.activo;
    if not found then raise exception 'Producto no encontrado'; end if;
    if (it->>'cantidad')::int < 1 then raise exception 'Cantidad no válida en %', var.producto; end if;

    v_lista  := case v_tipo when 'credito' then var.precio_credito else var.precio_contado end;
    v_precio := coalesce((it->>'precio_unitario')::numeric, v_lista);
    if v_precio > v_lista then raise exception 'El precio de % no puede ser mayor al de lista', var.producto; end if;
    v_rebaja_max := greatest(v_rebaja_max, v_lista - v_precio);

    select * into stk from stock_ubicacion
    where variante_id = var.id and ubicacion_id = v_ub for update;
    if coalesce(stk.cantidad - stk.reservado, 0) < (it->>'cantidad')::int then
      raise exception 'No hay stock suficiente de % (disponible: %)', var.producto, coalesce(stk.cantidad - stk.reservado, 0);
    end if;

    if var.lleva_serie and jsonb_array_length(coalesce(it->'series','[]')) <> (it->>'cantidad')::int then
      raise exception 'Indica el número de serie de cada unidad de %', var.producto;
    end if;

    v_total_lista := v_total_lista + v_lista * (it->>'cantidad')::int;
    v_total       := v_total + v_precio * (it->>'cantidad')::int;
    v_unidades    := v_unidades + (it->>'cantidad')::int;
  end loop;

  -- Rebaja por producto (RN-11 · ⚠ SUPUESTO — revisar N13)
  if v_rebaja_max > cfg_num('rebaja_maxima_bs') then
    raise exception 'La rebaja máxima es Bs %', cfg_num('rebaja_maxima_bs');
  elsif v_rebaja_max > cfg_num('rebaja_fija_bs') and rol <> 'propietario' then
    raise exception 'Una rebaja mayor a Bs % por producto necesita la autorización de la dueña', cfg_num('rebaja_fija_bs');
  end if;

  -- 2. Reglas del crédito (RN-15, RN-16, RN-19, RN-31, RN-54)
  if v_tipo = 'credito' then
    perform exigir_rol(array['propietario','encargado']);
    if v_cliente is null then raise exception 'El crédito necesita un cliente'; end if;
    if cr is null then raise exception 'Faltan los datos del crédito'; end if;
    perform 1 from clientes where id = v_cliente and not bloqueado;
    if not found then raise exception 'Cliente no encontrado o bloqueado'; end if;

    select * into hist from v_historial_cliente where cliente_id = v_cliente;
    if hist.cuotas_atrasadas_hoy > 0 then
      raise exception 'El cliente tiene % cuota(s) atrasada(s). Primero debe ponerse al día', hist.cuotas_atrasadas_hoy;
    end if;
    v_limite := case when hist.es_cliente_fijo then cfg_num('max_productos_credito_fijo')
                     else cfg_num('max_productos_credito_normal') end;
    if hist.productos_en_credito + v_unidades > v_limite then
      raise exception 'Límite de productos a crédito: % (ya tiene %)', v_limite, hist.productos_en_credito;
    end if;

    v_a_cuenta := coalesce((cr->>'a_cuenta')::numeric, 0);
    -- ⚠ SUPUESTO — revisar (N15): menos del mínimo solo si registra la dueña
    if v_a_cuenta < cfg_num('a_cuenta_minimo_bs') and rol <> 'propietario' then
      raise exception 'El a cuenta mínimo es Bs %', cfg_num('a_cuenta_minimo_bs');
    end if;
    if v_a_cuenta >= v_total then raise exception 'El a cuenta debe ser menor al total'; end if;

    if not coalesce((cr->>'documentos_archivados')::boolean, false)
       and not exists (select 1 from documentos_cliente where cliente_id = v_cliente) then
      raise exception 'Registra o archiva los documentos del cliente (boleta, NIT o datos del empleador)';
    end if;
  end if;

  -- 3. Guardar la venta
  insert into ventas (cliente_id, tipo, medio_pago, total_lista, total, vendedor_id, autorizado_por,
                      factura_numero, factura_nit, factura_razon)
  values (v_cliente, v_tipo, p->>'medio_pago', v_total_lista, v_total, yo,
          case when v_rebaja_max > cfg_num('rebaja_fija_bs') then yo end,
          nullif(p#>>'{factura,numero}', ''), nullif(p#>>'{factura,nit}', ''), nullif(p#>>'{factura,razon}', ''))
  returning * into v_venta;

  for it in select * from jsonb_array_elements(p->'items') loop
    select v.*, pr.lleva_serie into var from variantes v join productos pr on pr.id = v.producto_id
    where v.id = (it->>'variante_id')::bigint;
    v_lista  := case v_tipo when 'credito' then var.precio_credito else var.precio_contado end;
    v_precio := coalesce((it->>'precio_unitario')::numeric, v_lista);

    insert into venta_items (venta_id, variante_id, ubicacion_id, cantidad, precio_lista, precio_unitario, costo_unitario)
    values (v_venta.id, var.id, v_ub, (it->>'cantidad')::int, v_lista, v_precio, var.costo_ultimo)
    returning id into v_item_id;

    update stock_ubicacion set cantidad = cantidad - (it->>'cantidad')::int
    where variante_id = var.id and ubicacion_id = v_ub returning * into stk;

    insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante,
                                        costo_unitario, referencia_tabla, referencia_id, usuario_id)
    values (var.id, v_ub, 'venta', -(it->>'cantidad')::int, stk.cantidad, var.costo_ultimo, 'ventas', v_venta.id, yo);

    if var.lleva_serie then
      for serie in select jsonb_array_elements_text(it->'series') loop
        update unidades_serie set estado = 'vendida', venta_item_id = v_item_id, ubicacion_id = null
        where numero_serie = serie and variante_id = var.id and estado = 'en_stock';
        if not found then raise exception 'El número de serie % no está disponible', serie; end if;
      end loop;
    end if;
  end loop;

  -- 4. Crédito: contrato, plan de pagos, cuotas y pago a cuenta
  if v_tipo = 'credito' then
    insert into creditos (venta_id, cliente_id, monto_total, a_cuenta, aprobado_por, garante_id, documentos_archivados)
    values (v_venta.id, v_cliente, v_total, v_a_cuenta, yo, nullif(cr->>'garante_id','')::bigint,
            coalesce((cr->>'documentos_archivados')::boolean, false))
    returning * into v_credito;

    insert into planes_pago (credito_id, version, modalidad, numero_cuotas, fecha_primera_cuota, monto_plan, creado_por)
    values (v_credito.id, 1, cr->>'modalidad', (cr->>'numero_cuotas')::int,
            (cr->>'fecha_primera_cuota')::date, v_total - v_a_cuenta, yo)
    returning id into v_plan_id;
    perform generar_cuotas(v_plan_id);

    if v_a_cuenta > 0 then
      insert into pagos_credito (credito_id, monto, medio_pago, es_a_cuenta, registrado_por)
      values (v_credito.id, v_a_cuenta, p->>'medio_pago', true, yo)
      returning numero_recibo into v_recibo;
    end if;
  end if;

  -- 5. Entrega a domicilio (opcional)
  if p ? 'entrega' and jsonb_typeof(p->'entrega') = 'object' then
    insert into entregas (venta_id, direccion, referencia, fecha_programada, costo_envio, notas)
    values (v_venta.id, p#>>'{entrega,direccion}', p#>>'{entrega,referencia}',
            (p#>>'{entrega,fecha_programada}')::date, coalesce((p#>>'{entrega,costo_envio}')::numeric, 0),
            p#>>'{entrega,notas}');
  end if;

  return jsonb_build_object('venta_id', v_venta.id, 'numero', v_venta.numero, 'total', v_total,
    'credito_id', v_credito.id, 'numero_contrato', v_credito.numero_contrato, 'recibo_a_cuenta', v_recibo);
end $$;

-- ---------- Registrar abono (RN-25, RN-51) ----------
-- Se aplica a las cuotas de la más antigua a la más nueva. Sin intereses (RN-27).
create function registrar_pago(p_credito_id bigint, p_monto numeric, p_medio_pago text, p_notas text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c        creditos%rowtype;
  q        record;
  resto    numeric(12,2) := p_monto;
  aplicar  numeric(12,2);
  pend     numeric(12,2);
  v_pago   pagos_credito%rowtype;
begin
  if rol_actual() is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'El monto debe ser mayor a 0'; end if;
  if p_medio_pago not in ('efectivo','qr','transferencia') then raise exception 'Medio de pago no válido'; end if;

  select * into c from creditos where id = p_credito_id for update;
  if not found or c.estado <> 'activo' then raise exception 'El crédito no está activo'; end if;

  select coalesce(sum(pendiente), 0) into pend from v_cuotas where credito_id = c.id;
  if p_monto > pend then raise exception 'El abono (Bs %) es mayor a lo que debe (Bs %)', p_monto, pend; end if;

  insert into pagos_credito (credito_id, monto, medio_pago, registrado_por, notas)
  values (c.id, p_monto, p_medio_pago, auth.uid(), p_notas) returning * into v_pago;

  for q in select cuota_id, pendiente from v_cuotas
           where credito_id = c.id and pendiente > 0 order by fecha_vencimiento, numero loop
    exit when resto <= 0;
    aplicar := least(resto, q.pendiente);
    insert into pago_aplicaciones (pago_id, cuota_id, monto) values (v_pago.id, q.cuota_id, aplicar);
    resto := resto - aplicar;
  end loop;

  if pend - p_monto = 0 then update creditos set estado = 'pagado' where id = c.id; end if;

  return jsonb_build_object('pago_id', v_pago.id, 'numero_recibo', v_pago.numero_recibo,
                            'monto', p_monto, 'saldo', pend - p_monto);
end $$;

-- ---------- Dar más plazo: plan nuevo SIN recargo (RN-28) ----------
create function dar_mas_plazo(p_credito_id bigint, p_modalidad text, p_numero_cuotas int,
                              p_fecha_primera date, p_motivo text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c      creditos%rowtype;
  pend   numeric(12,2);
  v_ver  smallint;
  v_plan bigint;
begin
  perform exigir_rol(array['propietario']);
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo'; end if;
  select * into c from creditos where id = p_credito_id for update;
  if not found or c.estado <> 'activo' then raise exception 'El crédito no está activo'; end if;

  select coalesce(sum(pendiente), 0) into pend from v_cuotas where credito_id = c.id;
  if pend <= 0 then raise exception 'El crédito no tiene saldo pendiente'; end if;

  select max(version) + 1 into v_ver from planes_pago where credito_id = c.id;
  update planes_pago set vigente = false where credito_id = c.id and vigente;
  insert into planes_pago (credito_id, version, modalidad, numero_cuotas, fecha_primera_cuota, monto_plan, motivo, creado_por)
  values (c.id, v_ver, p_modalidad, p_numero_cuotas, p_fecha_primera, pend, p_motivo, auth.uid())
  returning id into v_plan;
  perform generar_cuotas(v_plan);
  return jsonb_build_object('plan_id', v_plan, 'version', v_ver, 'monto_plan', pend);
end $$;

-- ---------- Anular abono (RN-25): no se borra, queda con motivo ----------
create function anular_pago(p_pago_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare pg pagos_credito%rowtype;
begin
  perform exigir_rol(array['propietario']);
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo'; end if;
  update pagos_credito set anulado = true, anulado_por = auth.uid(), anulado_en = now(), motivo_anulacion = p_motivo
  where id = p_pago_id and not anulado returning * into pg;
  if not found then raise exception 'Pago no encontrado o ya anulado'; end if;
  update creditos set estado = 'activo' where id = pg.credito_id and estado = 'pagado';
end $$;

-- ---------- Anular venta (RN-13): devuelve stock, series y anula el crédito ----------
create function anular_venta(p_venta_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v  ventas%rowtype;
  vi record;
  stk record;
begin
  perform exigir_rol(array['propietario']);
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo'; end if;
  update ventas set estado = 'anulada', anulada_por = auth.uid(), anulada_en = now(), motivo_anulacion = p_motivo
  where id = p_venta_id and estado = 'completada' returning * into v;
  if not found then raise exception 'Venta no encontrada o ya anulada'; end if;

  for vi in select * from venta_items where venta_id = v.id loop
    update stock_ubicacion set cantidad = cantidad + vi.cantidad
    where variante_id = vi.variante_id and ubicacion_id = vi.ubicacion_id returning * into stk;
    insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante,
                                        referencia_tabla, referencia_id, motivo, usuario_id)
    values (vi.variante_id, vi.ubicacion_id, 'anulacion_venta', vi.cantidad, stk.cantidad, 'ventas', v.id, p_motivo, auth.uid());
    update unidades_serie set estado = 'en_stock', venta_item_id = null, ubicacion_id = vi.ubicacion_id
    where venta_item_id = vi.id;
  end loop;

  update pagos_credito set anulado = true, anulado_por = auth.uid(), anulado_en = now(),
         motivo_anulacion = 'Venta anulada: ' || p_motivo
  where credito_id in (select id from creditos where venta_id = v.id) and not anulado;
  update creditos set estado = 'anulado' where venta_id = v.id;
  update entregas set estado = 'cancelada' where venta_id = v.id and estado <> 'entregado';
end $$;

-- ---------- Permisos de ejecución ----------
revoke execute on function cfg_num(text), ubicacion_principal(), exigir_rol(text[]),
  registrar_venta(jsonb), registrar_pago(bigint, numeric, text, text),
  dar_mas_plazo(bigint, text, int, date, text), anular_pago(bigint, text), anular_venta(bigint, text),
  simular_plan(numeric, text, int, date), generar_cuotas(bigint) from public, anon;
revoke execute on function exigir_rol(text[]), generar_cuotas(bigint) from authenticated;
grant execute on function cfg_num(text), ubicacion_principal(), simular_plan(numeric, text, int, date),
  registrar_venta(jsonb), registrar_pago(bigint, numeric, text, text),
  dar_mas_plazo(bigint, text, int, date, text), anular_pago(bigint, text), anular_venta(bigint, text)
  to authenticated;
