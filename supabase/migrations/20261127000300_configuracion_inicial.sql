-- =========================================================
-- LINDO HOGAR · Configuración inicial (valores del negocio)
-- =========================================================
insert into configuracion (clave, valor) values
  ('rebaja_fija_bs',               '50'),   -- RN-11 · ⚠ SUPUESTO — revisar (N13): por producto
  ('rebaja_maxima_bs',             '100'),  -- RN-11 · tope con autorización de la dueña
  ('a_cuenta_minimo_bs',           '500'),  -- RN-31 · ⚠ SUPUESTO — revisar (N15): menos solo con la dueña
  ('max_productos_credito_fijo',   '6'),    -- RN-54
  ('max_productos_credito_normal', '1'),    -- RN-54
  ('horas_cambio',                 '24'),   -- RN-38
  ('dias_por_vencer',              '3'),    -- RN-26
  ('dias_apartado',                '30'),   -- RN-60 · ⚠ SUPUESTO — revisar (N16)
  ('tienda', '{"nombre":"Lindo Hogar","razon":"Comercial Mueblería Lindo Hogar","ciudad":"Riberalta, Beni","telefonos":["64457529","67198257"],"lema":"Comodidad y calidad para tu hogar"}');

-- La tienda y la mercadería están en el mismo lugar (N7): una ubicación principal.
-- ⚠ SUPUESTO — revisar (N18): nombres de depósitos se cargan al configurar.
insert into ubicaciones (nombre, tipo) values ('Tienda principal', 'tienda');

insert into categorias (nombre) values
  ('Dormitorio'), ('Living y comedor'), ('Línea blanca'), ('Electrónica y celulares');
