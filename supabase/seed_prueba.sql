-- =========================================================
-- LINDO HOGAR · 12 PRODUCTOS DE PRUEBA (inventados)
-- Solo para probar el sistema. Se reemplazan por los datos reales.
-- =========================================================
insert into proveedores (nombre, contacto, telefono, notas)
values ('Proveedor de prueba', 'Contacto prueba', '70000000', 'DATO DE PRUEBA');

with p as (
  insert into productos (categoria_id, tipo, marca, modelo, lleva_serie, descripcion)
  select c.id, x.tipo, x.marca, x.modelo, x.serie, 'DATO DE PRUEBA'
  from (values
    ('Dormitorio',              'Ropero',         'Izzi',      'Dione M1',          false),
    ('Dormitorio',              'Cama',           'Rústica',   'Imperial',          false),
    ('Dormitorio',              'Colchón',        'Paraíso',   'Ortopédico',        false),
    ('Dormitorio',              'Cómoda',         'Izzi',      'Luna 5 cajones',    false),
    ('Living y comedor',        'Juego de living','Confort',   'Milán 3 piezas',    false),
    ('Living y comedor',        'Sofá cama',      'Comodísimo','Roma',              false),
    ('Living y comedor',        'Comedor',        'Madelar',   'Bolonia 6 sillas',  false),
    ('Línea blanca',            'Cocina',         'Mabe',      '4 hornallas 76 cm', true),
    ('Línea blanca',            'Lavadora',       'LG',        'Carga superior 13 kg', true),
    ('Línea blanca',            'Refrigerador',   'Samsung',   'No Frost 300 L',    true),
    ('Electrónica y celulares', 'Televisor',      'Samsung',   'Smart 55 pulgadas', true),
    ('Electrónica y celulares', 'Celular',        'Xiaomi',    'Redmi Note 14',     true)
  ) as x(cat, tipo, marca, modelo, serie)
  join categorias c on c.nombre = x.cat
  returning id, tipo, modelo
)
insert into variantes (producto_id, sku, color, medida, material, presentacion,
                       precio_contado, precio_credito, costo_ultimo, a_cuenta_sugerida, stock_minimo)
select p.id, v.sku, v.color, v.medida, v.material, v.pres, v.contado, v.credito, v.costo, v.acuenta, v.minimo
from p join (values
  ('Ropero','Dione M1',              'ROP-DIONE-WEN', 'Wengué',      '1.80 x 2.00 m',   'Melamina', 'armado',     2800, 3400, 2000,  800, 1),
  ('Ropero','Dione M1',              'ROP-DIONE-BLA', 'Blanco',      '1.80 x 2.00 m',   'Melamina', 'para_armar', 2800, 3400, 2000,  800, 1),
  ('Cama','Imperial',                'CAM-IMPER-2P',  'Natural',     '2 plazas',        'Madera',   'armado',     1800, 2200, 1250,  500, 1),
  ('Colchón','Ortopédico',           'COL-ORTOP-2P',  null,          '1.40 x 1.90 m',   'Espuma',   'no_aplica',  2200, 2700, 1500,  600, 2),
  ('Cómoda','Luna 5 cajones',        'COM-LUNA-BLA',  'Blanco',      null,              'Melamina', 'para_armar',  950, 1200,  650,  500, 1),
  ('Cómoda','Luna 5 cajones',        'COM-LUNA-WEN',  'Wengué',      null,              'Melamina', 'para_armar',  950, 1200,  650,  500, 1),
  ('Juego de living','Milán 3 piezas','LIV-MILAN-GRI','Gris',        '3-2-1',           'Tela',     'armado',     5500, 6800, 3900, 1500, 1),
  ('Sofá cama','Roma',               'SOF-ROMA-NEG',  'Negro',       '3 cuerpos',       'Cuerina',  'armado',     3200, 3900, 2300, 1000, 1),
  ('Comedor','Bolonia 6 sillas',     'COM-BOLON-NAT', 'Natural',     '1.60 m',          'Madera',   'armado',     4200, 5200, 3000, 1200, 1),
  ('Cocina','4 hornallas 76 cm',     'COC-MABE-76',   'Inox',        '76 cm',           null,       'no_aplica',  2900, 3500, 2150,  800, 1),
  ('Lavadora','Carga superior 13 kg','LAV-LG-13',     'Blanco',      '13 kg',           null,       'no_aplica',  4800, 5900, 3600, 1500, 1),
  ('Refrigerador','No Frost 300 L',  'REF-SAMS-300',  'Inox',        '300 L',           null,       'no_aplica',  6500, 7900, 4900, 2000, 1),
  ('Televisor','Smart 55 pulgadas',  'TV-SAMS-55',    null,          '55 pulgadas',     null,       'no_aplica',  5200, 6300, 3900, 1500, 1),
  ('Celular','Redmi Note 14',        'CEL-XIA-RN14',  'Negro',       '256 GB',          null,       'no_aplica',  2100, 2600, 1550,  500, 2)
) as v(tipo, modelo, sku, color, medida, material, pres, contado, credito, costo, acuenta, minimo)
  on v.tipo = p.tipo and v.modelo = p.modelo;

-- Stock inicial en la tienda principal. Algunos quedan en o bajo el mínimo
-- para probar la lista "Por reponer".
with ub as (select id from ubicaciones where nombre = 'Tienda principal'),
st as (
  select v.id as variante_id, x.cant
  from (values ('ROP-DIONE-WEN',3),('ROP-DIONE-BLA',1),('CAM-IMPER-2P',4),('COL-ORTOP-2P',2),
               ('COM-LUNA-BLA',5),('COM-LUNA-WEN',0),('LIV-MILAN-GRI',2),('SOF-ROMA-NEG',1),
               ('COM-BOLON-NAT',2),('COC-MABE-76',3),('LAV-LG-13',2),('REF-SAMS-300',2),
               ('TV-SAMS-55',3),('CEL-XIA-RN14',5)) as x(sku, cant)
  join variantes v on v.sku = x.sku
),
ins as (
  insert into stock_ubicacion (variante_id, ubicacion_id, cantidad)
  select st.variante_id, ub.id, st.cant from st, ub
  returning variante_id, ubicacion_id, cantidad
)
insert into movimientos_inventario (variante_id, ubicacion_id, tipo, cantidad, stock_resultante,
                                    motivo, usuario_id)
select variante_id, ubicacion_id, 'inicial', cantidad, cantidad, 'Carga de prueba', null
from ins where cantidad > 0;

-- Números de serie de prueba para productos que los llevan (N6)
insert into unidades_serie (variante_id, numero_serie, ubicacion_id)
select s.variante_id, v.sku || '-PRUEBA-' || g, s.ubicacion_id
from stock_ubicacion s
join variantes v on v.id = s.variante_id
join productos p on p.id = v.producto_id and p.lleva_serie
cross join lateral generate_series(1, s.cantidad) g;
