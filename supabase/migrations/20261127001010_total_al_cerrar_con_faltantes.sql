-- 1010 · El total se ajusta solo al cerrar con faltantes, venga de donde venga el cambio
-- (también si una versión vieja de la app, guardada en el celular, cambia el estado directo).
create function ajustar_total_al_cerrar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'cerrado_con_faltantes' and old.estado is distinct from 'cerrado_con_faltantes' then
    select coalesce(sum(ri.cantidad_aceptada * coalesce(pi.costo_unitario, 0)), 0) into new.total
    from recepcion_items ri
    join recepciones r on r.id = ri.recepcion_id
    join pedido_items pi on pi.id = ri.pedido_item_id
    where r.pedido_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function ajustar_total_al_cerrar() from public, anon, authenticated;

create trigger total_al_cerrar before update of estado on pedidos_proveedor
  for each row execute function ajustar_total_al_cerrar();

-- Pedidos ya cerrados con faltantes: recalcular su total
update pedidos_proveedor pe set total = (
  select coalesce(sum(ri.cantidad_aceptada * coalesce(pi.costo_unitario, 0)), 0)
  from recepcion_items ri join recepciones r on r.id = ri.recepcion_id
  join pedido_items pi on pi.id = ri.pedido_item_id where r.pedido_id = pe.id)
where pe.estado = 'cerrado_con_faltantes';
