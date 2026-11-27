-- Recepción en varias entregas: compara con lo que falta llegar, no con todo lo pedido.
create or replace function recibir_pedido(p jsonb) returns jsonb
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

