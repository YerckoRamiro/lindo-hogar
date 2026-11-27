-- =========================================================
-- LINDO HOGAR · Esquema v2 (PostgreSQL / Supabase)
-- =========================================================
create extension if not exists pg_trgm;   -- búsqueda por texto parcial
create extension if not exists pg_cron;   -- cálculo diario de intereses (RF-42)

-- ---------- 1. Usuarios y configuración ----------
create table perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null,
  rol        text not null check (rol in ('propietario','encargado','vendedor')),
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

create table configuracion (
  clave            text primary key,
  valor            jsonb not null,
  actualizado_por  uuid references perfiles(id),
  actualizado_en   timestamptz not null default now()
);
-- Ejemplos (valores provisionales hasta responder N1):
-- ('interes_mora', '{"tipo":"porcentaje","valor":5,"base":"cuota","frecuencia":"una_vez","dias_tolerancia":3}')
-- ('dias_por_vencer', '3')   ('dias_cambio', '7')

-- ---------- 2. Catálogo e inventario ----------
create table categorias (
  id      bigint generated always as identity primary key,
  nombre  text not null unique,           -- Muebles, Colchones, Refrigeradores, Celulares...
  activo  boolean not null default true
);

create table proveedores (
  id         bigint generated always as identity primary key,
  nombre     text not null,
  contacto   text,
  telefono   text,
  nit        text,
  direccion  text,
  notas      text,
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

create table productos (                       -- RN-02: tipo + marca + modelo
  id                     bigint generated always as identity primary key,
  categoria_id           bigint not null references categorias(id),
  proveedor_habitual_id  bigint references proveedores(id),
  tipo                   text not null,         -- Ropero, Multiuso, Refrigerador, Celular
  marca                  text not null,         -- Izzi, Mademsa...
  modelo                 text not null,         -- Dione M1, Keppler M2...
  nombre                 text generated always as (tipo || ' ' || marca || ' ' || modelo) stored,
  descripcion            text,
  foto_catalogo_path     text,
  lleva_serie            boolean not null default false,   -- celulares, TV, línea blanca
  activo                 boolean not null default true,
  creado_en              timestamptz not null default now(),
  unique (tipo, marca, modelo)
);

create table variantes (                       -- color + presentación + medida
  id              bigint generated always as identity primary key,
  producto_id     bigint not null references productos(id),
  sku             text not null unique,
  color           text,                       -- opcional (un TV no tiene color); formato 'Castaño / Marfil'
  presentacion    text not null default 'no_aplica'
                    check (presentacion in ('armado','para_armar','no_aplica')),
  medida          text,
  precio_contado  numeric(12,2) not null check (precio_contado >= 0),
  precio_credito  numeric(12,2) not null,
  precio_minimo   numeric(12,2) not null check (precio_minimo >= 0),
  costo_ultimo    numeric(12,2) not null default 0,         -- solo propietario
  a_cuenta_sugerida numeric(12,2),                          -- RN-31: referencial, puede ser 0
  stock_minimo    integer not null default 2 check (stock_minimo >= 0),   -- RN-03: 2 a 3 unidades
  foto_path       text,
  activo          boolean not null default true,
  check (precio_minimo <= precio_contado),
  check (precio_credito >= precio_contado),
  unique nulls not distinct (producto_id, color, presentacion, medida)
);

create table ubicaciones (                     -- RN-45
  id      bigint generated always as identity primary key,
  nombre  text not null unique,             -- 'Tienda', 'Depósito'
  tipo    text not null check (tipo in ('tienda','deposito')),
  activo  boolean not null default true
);

create table stock_ubicacion (
  variante_id   bigint not null references variantes(id),
  ubicacion_id  bigint not null references ubicaciones(id),
  cantidad      integer not null default 0 check (cantidad >= 0),   -- RN-05
  primary key (variante_id, ubicacion_id)
);

create table movimientos_inventario (           -- kardex (RN-04)
  id                bigint generated always as identity primary key,
  variante_id       bigint not null references variantes(id),
  ubicacion_id      bigint not null references ubicaciones(id),
  tipo              text not null check (tipo in ('inicial','compra','venta','anulacion_venta',
                      'devolucion_cliente','devolucion_proveedor','transferencia_salida',
                      'transferencia_entrada','ajuste','recuperado')),
  cantidad          integer not null check (cantidad <> 0),   -- + entra, - sale
  stock_resultante  integer not null,
  costo_unitario    numeric(12,2),
  referencia_tabla  text,
  referencia_id     bigint,
  motivo            text,
  usuario_id        uuid not null references perfiles(id),
  creado_en         timestamptz not null default now(),
  check (tipo <> 'ajuste' or motivo is not null)               -- RN-06
);

create table transferencias (                  -- tienda <-> depósito
  id           bigint generated always as identity primary key,
  variante_id  bigint not null references variantes(id),
  cantidad     integer not null check (cantidad > 0),
  origen_id    bigint not null references ubicaciones(id),
  destino_id   bigint not null references ubicaciones(id),
  usuario_id   uuid not null references perfiles(id),
  nota         text,
  creado_en    timestamptz not null default now(),
  check (origen_id <> destino_id)
);

create table conteos_fisicos (                 -- RF-32
  id            bigint generated always as identity primary key,
  ubicacion_id  bigint not null references ubicaciones(id),
  estado        text not null default 'abierto' check (estado in ('abierto','cerrado','aprobado')),
  iniciado_por  uuid not null references perfiles(id),
  aprobado_por  uuid references perfiles(id),
  creado_en     timestamptz not null default now(),
  cerrado_en    timestamptz
);

create table conteo_items (
  id                bigint generated always as identity primary key,
  conteo_id         bigint not null references conteos_fisicos(id),
  variante_id       bigint not null references variantes(id),
  cantidad_sistema  integer not null,
  cantidad_contada  integer not null check (cantidad_contada >= 0),
  diferencia        integer generated always as (cantidad_contada - cantidad_sistema) stored,
  unique (conteo_id, variante_id)
);

-- ---------- 3. Clientes ----------
create table clientes (
  id                   bigint generated always as identity primary key,
  ci                   text not null unique,
  nombre               text not null,
  celular              text not null,
  direccion            text,
  nit                  text,
  razon_social         text,
  empleador_nombre     text,
  empleador_telefono   text,
  empleador_direccion  text,
  ocupacion            text,
  referencia_nombre    text not null,                -- RN-15: familiar de referencia
  referencia_telefono  text not null,
  referencia_parentesco text,
  doc_factura_tipo     text check (doc_factura_tipo in ('ci','nit')),   -- RN-53 (preferido: CI)
  bloqueado            boolean not null default false,
  notas                text,
  creado_por           uuid references perfiles(id),
  creado_en            timestamptz not null default now()
);

create table documentos_cliente (                 -- RN-16, RN-17, RN-44
  id                bigint generated always as identity primary key,
  cliente_id        bigint not null references clientes(id),
  tipo              text not null check (tipo in ('boleta_pago','nit','datos_empleador','carnet','otro')),
  archivado_fisico  boolean not null default true,  -- guardado con el contrato
  foto_path         text,                           -- opcional, bucket privado
  fecha_documento   date,
  verificado_por    uuid references perfiles(id),
  verificado_en     timestamptz,
  notas             text,
  creado_en         timestamptz not null default now()
);

-- ---------- 4. Ventas ----------
create sequence seq_venta;
create table ventas (
  id                bigint generated always as identity primary key,
  numero            integer not null unique default nextval('seq_venta'),
  cliente_id        bigint references clientes(id),
  tipo              text not null check (tipo in ('contado','credito')),
  medio_pago        text check (medio_pago in ('efectivo','qr')),
  total_lista       numeric(12,2) not null,   -- según precio_contado o precio_credito
  total             numeric(12,2) not null check (total >= 0),
  estado            text not null default 'completada' check (estado in ('completada','anulada')),
  vendedor_id       uuid not null references perfiles(id),
  autorizado_por    uuid references perfiles(id),   -- precio bajo el mínimo (RN-11)
  factura_numero    text,                           -- RN-53: registro manual en el MVP
  factura_doc       text,                           -- CI o NIT usado en la factura
  factura_razon     text,
  anulada_por       uuid references perfiles(id),
  anulada_en        timestamptz,
  motivo_anulacion  text,
  creado_en         timestamptz not null default now(),
  check (tipo = 'contado' or cliente_id is not null),
  check (estado <> 'anulada' or motivo_anulacion is not null)
);

create table venta_items (
  id               bigint generated always as identity primary key,
  venta_id         bigint not null references ventas(id),
  variante_id      bigint not null references variantes(id),
  ubicacion_id     bigint not null references ubicaciones(id),   -- de dónde sale
  cantidad         integer not null check (cantidad > 0),
  precio_lista     numeric(12,2) not null,
  precio_unitario  numeric(12,2) not null check (precio_unitario >= 0),
  costo_unitario   numeric(12,2) not null,          -- solo propietario
  subtotal         numeric(12,2) generated always as (cantidad * precio_unitario) stored
);

create table unidades_serie (                     -- RN-46 (uso en fase 2)
  id             bigint generated always as identity primary key,
  variante_id    bigint not null references variantes(id),
  numero_serie   text not null unique,             -- serie o IMEI
  ubicacion_id   bigint references ubicaciones(id),
  estado         text not null default 'en_stock'
                   check (estado in ('en_stock','vendida','devuelta','recuperada')),
  venta_item_id  bigint references venta_items(id),
  creado_en      timestamptz not null default now()
);

-- ---------- 5. Créditos y cobranzas ----------
create table garantes (                           -- RN-55
  id            bigint generated always as identity primary key,
  ci            text not null unique,
  nombre        text not null,
  celular       text not null,
  direccion     text not null,                    -- domicilio, siempre obligatorio
  empleador     text,
  foto_ci_path  text,                             -- opcional, bucket privado
  creado_por    uuid references perfiles(id),
  creado_en     timestamptz not null default now()
);

create sequence seq_contrato;
create table creditos (
  id                     bigint generated always as identity primary key,
  numero_contrato        integer not null unique default nextval('seq_contrato'),
  venta_id               bigint not null unique references ventas(id),
  cliente_id             bigint not null references clientes(id),
  monto_total            numeric(12,2) not null check (monto_total > 0),   -- a precio de crédito
  a_cuenta               numeric(12,2) not null default 0 check (a_cuenta >= 0),   -- RN-31
  monto_financiado       numeric(12,2) generated always as (monto_total - a_cuenta) stored,
  estado                 text not null default 'activo'
                           check (estado in ('activo','pagado','incobrable','anulado')),
  aprobado_por           uuid not null references perfiles(id),           -- RN-18
  garante_id             bigint references garantes(id),   -- RN-55: se pide siempre; null solo con referencia familiar
  documentos_archivados  boolean not null default false,                  -- RN-17
  contrato_pdf_path      text,                                            -- RN-50
  notas                  text,
  creado_en              timestamptz not null default now(),
  check (a_cuenta < monto_total)
);

create table planes_pago (                        -- RN-21, RN-28 (versionado)
  id                   bigint generated always as identity primary key,
  credito_id           bigint not null references creditos(id),
  version              smallint not null,
  modalidad            text not null check (modalidad in ('diaria','semanal','quincenal','mensual')),
  numero_cuotas        smallint not null check (numero_cuotas > 0),
  fecha_primera_cuota  date not null,
  monto_plan           numeric(12,2) not null check (monto_plan > 0),   -- saldo repartido
  vigente              boolean not null default true,
  motivo               text,                                            -- obligatorio al reprogramar
  creado_por           uuid not null references perfiles(id),
  creado_en            timestamptz not null default now(),
  unique (credito_id, version),
  check (version = 1 or motivo is not null)
);
create unique index un_plan_vigente on planes_pago (credito_id) where vigente;

create table cuotas_credito (
  id                 bigint generated always as identity primary key,
  plan_id            bigint not null references planes_pago(id),
  numero             smallint not null,
  fecha_vencimiento  date not null,
  monto              numeric(12,2) not null check (monto > 0),
  unique (plan_id, numero)
);

create table cargos_mora (                        -- RN-27, RN-49
  id                  bigint generated always as identity primary key,
  cuota_id            bigint not null references cuotas_credito(id),
  monto               numeric(12,2) not null check (monto > 0),
  fecha               date not null,
  dias_atraso         integer not null,
  condonado           boolean not null default false,
  condonado_por       uuid references perfiles(id),
  condonado_en        timestamptz,
  motivo_condonacion  text,
  check (not condonado or motivo_condonacion is not null)
);

create sequence seq_recibo;
create table pagos_credito (                      -- RN-23, RN-25
  id                bigint generated always as identity primary key,
  numero_recibo     integer not null unique default nextval('seq_recibo'),
  credito_id        bigint not null references creditos(id),
  monto             numeric(12,2) not null check (monto > 0),
  medio_pago        text not null check (medio_pago in ('efectivo','qr')),
  es_a_cuenta       boolean not null default false,
  aplicar_a         text not null default 'cuotas_e_intereses'
                      check (aplicar_a in ('solo_cuotas','cuotas_e_intereses')),   -- RN-51
  fecha_pago        timestamptz not null default now(),
  registrado_por    uuid not null references perfiles(id),
  anulado           boolean not null default false,
  anulado_por       uuid references perfiles(id),
  anulado_en        timestamptz,
  motivo_anulacion  text,
  notas             text,
  check (not anulado or motivo_anulacion is not null)
);

create table pago_aplicaciones (                  -- RN-51: a qué se aplicó cada pago
  id             bigint generated always as identity primary key,
  pago_id        bigint not null references pagos_credito(id),
  cuota_id       bigint references cuotas_credito(id),
  cargo_mora_id  bigint references cargos_mora(id),
  monto          numeric(12,2) not null check (monto > 0),
  check (num_nonnulls(cuota_id, cargo_mora_id) = 1)
);

-- ---------- 6. Proveedores, pedidos y recepción ----------
create sequence seq_pedido;
create table pedidos_proveedor (
  id              bigint generated always as identity primary key,
  numero          integer not null unique default nextval('seq_pedido'),
  proveedor_id    bigint not null references proveedores(id),
  estado          text not null default 'borrador' check (estado in ('borrador','enviado',
                    'recibido_parcial','recibido','cerrado_con_faltantes','cancelado')),
  fecha_pedido    date,
  fecha_esperada  date,
  canal           text check (canal in ('whatsapp','llamada','visita','catalogo')),          -- RN-57
  condicion_pago  text not null default 'contado' check (condicion_pago in ('contado','credito')),  -- RN-58
  fecha_pago_acordada date,                     -- si es a crédito
  pagado          boolean not null default false,
  pagado_en       date,
  notas           text,
  creado_por      uuid not null references perfiles(id),
  enviado_en      timestamptz,
  creado_en       timestamptz not null default now()
);

create table pedido_items (
  id                 bigint generated always as identity primary key,
  pedido_id          bigint not null references pedidos_proveedor(id),
  variante_id        bigint references variantes(id),
  descripcion_libre  text,                         -- producto nuevo aún no creado
  cantidad_pedida    integer not null check (cantidad_pedida > 0),
  costo_unitario     numeric(12,2),
  check (variante_id is not null or descripcion_libre is not null)
);

create table recepciones (
  id            bigint generated always as identity primary key,
  pedido_id     bigint references pedidos_proveedor(id),   -- null = sin pedido (RN-34)
  proveedor_id  bigint not null references proveedores(id),
  ubicacion_id  bigint not null references ubicaciones(id),  -- tienda o depósito
  recibido_por  uuid not null references perfiles(id),
  fecha         timestamptz not null default now(),
  foto_path     text,
  notas         text
);

create table recepcion_items (                    -- RN-35
  id                 bigint generated always as identity primary key,
  recepcion_id       bigint not null references recepciones(id),
  pedido_item_id     bigint references pedido_items(id),
  variante_id        bigint references variantes(id),
  cantidad_recibida  integer not null check (cantidad_recibida >= 0),
  cantidad_aceptada  integer not null check (cantidad_aceptada >= 0),
  resultado          text not null check (resultado in ('conforme','faltante','sobrante',
                       'distinto','danado','no_pedido')),
  observacion        text,
  check (cantidad_aceptada <= cantidad_recibida)
);

create table reclamos_proveedor (                 -- RN-36
  id                 bigint generated always as identity primary key,
  proveedor_id       bigint not null references proveedores(id),
  pedido_id          bigint references pedidos_proveedor(id),
  recepcion_item_id  bigint references recepcion_items(id),
  tipo               text not null check (tipo in ('faltante','sobrante','distinto','danado')),
  cantidad           integer not null check (cantidad > 0),
  estado             text not null default 'abierto' check (estado in ('abierto','reclamado',
                       'repuesto','descontado','devuelto','aceptado')),
  resolucion         text,
  abierto_en         timestamptz not null default now(),
  cerrado_en         timestamptz,
  cerrado_por        uuid references perfiles(id)
);

-- ---------- 7. Devoluciones (uso en fase 2) ----------
create table devoluciones (
  id              bigint generated always as identity primary key,
  venta_id        bigint not null references ventas(id),
  tipo            text not null check (tipo in ('cambio','reembolso','reduce_saldo')),
  monto           numeric(12,2) not null default 0,
  motivo          text not null,
  autorizado_por  uuid references perfiles(id),
  creado_por      uuid not null references perfiles(id),
  creado_en       timestamptz not null default now()
);

create table devolucion_items (
  id              bigint generated always as identity primary key,
  devolucion_id   bigint not null references devoluciones(id),
  venta_item_id   bigint not null references venta_items(id),
  cantidad        integer not null check (cantidad > 0),
  vuelve_a_stock  boolean not null default true
);

-- ---------- 8. Auditoría (RN-43) ----------
create table auditoria (
  id           bigint generated always as identity primary key,
  tabla        text not null,
  registro_id  text not null,
  accion       text not null check (accion in ('INSERT','UPDATE','DELETE')),
  antes        jsonb,
  despues      jsonb,
  usuario_id   uuid default auth.uid(),
  creado_en    timestamptz not null default now()
);

-- ---------- Índices ----------
create index on productos using gin (nombre gin_trgm_ops);
create index on variantes using gin (color gin_trgm_ops);
create index on variantes (producto_id);
create index on movimientos_inventario (variante_id, creado_en desc);
create index on creditos (cliente_id) where estado = 'activo';
create index on cuotas_credito (plan_id, fecha_vencimiento);
create index on pagos_credito (credito_id) where not anulado;
create index on clientes using gin (nombre gin_trgm_ops);

-- ---------- Generación de cuotas (RN-47, RN-48) ----------
create function generar_cuotas(p_plan_id bigint) returns void
language plpgsql as $$
declare
  pl    planes_pago%rowtype;
  base  numeric(12,2);
  f     date;
begin
  select * into pl from planes_pago where id = p_plan_id;
  base := trunc(pl.monto_plan / pl.numero_cuotas);      -- cuotas en Bs enteros
  for i in 1..pl.numero_cuotas loop
    f := case pl.modalidad
           when 'diaria'    then pl.fecha_primera_cuota + (i - 1)
           when 'semanal'   then pl.fecha_primera_cuota + 7 * (i - 1)
           when 'quincenal' then pl.fecha_primera_cuota + 15 * (i - 1)
           when 'mensual'   then (pl.fecha_primera_cuota + make_interval(months => i - 1))::date
         end;                                           -- 31 ene + 1 mes = 28/29 feb
    insert into cuotas_credito (plan_id, numero, fecha_vencimiento, monto)
    values (p_plan_id, i, f,
            case when i = pl.numero_cuotas
                 then pl.monto_plan - base * (pl.numero_cuotas - 1)   -- la última absorbe
                 else base end);
  end loop;
end $$;
-- Ejemplo del contrato: monto_plan 14.500, 6 cuotas mensuales -> 5 x 2.416 + 1 x 2.420

-- ---------- Vistas ----------
create view v_stock with (security_invoker = true) as
select v.id as variante_id, p.nombre as producto, v.color, v.presentacion, v.medida,
       coalesce(sum(s.cantidad) filter (where u.tipo = 'tienda'), 0)   as en_tienda,
       coalesce(sum(s.cantidad) filter (where u.tipo = 'deposito'), 0) as en_deposito,
       coalesce(sum(s.cantidad), 0) as total,
       v.stock_minimo
from variantes v
join productos p on p.id = v.producto_id
left join stock_ubicacion s on s.variante_id = v.id
left join ubicaciones u on u.id = s.ubicacion_id
where v.activo
group by v.id, p.nombre;

create view v_por_reponer with (security_invoker = true) as
select * from v_stock where total <= stock_minimo;

create view v_cuotas with (security_invoker = true) as         -- solo plan vigente
with hoy as (select (now() at time zone 'America/La_Paz')::date as d),
pagado as (select a.cuota_id, sum(a.monto) as total
           from pago_aplicaciones a join pagos_credito p on p.id = a.pago_id
           where not p.anulado and a.cuota_id is not null group by a.cuota_id),
mora as (select c.cuota_id,
                sum(c.monto) - coalesce(sum(ap.pagado), 0) as pendiente
         from cargos_mora c
         left join lateral (select sum(a.monto) as pagado
                            from pago_aplicaciones a join pagos_credito p on p.id = a.pago_id
                            where a.cargo_mora_id = c.id and not p.anulado) ap on true
         where not c.condonado group by c.cuota_id)
select q.id as cuota_id, pl.credito_id, q.numero, q.fecha_vencimiento, q.monto,
       coalesce(pg.total, 0)           as pagado,
       q.monto - coalesce(pg.total, 0) as pendiente,
       coalesce(m.pendiente, 0)        as mora_pendiente,
       case when coalesce(pg.total, 0) >= q.monto then 'pagada'
            when q.fecha_vencimiento < hoy.d     then 'atrasada'
            else 'pendiente' end       as estado
from cuotas_credito q
join planes_pago pl on pl.id = q.plan_id and pl.vigente
cross join hoy
left join pagado pg on pg.cuota_id = q.id
left join mora m on m.cuota_id = q.id;

create view v_cartera with (security_invoker = true) as        -- "¿quién me debe?"
with hoy as (select (now() at time zone 'America/La_Paz')::date as d),
pagos as (select credito_id, sum(monto) as total
          from pagos_credito where not anulado group by credito_id),
intereses as (select pl.credito_id, sum(c.monto) as total
              from cargos_mora c
              join cuotas_credito q on q.id = c.cuota_id
              join planes_pago pl on pl.id = q.plan_id
              where not c.condonado group by pl.credito_id),
devol as (select venta_id, sum(monto) as total
          from devoluciones where tipo = 'reduce_saldo' group by venta_id),
cuotas as (select credito_id,
                  count(*) filter (where estado = 'atrasada')             as cuotas_atrasadas,
                  min(fecha_vencimiento) filter (where estado <> 'pagada') as proxima_cuota,
                  max(fecha_vencimiento)                                  as fecha_limite
           from v_cuotas group by credito_id),
base as (
  select c.id as credito_id, c.numero_contrato, c.cliente_id, cl.nombre, cl.celular,
         c.monto_total,
         coalesce(p.total, 0) as pagado,
         coalesce(i.total, 0) as intereses,
         c.monto_total + coalesce(i.total, 0) - coalesce(p.total, 0) - coalesce(d.total, 0) as saldo,
         coalesce(q.cuotas_atrasadas, 0) as cuotas_atrasadas,
         q.proxima_cuota, q.fecha_limite
  from creditos c
  join clientes cl on cl.id = c.cliente_id
  left join pagos p     on p.credito_id = c.id
  left join intereses i on i.credito_id = c.id
  left join devol d     on d.venta_id = c.venta_id
  left join cuotas q    on q.credito_id = c.id
  where c.estado = 'activo')
select b.*,
       case when b.saldo <= 0                      then 'pagado'
            when b.fecha_limite < hoy.d            then 'vencido'
            when b.cuotas_atrasadas > 0            then 'con_atraso'
            when b.proxima_cuota - hoy.d <= 3      then 'por_vencer'   -- configuracion.dias_por_vencer
            else 'al_dia' end as estado_cobranza
from base b cross join hoy;

create view v_historial_cliente with (security_invoker = true) as   -- RN-54, RN-56
select c.id as cliente_id, c.nombre,
  (select count(*) from creditos cr where cr.cliente_id = c.id)                        as creditos_total,
  (select count(*) from creditos cr where cr.cliente_id = c.id and cr.estado = 'activo') as creditos_activos,
  (select count(*) from v_cuotas q join creditos cr on cr.id = q.credito_id
    where cr.cliente_id = c.id and q.estado = 'atrasada')                              as cuotas_atrasadas_hoy,
  (select count(distinct m.cuota_id) from cargos_mora m
    join cuotas_credito qc on qc.id = m.cuota_id
    join planes_pago pl on pl.id = qc.plan_id
    join creditos cr on cr.id = pl.credito_id
    where cr.cliente_id = c.id)                                                        as cuotas_que_tuvieron_mora
from clientes c;

-- ---------- Seguridad (ejemplo) ----------
create function rol_actual() returns text
language sql stable security definer set search_path = public as $$
  select rol from perfiles where id = auth.uid() and activo
$$;

alter table variantes enable row level security;
create policy leer_variantes on variantes for select to authenticated
  using (rol_actual() is not null);
revoke select on variantes from authenticated;                -- quitar el permiso de tabla completa
grant select (id, producto_id, sku, color, presentacion, medida, precio_contado, precio_credito,
  a_cuenta_sugerida, stock_minimo, foto_path, activo) on variantes to authenticated;
-- Vendedor: sin costo_ultimo ni precio_minimo (RN-08, RN-11). Propietario y encargado
-- los leen con una función security definer, ej. precios_internos(variante_id).
revoke insert, update, delete on stock_ubicacion from authenticated;  -- stock solo vía funciones

alter table documentos_cliente enable row level security;
create policy ver_documentos on documentos_cliente for select to authenticated
  using (rol_actual() in ('propietario','encargado'));          -- RN-44
-- (repetir: habilitar RLS y políticas en TODAS las tablas)

-- ---------- Funciones transaccionales (a implementar) ----------
-- registrar_venta(cliente_id, tipo, medio_pago, items jsonb)  -> venta_id
--   items con variante, ubicación y precio; bloquea stock (FOR UPDATE), valida stock y
--   precio mínimo, crea venta, items y movimientos.
-- crear_credito(venta_id, a_cuenta, modalidad, numero_cuotas, fecha_primera_cuota) -> credito_id
--   valida RN-15, RN-16, RN-19 y RN-55, registra el pago a cuenta (puede ser 0),
--   crea plan v1 y llama generar_cuotas.
-- registrar_pago(credito_id, monto, medio_pago, aplicar_a) -> numero_recibo
--   aplica primero al capital de las cuotas (la más antigua primero) y luego a
--   los intereses, salvo aplicar_a = 'solo_cuotas' (RN-51); cierra si saldo = 0.
-- reprogramar_credito(credito_id, modalidad, numero_cuotas, fecha_primera_cuota, motivo)
--   desactiva el plan vigente y crea la versión siguiente con el saldo actual.
-- calcular_mora()   -- pg_cron diario: cron.schedule('mora', '30 4 * * *', ...)  (00:30 en Bolivia)
-- perdonar_interes(cargo_ids bigint[], motivo)                  (solo propietario)
-- transferir_stock(variante_id, cantidad, origen_id, destino_id)
-- recibir_pedido(pedido_id, ubicacion_id, items jsonb)         (RN-34..37)
-- cerrar_conteo(conteo_id) / aprobar_conteo(conteo_id)          (ajustes solo propietario)
-- anular_venta(venta_id, motivo) / anular_pago(pago_id, motivo) (solo propietario)
