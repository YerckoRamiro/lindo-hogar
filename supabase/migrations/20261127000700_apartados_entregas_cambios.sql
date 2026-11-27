-- =========================================================
-- LINDO HOGAR · Etapa 4: apartados, entregas y cambios
-- =========================================================

-- Precio de lista al apartar, para registrar la rebaja al completar
alter table apartado_items add column precio_lista numeric(12,2);
update apartado_items set precio_lista = precio_unitario where precio_lista is null;
alter table apartado_items alter column precio_lista set not null;

-- ---------- Apartar: separar productos con un adelanto (RN-60) ----------
-- ⚠ SUPUESTO — revisar (N16): adelanto libre, 30 días, el adelanto no se devuelve en dinero.
-- p = {cliente_id, adelanto, medio_pago, items: [{variante_id, cantidad, precio_unitario?}]}
create function crear_apartado(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid(); rol text := rol_actual(); ub bigint := ubicacion_principal();
  it jsonb; var record; stk record;
  v_lista numeric(12,2); v_precio numeric(12,2); v_rebaja numeric := 0; v_total numeric(12,2) := 0;
  v_adelanto numeric(12,2) := coalesce((p->>'adelanto')::numeric, 0);
  a apartados%rowtype; v_recibo int;
begin
  if rol is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if nullif(p->>'cliente_id','') is null then raise exception 'El apartado necesita un cliente'; end if;
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'Agrega al menos un producto'; end if;
  if coalesce(p->>'medio_pago','') not in ('efectivo','qr','transferencia') then raise exception 'Elige el medio de pago'; end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    select v.*, pr.nombre as producto into var from variantes v join productos pr on pr.id = v.producto_id
    where v.id = (it->>'variante_id')::bigint and v.activo;
    if not found then raise exception 'Producto no encontrado'; end if;
    v_precio := coalesce((it->>'precio_unitario')::numeric, var.precio_contado);
    if v_precio > var.precio_contado then raise exception 'El precio no puede ser mayor al de lista'; end if;
    v_rebaja := greatest(v_rebaja, var.precio_contado - v_precio);
    select * into stk from stock_ubicacion where variante_id = var.id and ubicacion_id = ub for update;
    if coalesce(stk.cantidad - stk.reservado, 0) < (it->>'cantidad')::int then
      raise exception 'No hay stock disponible de %', var.producto;
    end if;
    v_total := v_total + v_precio * (it->>'cantidad')::int;
  end loop;

  if v_rebaja > cfg_num('rebaja_maxima_bs') then raise exception 'La rebaja máxima es Bs %', cfg_num('rebaja_maxima_bs');
  elsif v_rebaja > cfg_num('rebaja_fija_bs') and rol <> 'propietario' then
    raise exception 'Una rebaja mayor a Bs % por producto necesita la autorización de la dueña', cfg_num('rebaja_fija_bs');
  end if;
  if v_adelanto <= 0 then raise exception 'El adelanto debe ser mayor a 0'; end if;
  if v_adelanto >= v_total then raise exception 'Si paga todo, registra una venta al contado'; end if;

  insert into apartados (cliente_id, total, fecha_limite, creado_por)
  values ((p->>'cliente_id')::bigint, v_total,
          (now() at time zone 'America/La_Paz')::date + coalesce(cfg_num('dias_apartado'), 30)::int, yo)
  returning * into a;

  for it in select * from jsonb_array_elements(p->'items') loop
    select * into var from variantes where id = (it->>'variante_id')::bigint;
    insert into apartado_items (apartado_id, variante_id, ubicacion_id, cantidad, precio_unitario, precio_lista)
    values (a.id, var.id, ub, (it->>'cantidad')::int, coalesce((it->>'precio_unitario')::numeric, var.precio_contado), var.precio_contado);
    update stock_ubicacion set reservado = reservado + (it->>'cantidad')::int where variante_id = var.id and ubicacion_id = ub;
  end loop;

  insert into apartado_pagos (apartado_id, monto, medio_pago, registrado_por)
  values (a.id, v_adelanto, p->>'medio_pago', yo) returning numero_recibo into v_recibo;

  return jsonb_build_object('apartado_id', a.id, 'numero', a.numero, 'total', v_total,
                            'fecha_limite', a.fecha_limite, 'recibo', v_recibo);
end $$;

create function saldo_apartado(p_apartado_id bigint) returns numeric
language sql stable security definer set search_path = public as $$
  select a.total - coalesce((select sum(monto) from apartado_pagos where apartado_id = a.id and not anulado), 0)
  from apartados a where a.id = p_apartado_id
$$;

create function abonar_apartado(p_apartado_id bigint, p_monto numeric, p_medio_pago text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a apartados%rowtype; s numeric(12,2); v_recibo int;
begin
  if rol_actual() is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'El monto debe ser mayor a 0'; end if;
  if p_medio_pago not in ('efectivo','qr','transferencia') then raise exception 'Medio de pago no válido'; end if;
  select * into a from apartados where id = p_apartado_id for update;
  if not found or a.estado <> 'activo' then raise exception 'El apartado no está activo'; end if;
  s := saldo_apartado(a.id);
  if p_monto > s then raise exception 'El abono (Bs %) es mayor al saldo (Bs %)', p_monto, s; end if;
  insert into apartado_pagos (apartado_id, monto, medio_pago, registrado_por)
  values (a.id, p_monto, p_medio_pago, auth.uid()) returning numero_recibo into v_recibo;
  return jsonb_build_object('recibo', v_recibo, 'saldo', s - p_monto);
end $$;

-- ---------- Completar: cobra el saldo y se convierte en venta al contado ----------
-- p_series = {"<variante_id>": ["serie1", ...]} para productos que llevan N° de serie
create function completar_apartado(p_apartado_id bigint, p_medio_pago text, p_series jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid(); a apartados%rowtype; s numeric(12,2); ai record; stk record;
  v venta_items%rowtype; vt ventas%rowtype; v_item bigint; serie text; v_lleva boolean; v_recibo int;
begin
  if rol_actual() is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if p_medio_pago not in ('efectivo','qr','transferencia') then raise exception 'Medio de pago no válido'; end if;
  select * into a from apartados where id = p_apartado_id for update;
  if not found or a.estado <> 'activo' then raise exception 'El apartado no está activo'; end if;

  s := saldo_apartado(a.id);
  if s > 0 then
    insert into apartado_pagos (apartado_id, monto, medio_pago, registrado_por)
    values (a.id, s, p_medio_pago, yo) returning numero_recibo into v_recibo;
  end if;

  insert into ventas (cliente_id, apartado_id, tipo, medio_pago, total_lista, total, vendedor_id)
  values (a.cliente_id, a.id, 'contado', p_medio_pago,
          (select sum(precio_lista * cantidad) from apartado_items where apartado_id = a.id), a.total, yo)
  returning * into vt;

  for ai in select * from apartado_items where apartado_id = a.id loop
    select * into stk from stock_ubicacion where variante_id = ai.variante_id and ubicacion_id = ai.ubicacion_id for update;
    insert into venta_items (venta_id, variante_id, ubicacion_id, cantidad, precio_lista, precio_unitario, costo_unitario)
    values (vt.id, ai.variante_id, ai.ubicacion_id, ai.cantidad, ai.precio_lista, ai.precio_unitario,
            (select costo_ultimo from variantes where id = ai.variante_id))
    returning id into v_item;
    update stock_ubicacion set cantidad = cantidad - ai.cantidad, reservado = reservado - ai.cantidad
    where variante_id = ai.variante_id and ubicacion_id = ai.ubicacion_id returning * into stk;
    insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, referencia_tabla, referencia_id, usuario_id)
    values (ai.variante_id, ai.ubicacion_id, 'venta', -ai.cantidad, stk.cantidad, 'ventas', vt.id, yo);

    select pr.lleva_serie into v_lleva from variantes va join productos pr on pr.id = va.producto_id where va.id = ai.variante_id;
    if v_lleva then
      if jsonb_array_length(coalesce(p_series->(ai.variante_id::text), '[]')) <> ai.cantidad then
        raise exception 'Indica el número de serie de cada unidad';
      end if;
      for serie in select jsonb_array_elements_text(p_series->(ai.variante_id::text)) loop
        update unidades_serie set estado = 'vendida', venta_item_id = v_item, ubicacion_id = null
        where numero_serie = serie and variante_id = ai.variante_id and estado = 'en_stock';
        if not found then raise exception 'El número de serie % no está disponible', serie; end if;
      end loop;
    end if;
  end loop;

  update apartados set estado = 'completado' where id = a.id;
  return jsonb_build_object('venta_id', vt.id, 'numero', vt.numero, 'recibo', v_recibo, 'cobrado', s);
end $$;

-- ---------- Cancelar: libera el stock; el adelanto no se devuelve en dinero ----------
create function cancelar_apartado(p_apartado_id bigint, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare a apartados%rowtype; ai record;
begin
  perform exigir_rol(array['propietario','encargado']);
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo'; end if;
  select * into a from apartados where id = p_apartado_id for update;
  if not found or a.estado <> 'activo' then raise exception 'El apartado no está activo'; end if;
  for ai in select * from apartado_items where apartado_id = a.id loop
    update stock_ubicacion set reservado = reservado - ai.cantidad
    where variante_id = ai.variante_id and ubicacion_id = ai.ubicacion_id;
  end loop;
  update apartados set estado = 'cancelado', motivo_cancelacion = p_motivo where id = a.id;
end $$;

create view v_apartados with (security_invoker = true) as
select a.id, a.numero, a.cliente_id, c.nombre, c.celular, a.total,
       a.total - coalesce((select sum(monto) from apartado_pagos where apartado_id = a.id and not anulado), 0) as saldo,
       a.fecha_limite, a.creado_en, a.motivo_cancelacion,
       case when a.estado = 'activo' and a.fecha_limite < (now() at time zone 'America/La_Paz')::date then 'vencido'
            else a.estado end as estado
from apartados a join clientes c on c.id = a.cliente_id;

-- ---------- Entregas a domicilio (RN-61) ----------
create function programar_entrega(p_venta_id bigint, p_direccion text, p_fecha date,
                                  p_costo_envio numeric default 0, p_referencia text default null, p_notas text default null)
returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if rol_actual() is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if coalesce(trim(p_direccion), '') = '' then raise exception 'Escribe la dirección'; end if;
  perform 1 from ventas where id = p_venta_id and estado = 'completada';
  if not found then raise exception 'Venta no encontrada o anulada'; end if;
  insert into entregas (venta_id, direccion, referencia, fecha_programada, costo_envio, notas)
  values (p_venta_id, p_direccion, p_referencia, p_fecha, coalesce(p_costo_envio, 0), p_notas) returning id into v_id;
  return v_id;
end $$;

-- ---------- Cambio de producto (RN-38) ----------
-- Solo dentro de las 24 horas (la dueña puede autorizar fuera de plazo) y nunca se devuelve dinero.
-- ⚠ SUPUESTO — revisar: se cambia por productos del MISMO valor de lista; para otro valor, se anula y se vende de nuevo.
-- p = {venta_id, motivo, devuelve: [{venta_item_id, cantidad, vuelve_a_stock, series?: [text]}],
--      entrega: [{variante_id, cantidad, series?: [text]}]}
create function registrar_cambio(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid(); rol text := rol_actual(); ub bigint := ubicacion_principal();
  vt ventas%rowtype; d bigint; it jsonb; vi venta_items%rowtype; var record; stk record; serie text;
  v_dev numeric := 0; v_ent numeric := 0; n_dev int := 0; n_ent int := 0; v_item_ref bigint; fuera boolean;
begin
  if rol is null then raise exception 'Sesión no válida' using errcode = '42501'; end if;
  if coalesce(trim(p->>'motivo'), '') = '' then raise exception 'Escribe el motivo del cambio'; end if;
  select * into vt from ventas where id = (p->>'venta_id')::bigint for update;
  if not found or vt.estado <> 'completada' then raise exception 'Venta no encontrada o anulada'; end if;
  fuera := now() - vt.creado_en > make_interval(hours => cfg_num('horas_cambio')::int);
  if fuera and rol <> 'propietario' then
    raise exception 'Pasaron más de % horas desde la venta; solo la dueña puede autorizar el cambio', cfg_num('horas_cambio');
  end if;

  insert into devoluciones (venta_id, tipo, monto, motivo, autorizado_por, creado_por)
  values (vt.id, 'cambio', 0, p->>'motivo', case when fuera then yo end, yo) returning id into d;

  -- Lo que devuelve el cliente
  for it in select * from jsonb_array_elements(coalesce(p->'devuelve','[]')) loop
    select * into vi from venta_items where id = (it->>'venta_item_id')::bigint and venta_id = vt.id;
    if not found then raise exception 'Producto que no es de esta venta'; end if;
    if (it->>'cantidad')::int < 1 or (it->>'cantidad')::int > vi.cantidad - coalesce((
         select sum(di.cantidad) from devolucion_items di where di.venta_item_id = vi.id), 0) then
      raise exception 'Cantidad a cambiar no válida';
    end if;
    insert into devolucion_items (devolucion_id, venta_item_id, cantidad, vuelve_a_stock)
    values (d, vi.id, (it->>'cantidad')::int, coalesce((it->>'vuelve_a_stock')::boolean, true));
    v_dev := v_dev + vi.precio_lista * (it->>'cantidad')::int;
    n_dev := n_dev + (it->>'cantidad')::int;
    v_item_ref := vi.id;
    if coalesce((it->>'vuelve_a_stock')::boolean, true) then
      update stock_ubicacion set cantidad = cantidad + (it->>'cantidad')::int
      where variante_id = vi.variante_id and ubicacion_id = vi.ubicacion_id returning * into stk;
      insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, referencia_tabla, referencia_id, motivo, usuario_id)
      values (vi.variante_id, vi.ubicacion_id, 'cambio_entrada', (it->>'cantidad')::int, stk.cantidad, 'devoluciones', d, p->>'motivo', yo);
    end if;
    for serie in select jsonb_array_elements_text(coalesce(it->'series','[]')) loop
      update unidades_serie
      set estado = case when coalesce((it->>'vuelve_a_stock')::boolean, true) then 'en_stock' else 'devuelta' end,
          ubicacion_id = vi.ubicacion_id, venta_item_id = null
      where numero_serie = serie and venta_item_id = vi.id;
    end loop;
  end loop;

  -- Lo que se le entrega a cambio
  for it in select * from jsonb_array_elements(coalesce(p->'entrega','[]')) loop
    select v.*, pr.nombre as producto, pr.lleva_serie into var from variantes v join productos pr on pr.id = v.producto_id
    where v.id = (it->>'variante_id')::bigint;
    if not found then raise exception 'Producto no encontrado'; end if;
    select * into stk from stock_ubicacion where variante_id = var.id and ubicacion_id = ub for update;
    if coalesce(stk.cantidad - stk.reservado, 0) < (it->>'cantidad')::int then raise exception 'No hay stock de %', var.producto; end if;
    update stock_ubicacion set cantidad = cantidad - (it->>'cantidad')::int
    where variante_id = var.id and ubicacion_id = ub returning * into stk;
    insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, referencia_tabla, referencia_id, motivo, usuario_id)
    values (var.id, ub, 'cambio_salida', -(it->>'cantidad')::int, stk.cantidad, 'devoluciones', d, p->>'motivo', yo);
    v_ent := v_ent + (case vt.tipo when 'credito' then var.precio_credito else var.precio_contado end) * (it->>'cantidad')::int;
    n_ent := n_ent + (it->>'cantidad')::int;
    if var.lleva_serie then
      if jsonb_array_length(coalesce(it->'series','[]')) <> (it->>'cantidad')::int then
        raise exception 'Indica el número de serie de cada unidad de %', var.producto;
      end if;
      for serie in select jsonb_array_elements_text(it->'series') loop
        update unidades_serie set estado = 'vendida', venta_item_id = v_item_ref, ubicacion_id = null
        where numero_serie = serie and variante_id = var.id and estado = 'en_stock';
        if not found then raise exception 'El número de serie % no está disponible', serie; end if;
      end loop;
    end if;
  end loop;

  if n_dev = 0 or n_ent = 0 then raise exception 'Indica qué devuelve el cliente y qué se le entrega'; end if;
  if n_dev <> n_ent or v_dev <> v_ent then
    raise exception 'El cambio debe ser por productos del mismo valor (devuelve Bs %, recibe Bs %). Para otro valor, la dueña anula la venta y se registra una nueva', v_dev, v_ent;
  end if;
  return jsonb_build_object('devolucion_id', d);
end $$;

-- Caja: los pagos de apartado (adelanto, abonos y saldo final)
create or replace view v_caja with (security_invoker = true) as
select v.creado_en as fecha, 'Venta al contado'::text as concepto, 'Venta N° ' || v.numero as referencia,
       v.medio_pago, v.total as monto, v.vendedor_id as usuario_id
from ventas v where v.tipo = 'contado' and v.estado = 'completada' and v.apartado_id is null
union all
select p.fecha_pago, case when p.es_a_cuenta then 'A cuenta de crédito' else 'Abono de crédito' end,
       'Recibo N° ' || p.numero_recibo || ' · Contrato N° ' || c.numero_contrato, p.medio_pago, p.monto, p.registrado_por
from pagos_credito p join creditos c on c.id = p.credito_id where not p.anulado
union all
select a.creado_en, 'Pago de apartado', 'Recibo N° ' || a.numero_recibo, a.medio_pago, a.monto, a.registrado_por
from apartado_pagos a where not a.anulado
union all
select pp.fecha::timestamptz, 'Pago a proveedor', 'Pedido N° ' || pe.numero, pp.medio_pago, -pp.monto, pp.registrado_por
from pagos_proveedor pp join pedidos_proveedor pe on pe.id = pp.pedido_id;

-- ---------- Permisos ----------
revoke execute on function crear_apartado(jsonb), saldo_apartado(bigint), abonar_apartado(bigint, numeric, text),
  completar_apartado(bigint, text, jsonb), cancelar_apartado(bigint, text),
  programar_entrega(bigint, text, date, numeric, text, text), registrar_cambio(jsonb) from public, anon;
grant execute on function crear_apartado(jsonb), saldo_apartado(bigint), abonar_apartado(bigint, numeric, text),
  completar_apartado(bigint, text, jsonb), cancelar_apartado(bigint, text),
  programar_entrega(bigint, text, date, numeric, text, text), registrar_cambio(jsonb) to authenticated;
revoke all on v_apartados from anon;
