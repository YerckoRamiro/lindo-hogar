-- =========================================================
-- LINDO HOGAR · Etapa 3: proveedores, recepción con conteo, stock, caja y reportes
-- =========================================================

alter table pedidos_proveedor alter column creado_por set default auth.uid();
alter table conteos_fisicos  alter column iniciado_por set default auth.uid();

-- Total del pedido = suma de cantidad × costo de sus ítems
create function recalcular_total_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid bigint := coalesce(new.pedido_id, old.pedido_id);
begin
  update pedidos_proveedor
  set total = coalesce((select sum(cantidad_pedida * coalesce(costo_unitario, 0)) from pedido_items where pedido_id = pid), 0)
  where id = pid;
  return null;
end $$;
create trigger total_pedido after insert or update or delete on pedido_items
  for each row execute function recalcular_total_pedido();

-- Única excepción a "nadie borra": quitar ítems de un pedido que sigue en borrador
create policy borrar_borrador on pedido_items for delete to authenticated
  using (rol_actual() in ('propietario','encargado')
         and exists (select 1 from pedidos_proveedor pe where pe.id = pedido_id and pe.estado = 'borrador'));

-- ---------- Recibir mercadería con conteo (RN-35, RN-36, RN-62) ----------
-- p = {pedido_id?, proveedor_id?, notas?, items: [{pedido_item_id?, variante_id?, cantidad_recibida,
--      cantidad_aceptada?, resultado?, observacion?, costo_unitario?, series?: [text]}]}
create function recibir_pedido(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  ub bigint := ubicacion_principal();
  pe pedidos_proveedor%rowtype;
  v_prov bigint;
  v_rec bigint;
  v_ri bigint;
  it jsonb;
  pi pedido_items%rowtype;
  v_var bigint;
  v_lleva boolean;
  cant_rec int; cant_ac int;
  res text;
  costo numeric(12,2);
  stk record;
  serie text;
  v_rcl int;
  v_pend int;
  n_reclamos int := 0;
begin
  perform exigir_rol(array['propietario','encargado']);
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'No hay ítems recibidos'; end if;

  if nullif(p->>'pedido_id','') is not null then
    select * into pe from pedidos_proveedor where id = (p->>'pedido_id')::bigint for update;
    if not found then raise exception 'Pedido no encontrado'; end if;
    if pe.estado not in ('borrador','enviado','recibido_parcial') then raise exception 'Este pedido ya no puede recibir mercadería'; end if;
    v_prov := pe.proveedor_id;
  else
    v_prov := nullif(p->>'proveedor_id','')::bigint;
    if v_prov is null then raise exception 'Elige el proveedor'; end if;
  end if;

  insert into recepciones (pedido_id, proveedor_id, ubicacion_id, recibido_por, notas)
  values (pe.id, v_prov, ub, yo, p->>'notas') returning id into v_rec;

  for it in select * from jsonb_array_elements(p->'items') loop
    pi := null;
    if nullif(it->>'pedido_item_id','') is not null then
      select * into pi from pedido_items where id = (it->>'pedido_item_id')::bigint and pedido_id = pe.id;
      if not found then raise exception 'Ítem que no pertenece al pedido'; end if;
    end if;
    cant_rec := coalesce((it->>'cantidad_recibida')::int, 0);
    cant_ac  := coalesce((it->>'cantidad_aceptada')::int, cant_rec);
    if cant_rec < 0 or cant_ac < 0 or cant_ac > cant_rec then raise exception 'Cantidades no válidas'; end if;
    v_var := coalesce(nullif(it->>'variante_id','')::bigint, pi.variante_id);
    -- Lo que falta llegar de este ítem (por si el pedido llega en varias entregas)
    v_pend := pi.cantidad_pedida - coalesce((select sum(cantidad_aceptada) from recepcion_items where pedido_item_id = pi.id), 0);
    res := coalesce(nullif(it->>'resultado',''),
             case when pi.id is null then 'no_pedido'
                  when cant_rec < v_pend then 'faltante'
                  when cant_rec > v_pend then 'sobrante'
                  when cant_ac < cant_rec then 'danado'
                  else 'conforme' end);
    costo := coalesce(nullif(it->>'costo_unitario','')::numeric, pi.costo_unitario);
    if cant_ac > 0 and v_var is null then raise exception 'Elige el producto de lo recibido'; end if;

    insert into recepcion_items (recepcion_id, pedido_item_id, variante_id, cantidad_recibida, cantidad_aceptada, resultado, observacion)
    values (v_rec, pi.id, v_var, cant_rec, cant_ac, res, it->>'observacion') returning id into v_ri;

    if cant_ac > 0 then
      insert into stock_ubicacion (variante_id, ubicacion_id, cantidad) values (v_var, ub, 0) on conflict do nothing;
      update stock_ubicacion set cantidad = cantidad + cant_ac
      where variante_id = v_var and ubicacion_id = ub returning * into stk;
      insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, costo_unitario,
                                          referencia_tabla, referencia_id, usuario_id)
      values (v_var, ub, 'compra', cant_ac, stk.cantidad, costo, 'recepciones', v_rec, yo);
      if costo is not null then update variantes set costo_ultimo = costo where id = v_var; end if;

      select pr.lleva_serie into v_lleva from variantes va join productos pr on pr.id = va.producto_id where va.id = v_var;
      if v_lleva then
        if jsonb_array_length(coalesce(it->'series','[]')) <> cant_ac then
          raise exception 'Anota el número de serie de cada unidad aceptada (%)', cant_ac;
        end if;
        for serie in select trim(x) from jsonb_array_elements_text(it->'series') x loop
          insert into unidades_serie (variante_id, numero_serie, ubicacion_id) values (v_var, serie, ub);
        end loop;
      end if;
    end if;

    -- Toda diferencia abre un reclamo; lo normal es que el proveedor cambie el producto
    if res in ('faltante','sobrante','distinto','danado') then
      v_rcl := case res
        when 'faltante' then greatest(coalesce(v_pend, 0) - cant_rec, 0)
        when 'sobrante' then greatest(cant_rec - coalesce(v_pend, 0), 0)
        else cant_rec - cant_ac end;
      if v_rcl > 0 then
        insert into reclamos_proveedor (proveedor_id, pedido_id, recepcion_item_id, tipo, cantidad)
        values (v_prov, pe.id, v_ri, res, v_rcl);
        n_reclamos := n_reclamos + 1;
      end if;
    end if;
  end loop;

  if pe.id is not null then
    update pedidos_proveedor set estado = case when not exists (
        select 1 from pedido_items x
        where x.pedido_id = pe.id
          and x.cantidad_pedida > coalesce((select sum(ri.cantidad_aceptada) from recepcion_items ri where ri.pedido_item_id = x.id), 0))
      then 'recibido' else 'recibido_parcial' end
    where id = pe.id;
  end if;

  return jsonb_build_object('recepcion_id', v_rec, 'reclamos', n_reclamos);
end $$;

-- ---------- Pago a proveedor (abonos a la deuda, RN-58) ----------
create function registrar_pago_proveedor(p_pedido_id bigint, p_monto numeric, p_medio_pago text, p_notas text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare pe pedidos_proveedor%rowtype; pagado numeric(12,2);
begin
  perform exigir_rol(array['propietario']);
  if p_monto is null or p_monto <= 0 then raise exception 'El monto debe ser mayor a 0'; end if;
  if p_medio_pago not in ('efectivo','qr','transferencia') then raise exception 'Medio de pago no válido'; end if;
  select * into pe from pedidos_proveedor where id = p_pedido_id for update;
  if not found or pe.estado in ('borrador','cancelado') then raise exception 'El pedido no tiene deuda que pagar'; end if;
  select coalesce(sum(monto), 0) into pagado from pagos_proveedor where pedido_id = pe.id;
  if p_monto > pe.total - pagado then raise exception 'El pago (Bs %) es mayor a la deuda (Bs %)', p_monto, pe.total - pagado; end if;
  insert into pagos_proveedor (pedido_id, monto, medio_pago, registrado_por, notas)
  values (pe.id, p_monto, p_medio_pago, auth.uid(), p_notas);
  return jsonb_build_object('saldo', pe.total - pagado - p_monto);
end $$;

-- ---------- Ajustar stock (carga inicial y correcciones, RN-04: con motivo) ----------
create function ajustar_stock(p_variante_id bigint, p_cantidad_nueva int, p_motivo text, p_ubicacion_id bigint default null)
returns int
language plpgsql security definer set search_path = public as $$
declare ub bigint := coalesce(p_ubicacion_id, ubicacion_principal()); stk record; dif int;
begin
  perform exigir_rol(array['propietario']);
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Escribe el motivo del ajuste'; end if;
  if p_cantidad_nueva < 0 then raise exception 'La cantidad no puede ser negativa'; end if;
  insert into stock_ubicacion (variante_id, ubicacion_id, cantidad) values (p_variante_id, ub, 0) on conflict do nothing;
  select * into stk from stock_ubicacion where variante_id = p_variante_id and ubicacion_id = ub for update;
  if p_cantidad_nueva < stk.reservado then raise exception 'Hay % unidad(es) apartadas; no puede quedar menos', stk.reservado; end if;
  dif := p_cantidad_nueva - stk.cantidad;
  if dif = 0 then return 0; end if;
  update stock_ubicacion set cantidad = p_cantidad_nueva where variante_id = p_variante_id and ubicacion_id = ub;
  insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, motivo, usuario_id)
  values (p_variante_id, ub, 'ajuste', dif, p_cantidad_nueva, p_motivo, auth.uid());
  return dif;
end $$;

-- ---------- Aprobar conteo físico: ajusta las diferencias ----------
create function aprobar_conteo(p_conteo_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare c conteos_fisicos%rowtype; it record; n int := 0;
begin
  perform exigir_rol(array['propietario']);
  select * into c from conteos_fisicos where id = p_conteo_id for update;
  if not found or c.estado = 'aprobado' then raise exception 'Conteo no encontrado o ya aprobado'; end if;
  for it in select * from conteo_items where conteo_id = c.id and diferencia <> 0 loop
    perform ajustar_stock(it.variante_id, it.cantidad_contada, 'Conteo físico N° ' || c.id, c.ubicacion_id);
    n := n + 1;
  end loop;
  update conteos_fisicos set estado = 'aprobado', aprobado_por = auth.uid(), cerrado_en = coalesce(cerrado_en, now()) where id = c.id;
  return n;
end $$;

-- ---------- Transferir entre ubicaciones (si algún día hay depósitos aparte) ----------
create function transferir_stock(p_variante_id bigint, p_cantidad int, p_origen bigint, p_destino bigint, p_nota text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare o record; d record; t bigint;
begin
  perform exigir_rol(array['propietario','encargado']);
  if p_cantidad < 1 or p_origen = p_destino then raise exception 'Transferencia no válida'; end if;
  select * into o from stock_ubicacion where variante_id = p_variante_id and ubicacion_id = p_origen for update;
  if coalesce(o.cantidad - o.reservado, 0) < p_cantidad then raise exception 'No hay stock suficiente en el origen'; end if;
  insert into transferencias (variante_id, cantidad, origen_id, destino_id, usuario_id, nota)
  values (p_variante_id, p_cantidad, p_origen, p_destino, auth.uid(), p_nota) returning id into t;
  update stock_ubicacion set cantidad = cantidad - p_cantidad where variante_id = p_variante_id and ubicacion_id = p_origen returning * into o;
  insert into stock_ubicacion (variante_id, ubicacion_id, cantidad) values (p_variante_id, p_destino, 0) on conflict do nothing;
  update stock_ubicacion set cantidad = cantidad + p_cantidad where variante_id = p_variante_id and ubicacion_id = p_destino returning * into d;
  insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante, referencia_tabla, referencia_id, usuario_id) values
    (p_variante_id, p_origen,  'transferencia_salida',  -p_cantidad, o.cantidad, 'transferencias', t, auth.uid()),
    (p_variante_id, p_destino, 'transferencia_entrada',  p_cantidad, d.cantidad, 'transferencias', t, auth.uid());
end $$;

-- ---------- Caja: lo que entra (y lo pagado a proveedores) ----------
-- Ventas al contado que vienen de un apartado no se cuentan: sus pagos ya están en apartado_pagos.
create view v_caja with (security_invoker = true) as
select v.creado_en as fecha, 'Venta al contado'::text as concepto, 'Venta N° ' || v.numero as referencia,
       v.medio_pago, v.total as monto, v.vendedor_id as usuario_id
from ventas v where v.tipo = 'contado' and v.estado = 'completada' and v.apartado_id is null
union all
select p.fecha_pago, case when p.es_a_cuenta then 'A cuenta de crédito' else 'Abono de crédito' end,
       'Recibo N° ' || p.numero_recibo || ' · Contrato N° ' || c.numero_contrato, p.medio_pago, p.monto, p.registrado_por
from pagos_credito p join creditos c on c.id = p.credito_id where not p.anulado
union all
select a.creado_en, 'Adelanto de apartado', 'Recibo N° ' || a.numero_recibo, a.medio_pago, a.monto, a.registrado_por
from apartado_pagos a where not a.anulado
union all
select pp.fecha::timestamptz, 'Pago a proveedor', 'Pedido N° ' || pe.numero, pp.medio_pago, -pp.monto, pp.registrado_por
from pagos_proveedor pp join pedidos_proveedor pe on pe.id = pp.pedido_id;

-- ---------- Reporte de ventas (ganancia y valor del inventario solo para la dueña) ----------
create function reporte_ventas(p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; duena boolean := rol_actual() = 'propietario';
begin
  perform exigir_rol(array['propietario','encargado']);
  with v as (select * from ventas where estado = 'completada'
               and (creado_en at time zone 'America/La_Paz')::date between p_desde and p_hasta),
       it as (select vi.*, pr.nombre from venta_items vi join v on v.id = vi.venta_id
               join variantes va on va.id = vi.variante_id join productos pr on pr.id = va.producto_id)
  select jsonb_build_object(
    'num_ventas',    (select count(*) from v),
    'total_contado', (select coalesce(sum(total), 0) from v where tipo = 'contado'),
    'total_credito', (select coalesce(sum(total), 0) from v where tipo = 'credito'),
    'rebajas',       (select coalesce(sum(rebaja * cantidad), 0) from it),
    'ganancia',      case when duena then (select coalesce(sum((precio_unitario - costo_unitario) * cantidad), 0) from it) end,
    'top',           (select coalesce(jsonb_agg(t), '[]') from (
                        select nombre as producto, sum(cantidad) as unidades, sum(subtotal) as monto
                        from it group by nombre order by 2 desc, 3 desc limit 10) t),
    'cobrado',       (select coalesce(jsonb_object_agg(medio_pago, monto), '{}') from (
                        select medio_pago, sum(monto) as monto from v_caja
                        where monto > 0 and (fecha at time zone 'America/La_Paz')::date between p_desde and p_hasta
                        group by medio_pago) c),
    'cartera',       (select jsonb_build_object('creditos', count(*), 'saldo', coalesce(sum(saldo), 0),
                        'atrasados', count(*) filter (where estado_cobranza in ('con_atraso','vencido'))) from v_cartera),
    'valor_inventario', case when duena then (select coalesce(sum(s.cantidad * va.costo_ultimo), 0)
                        from stock_ubicacion s join variantes va on va.id = s.variante_id) end
  ) into r;
  return r;
end $$;

-- ---------- Permisos ----------
revoke execute on function recalcular_total_pedido(), recibir_pedido(jsonb),
  registrar_pago_proveedor(bigint, numeric, text, text), ajustar_stock(bigint, int, text, bigint),
  aprobar_conteo(bigint), transferir_stock(bigint, int, bigint, bigint, text), reporte_ventas(date, date)
  from public, anon;
revoke execute on function recalcular_total_pedido() from authenticated;
grant execute on function recibir_pedido(jsonb), registrar_pago_proveedor(bigint, numeric, text, text),
  ajustar_stock(bigint, int, text, bigint), aprobar_conteo(bigint),
  transferir_stock(bigint, int, bigint, bigint, text), reporte_ventas(date, date) to authenticated;
revoke all on v_caja from anon;
