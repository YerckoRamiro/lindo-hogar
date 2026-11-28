-- 1000 · Cerrar un pedido con faltantes ajusta la deuda (revisión 27/11/2026)
-- Antes: al cerrar un pedido al que le faltaron productos, la deuda con el proveedor
-- seguía siendo el total pedido. Ahora el total pasa a ser lo que se aceptó
-- (unidades en buen estado × costo). Lo que nunca llegó o se rechazó no se debe.
create function cerrar_pedido_con_faltantes(p_pedido_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pe pedidos_proveedor%rowtype;
  v_total numeric(12,2);
  v_pagado numeric(12,2);
begin
  perform exigir_rol(array['propietario','encargado']);
  select * into pe from pedidos_proveedor where id = p_pedido_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if pe.estado <> 'recibido_parcial' then raise exception 'Solo se cierra con faltantes un pedido recibido en parte'; end if;

  select coalesce(sum(ri.cantidad_aceptada * coalesce(pi.costo_unitario, 0)), 0) into v_total
  from recepcion_items ri
  join recepciones r on r.id = ri.recepcion_id
  join pedido_items pi on pi.id = ri.pedido_item_id
  where r.pedido_id = p_pedido_id;

  select coalesce(sum(monto), 0) into v_pagado from pagos_proveedor where pedido_id = p_pedido_id;

  update pedidos_proveedor set estado = 'cerrado_con_faltantes', total = v_total where id = p_pedido_id;
  return jsonb_build_object('total_anterior', pe.total, 'total', v_total, 'pagado', v_pagado,
                            'saldo_a_favor', greatest(v_pagado - v_total, 0));
end $$;

revoke execute on function cerrar_pedido_con_faltantes(bigint) from public, anon;
grant execute on function cerrar_pedido_con_faltantes(bigint) to authenticated;
