-- Las funciones internas no se pueden llamar desde la API.
revoke execute on function auditar(), crear_perfil_nuevo_usuario(), proteger_cliente_fijo(), generar_cuotas(bigint) from public, anon, authenticated;
revoke execute on function costos_variantes(), rol_actual() from public, anon;
grant execute on function costos_variantes(), rol_actual() to authenticated;
