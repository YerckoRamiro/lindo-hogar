# Historial de versiones — Análisis de requerimientos Lindo Hogar

Documento vivo (siempre la última versión): https://claude.ai/artifact/5vux7Dj4pfnHgYQ5LPCcbN
Cada versión cerrada se guarda en `docs/analisis/` como `.docx` y `.md`. El esquema de base de datos de cada versión se guarda en `db/`.

| Versión | Fecha | Reglas (RN) | RF en MVP | Tablas | Archivos |
| --- | --- | --- | --- | --- | --- |
| **3.1** | 27/11/2026 | 61 vigentes (47 confirmadas) | 41 | 36 (sin cambios) | `docs/analisis/Analisis_Requerimientos_v3.1.md`; SQL sigue en `db/schema_v3.0.sql` |
| 3.0 | 26/11/2026 | 61 vigentes (46 confirmadas) | 40 | 36 | `docs/analisis/Analisis_Requerimientos_v3.0.docx`, `.md`, `db/schema_v3.0.sql`, `db/erd_v3.0.md` |
| 2.1 | 26/11/2026 | 59 (39 confirmadas) | 39 | 32 | `docs/analisis/Analisis_Requerimientos_v2.1.docx`, `.md`, `db/schema_v2.1.sql` |
| 2.0 | 26/11/2026 | 52 (25 confirmadas) | 35 | 31 | Solo en el historial del documento vivo |
| 1.0 | 26/11/2026 | 44 (13 confirmadas) | 30 | 23 | Solo en el historial del documento vivo |

## Código

| Versión | Fecha | Contenido |
| --- | --- | --- |
| **1.0.3** | 05/12/2026 | El error de conexión distingue "sin internet" de "el servidor no responde" (p. ej. Supabase pausado); tarea que mantiene activa la base. |
| 1.0.2 | 27/11/2026 | Segunda revisión: permisos por rol y reglas probados; "Olvidé mi contraseña"; cerrar pedido con faltantes ajusta la deuda; mensajes de error claros. |
| 1.0.1 | 27/11/2026 | Revisión en el navegador de la app publicada: búsqueda sin tildes, arreglos en Apartados, Entregas, Créditos y en el celular. |
| 1.0.0 | 27/11/2026 | Etapa 5 (MVP completo): contrato con el formato de la tienda, recibos y nota de venta imprimibles en PDF, montos en letras, página de Configuración, respaldo diario cifrado, preparación para Cloudflare Pages. |
| 0.4.0 | 27/11/2026 | Etapa 4: apartados, entregas a domicilio, cambios de producto, historial de ventas con anulación, avisos en Inicio. |
| 0.3.0 | 27/11/2026 | Etapa 3: proveedores, recepción con conteo y reclamos automáticos, deudas y pagos a proveedores, catálogo y precios, ajuste de stock, conteo físico, caja y reportes. |
| 0.2.0 | 27/11/2026 | Etapa 2: funciones de venta (contado o crédito), cobro, más plazo y anulación; pantallas Vender, Créditos y Clientes. |
| 0.1.0 | 27/11/2026 | Etapa 1: base de datos en Supabase (36 tablas, 6 vistas, RLS en todas), inicio de sesión con roles, 12 productos de prueba, app PWA con marca (login, inicio, inventario, usuarios). |

### [Código 1.0.3] — 05/12/2026 · Mensaje de conexión
- El proyecto de Supabase (plan gratis) se pausó solo tras 7 días sin uso y la app mostraba "Sin conexión a internet" aunque el equipo tenía internet. Se reactivó desde Supabase sin pérdida de datos.
- `esErrorDeConexion()` y `mensajeConexion()` en `lib/datos.ts`: si el navegador está sin red dice "Sin conexión a internet"; si hay red y el servidor no responde dice "No se pudo conectar con el servidor del sistema…". Lo usan `mensajeError()` y el Login.
- **Para evitar la pausa:** tarea `.github/workflows/mantener-activo.yml` que consulta la base cada 3 días con la llave publicable; si la base no responde, la ejecución sale en rojo y GitHub avisa por correo.

### [Código 1.0.2] — 27/11/2026 · Segunda revisión
Probado con usuarios simulados de cada rol (dentro de transacciones que se deshacen, sin dejar datos): registro de cuenta nueva (queda vendedor pendiente), dueña, encargado, vendedor, cuenta pendiente y acceso anónimo. 50 comprobaciones; todas las reglas bloquean lo que deben: rebaja > Bs 100, rebaja > Bs 50 sin la dueña, segundo producto a crédito, cliente con cuota atrasada, a cuenta < Bs 500 (encargado), sin documentos, serie inexistente, sin stock, abono mayor al saldo o negativo; el vendedor no ve costos, no aprueba créditos, no anula, no cambia precios, stock, configuración ni su propio rol; el encargado no ve ganancia ni valor del inventario. En el navegador: cancelar apartado (libera el stock), recibo de apartado, editar cliente, configuración, reportes por fechas, menú de computadora, app instalable.
- **Olvidé mi contraseña:** en la pantalla de ingreso; llega un enlace al correo y se crea la contraseña nueva (pantalla `NuevaClave`). Ya no hace falta que la dueña la restablezca.
- **Cerrar con faltantes** (migración `1000`, función `cerrar_pedido_con_faltantes`): la deuda con el proveedor queda solo por lo que llegó en buen estado. Antes seguía siendo el total pedido. Si ya se pagó de más, lo avisa. Migración `1010`: un disparador hace el mismo ajuste aunque el cambio de estado venga de una versión vieja de la app guardada en el celular, y recalculó los pedidos ya cerrados.
- Guía en los reclamos: el producto cambiado entra con «Recibir mercadería»; si no se repone, «Cerrar con faltantes».
- **Mensajes de error claros:** sin internet, sesión vencida, carnet repetido, sin permiso, dato no válido. Al ingresar: correo ya registrado, demasiados intentos.

### [Código 1.0.1] — 27/11/2026 · Revisión en el navegador
Probado en https://lindo-hogar.pages.dev con la cuenta de la dueña: venta al contado con serie y rebaja, venta a crédito con cliente y garante nuevos, abono, anulación de pago, más plazo, apartado (crear, abonar, completar), cambio de producto, entrega, anulación de venta, pedido a proveedor con recepción parcial y reclamo, pago a proveedor, conteo físico, alta de producto, variante, ajuste de stock y precios, contrato, recibo y nota de venta. Las 61 consultas de las pantallas se cotejaron con las columnas de la base.
- **Búsqueda sin tildes:** "comoda" encuentra "Cómoda" en Vender, Stock, Catálogo, Clientes, Créditos, Ventas, Pedidos, Conteo y al elegir productos. Clientes se buscan con la columna nueva `clientes.busqueda` (migración `0900_busqueda_sin_tildes`).
- **Apartados:** la lista de pagos se actualiza después de un abono; al crear un apartado se abre su detalle (para imprimir el recibo del adelanto); al completarlo aparece el enlace a la venta y a la nota de venta (antes desaparecía sin aviso).
- **Entregas:** "Cambiar fecha" usa un calendario. Antes pedía escribir aaaa-mm-dd y, si se escribía 30/11/2026, no hacía nada.
- **Créditos:** el aviso del último recibo se borra al anular un pago; una cuota con abono parcial dice "Pagada en parte"; los campos de "Dar más plazo" tienen nombre.
- **Celular:** "Bs" y el monto ya no se parten en dos líneas; las tablas se desplazan de lado en vez de cortarse.
- **Formulario de cliente:** cada campo está unido a su nombre (tocar el nombre activa el campo; mejor para lectores de pantalla).

### [Código 1.0.0] — 27/11/2026
- Migración `0800_contrato`: dirección, celulares y propietario en `configuracion.tienda`; `plantilla_contrato` y `clausula_contrato` con el texto del contrato actual (N8).
- **Contrato:** mismo formato que el de papel (cabecera de la tienda, "CUENTA DE …", tabla de productos, total / a cuenta / saldo / cuota, texto, cláusula legal, firmas "Entregué conforme" y "Recibí conforme"), más N° de serie, garante y un plan de pagos con columnas para anotar y firmar cada pago.
- **Recibos** de abono, a cuenta y apartado, con monto en letras ("… 00/100 Bolivianos") y saldo después del pago. **Nota de venta** con rebaja y N° de factura del talonario.
- Botones para imprimir en Vender, Ventas, Créditos y Apartados. Se imprime o guarda como PDF desde el navegador del celular o la PC.
- **Configuración** (dueña): datos de la tienda, texto del contrato y límites (rebajas, a cuenta mínimo, productos a crédito, horas de cambio, días de apartado).
- **Respaldo** con GitHub Actions: pg_dump 17, cifrado AES-256. Copia diaria guardada 30 días y copia mensual (día 1) guardada para siempre en Releases.
- `app/public/_redirects` y guía `docs/operacion/Publicar_y_Respaldar.md` (Cloudflare Pages, URLs de Supabase Auth, instalar la app, restaurar un respaldo).

### [Código 0.4.0] — 27/11/2026
- Migración `0700_apartados_entregas_cambios`: `apartado_items.precio_lista`; `crear_apartado` (reserva stock, rebaja con las mismas reglas, adelanto menor al total, vence en `dias_apartado`), `abonar_apartado`, `completar_apartado` (cobra el saldo, pide series y crea la venta al contado), `cancelar_apartado` (libera la reserva), vista `v_apartados` (marca vencidos); `programar_entrega`; `registrar_cambio` (24 h, mismo valor, devuelve stock o lo marca con falla, mueve series). En `v_caja`, "Pago de apartado".
- Pantallas: Ventas (historial por fecha, detalle con series, cambio de producto, programar entrega, anular), Apartados (nuevo, abonos, completar con series, cancelar, recordatorio por WhatsApp), Entregas (hoy, atrasadas, en camino, entregado con quién recibió, cambiar fecha, aviso por WhatsApp). Inicio avisa entregas del día y apartados por vencer. En la computadora el menú "Ventas" abre el historial.
- Probado en PostgreSQL local: apartar reserva 1 unidad (disponible 5 → 4), abono mayor al saldo rechazado, completar sin serie rechazado y con serie crea la venta con su rebaja; cambio de cómoda blanca por wengué OK; cambio por producto de otro valor rechazado.

### [Código 0.3.0] — 27/11/2026
- Migración `0600_proveedores_y_reportes`: total del pedido automático; `recibir_pedido` (stock, costo, números de serie y un reclamo por cada diferencia: faltante, sobrante, dañado o distinto); `registrar_pago_proveedor`; `ajustar_stock` con motivo; `aprobar_conteo`; `transferir_stock`; `reporte_ventas` (ganancia y valor del inventario solo para la dueña); vista `v_caja`. Se pueden quitar ítems de un pedido en borrador.
- Migración `0610`: si un pedido llega en varias entregas, cada una se compara con lo que falta llegar.
- Pantallas: Proveedores (pedidos, nuevo pedido, recepción con recuento obligatorio si no cuadra, reclamos, proveedores, deudas), Catálogo y precios (productos, variantes, costos, stock), Conteo físico, Caja del día, Reportes por período.
- Probado en PostgreSQL local: recepción 3 de 4 + 1 dañado → 2 reclamos y pedido "recibido en parte"; segunda entrega completa → "recibido" sin reclamos nuevos; pago mayor a la deuda rechazado.

### [Código 0.2.0] — 27/11/2026
- Migración `0500_ventas_y_cobros`: `registrar_venta` en una sola transacción (stock con bloqueo, rebaja ≤ Bs 50 libre / ≤ 100 dueña, series obligatorias en productos que las llevan, límite de productos, cuotas atrasadas, a cuenta mínimo, documentos, plan y cuotas, pago a cuenta, entrega). `registrar_pago` aplica a la cuota más antigua y cierra el crédito al llegar a 0. `dar_mas_plazo` crea un plan nuevo con el saldo, sin recargo. `anular_pago` y `anular_venta` (devuelve stock y series).
- `entregas.costo_envio` (N17).
- Pantallas: Vender (productos, rebaja, series, cliente, garante, simulación de cuotas, factura de talonario, entrega), Créditos (lista por estado, abono con recibo, cuotas, pagos, más plazo, anular, recordatorio por WhatsApp), Clientes (lista, alta, edición, historial, créditos).
- Probado en PostgreSQL local: 14.500 en 6 cuotas = 5 × 2.416 + 2.420; vendedor bloqueado en rebaja > Bs 50 y en crédito; límite de 1 producto; abono mayor al saldo rechazado.

### [Código 0.1.0] — 27/11/2026
- Proyecto Supabase `lindo-hogar` creado y migrado desde `db/schema_v3.0.sql`.
- Cambio de esquema: `movimientos_inventario.usuario_id` acepta null para la carga inicial del sistema.
- Seguridad: lectura por rol, escritura directa solo en catálogo (dueña), clientes (todos), proveedores/pedidos/conteos (dueña y encargado); dinero y stock solo por funciones. Auditoría automática de perfiles, configuración, variantes, clientes, ventas, créditos, planes y pagos.
- Aclaración del negocio: una venta es solo **al contado** o **a crédito**.
- Marca aplicada: colores, Nunito, símbolo LH en SVG, íconos de la app.

## Diseño del sistema

| Versión | Fecha | Contenido | Archivos |
| --- | --- | --- | --- |
| **Diseño 1.2** | 27/11/2026 | Venta sin elegir ubicación, con número de serie, factura de talonario y costo de envío. | `docs/diseno/Diseno_Sistema_v1.2.md` |
| Diseño 1.1 | 26/11/2026 | Diagramas ajustados a las respuestas oficiales: sin mora, con apartados, entregas, rebaja de Bs 50/100, límite de productos y deuda con proveedores. 15 diagramas Mermaid. | `docs/diseno/Diseno_Sistema_v1.1.md`, `db/erd_v3.0.md` |
| Diseño 1.0 | 26/11/2026 | 8 secciones con 13 diagramas Mermaid: casos de uso, procesos de venta, cobranza y compras, estados (crédito, cuota, pedido, reclamo), secuencias (venta a crédito, abono, mora nocturna), mapa de pantallas, modelo entidad-relación | `docs/diseno/Diseno_Sistema_v1.0.md`, `db/erd_v2.1.md` |

### [Diseño 1.1] — 26/11/2026

- **Casos de uso:** se quitan "calcular mora" y "perdonar intereses", y el actor Sistema. Se agregan apartados, entregas, cliente fijo y abonos a proveedores.
- **Venta:**
  - Rebaja de más de Bs 50 pide autorización (tope Bs 100).
  - Nueva rama de apartado y nueva decisión de entrega a domicilio.
  - Control del límite de productos y a cuenta desde Bs 500.
- **Cobranza:** rehecha sin intereses. Las opciones son esperar, dar más plazo o recuperar el producto.
- **Compras:** conteo al recibir con recuento, cambio de producto como resolución normal y deuda pagada en abonos.
- **Estados:** la cuota ya no tiene "con mora". Se agregan los estados de apartado y de entrega a domicilio.
- **Secuencias:** el abono ya no toca intereses. "Cálculo de mora" se reemplaza por "Apartar un producto".
- **Pantallas:** se agregan entregas del día, apartados por vencer, apartado en Vender, y Entregas y apartados en Más.
- **Modelo entidad-relación:** regenerado desde el esquema v3.0.

### [Diseño 1.0] — 26/11/2026

- **Decisión:** la venta a crédito es una sola llamada, `registrar_venta` con los datos del crédito. Reemplaza a `crear_credito` por separado, para que venta, stock, cuotas y pago a cuenta se guarden en una sola transacción.
- **Nueva función:** `simular_plan`, que calcula cuotas y fechas sin guardar nada, para mostrarlas antes de confirmar.
- **Navegación:** 5 pestañas fijas (Inicio, Stock, Vender, Cobrar, Más) y un asistente de crédito en 5 pasos. El vendedor completa hasta el paso 2; aprueba el encargado o el dueño.
- **Pantalla de inicio por rol:** el vendedor no ve montos de dinero y el encargado no ve costos.

---

## [3.1] — 27/11/2026

**Origen:** respuestas a N4, N6, N7, N8, N10, N14 y N17.

- **Cliente fijo (N14):** es el que viene regularmente. Lo decide la dueña o quien aprueba el crédito (RN-54).
- **Costo de envío (N17):** no es fijo; se anota en cada entrega (RN-61).
- **Armado / para armar (N4):** mismo precio (RN-02).
- **Número de serie (N6):** se anota siempre, así que pasa al MVP (RN-46 confirmada, RF-44 MVP).
- **Ubicación (N7):** la tienda y la mercadería están en el mismo lugar, así que al vender no se elige ubicación. La app usa la ubicación principal automáticamente (RN-12, RF-08).
- **Contrato (N8):** por ahora el formato actual; luego cambiará. La plantilla debe ser fácil de cambiar.
- **Factura (N10):** talonario físico. Se retira la factura electrónica (RF-39); el sistema solo anota el número.
- **Supuestos aceptados:** N3, N5, N13, N15, N16 y N18 no se respondieron porque el negocio está de acuerdo con el supuesto de Claude. Quedan en uso con la etiqueta **⚠ Supuesto — revisar**. N5: el resaltado amarillo no tiene efecto en el sistema.
- **Inicio de sesión y dispositivos:** PWA responsive para celular y computadora, cuentas individuales creadas por la dueña (CLAUDE.md §7c).

---

## [3.0] — 26/11/2026

**Origen:** respuestas oficiales del negocio a las 30 preguntas. Reemplazan a las anteriores donde no coinciden; lo que no respondieron se toma de las rondas anteriores.

### Agregado
- **Rebaja fija:** hasta Bs 50 por producto sin permiso; de Bs 50 a 100 con autorización de la dueña; más de Bs 100 bloqueado (`venta_items.rebaja`) (RN-11, RF-09).
- **Apartados** (separar un producto con adelanto): `apartados`, `apartado_items`, `apartado_pagos` y `stock_ubicacion.reservado` (RN-60, RF-49).
- **Entregas a domicilio:** `entregas` (RN-61, RF-50).
- **Deuda con proveedores:** `pagos_proveedor` y `v_deuda_proveedores`; las compras se hacen a crédito por defecto (RN-58, RF-48).
- **Cliente fijo** y límite de productos a crédito: 6 para el cliente fijo, 1 para los demás (`clientes.es_cliente_fijo`) (RN-54, RF-51).
- **Material** en la variante (RN-02).
- **Conteo al recibir**, con recuento si no cuadra (RN-62).
- Medio de pago **transferencia**.
- Preguntas nuevas N13 a N18.

### Cambiado
- **Sin intereses por atraso:** el saldo es lo acordado menos lo pagado (RN-22, RN-27).
- **Reprogramar** pasa a llamarse "dar más plazo": plan nuevo sin recargo (RN-28).
- **A cuenta:** mínimo Bs 500; sugerido por producto entre Bs 500 y 3.000. Ya no se permite 0 (RN-31).
- **Stock mínimo** por defecto: 1 (RN-03).
- **Factura con NIT** (antes CI) (RN-53).
- **Cambios:** solo de producto, dentro de 24 horas, sin devolución de dinero (RN-38).
- Tienda y **varios depósitos** (RN-45).
- **Reclamo al proveedor:** lo normal es que cambie el producto (estado `cambiado`) (RN-36).
- **Incobrable:** se recupera el producto (RN-30).
- **Pagos:** solo se aplican a cuotas, sin intereses (RN-51).

### Eliminado
- `cargos_mora`, el cálculo nocturno con `pg_cron`, perdonar intereses (RN-49, RF-42 y RF-43 retirados).
- `variantes.precio_minimo` (reemplazado por la rebaja fija).
- `pagos_credito.aplicar_a` y `pago_aplicaciones.cargo_mora_id`.
- Las preguntas N1, N9 y N12.

---

## [2.1] — 26/11/2026

**Origen:** tercera y cuarta ronda de respuestas del dueño (Parte 2 del cuestionario, más N2 y N9).
**Preguntas respondidas:** P3, P4, P8, P10, P12, P13, P17, P18, P21, P22, P24, P26, P27, N2, N9, N11.

### Agregado
- **Garantes:** tabla `garantes` y `creditos.garante_id`. Siempre se pide garante, con CI, celular y dirección de domicilio obligatorios (RN-55, RF-46).
- **Familiar de referencia** obligatorio en todo cliente (`clientes.referencia_nombre`, `referencia_telefono` NOT NULL) (RN-15).
- **Historial de pagos del cliente** visible al aprobar: vista `v_historial_cliente` (RN-56, RF-45).
- **Facturación:** el cliente guarda CI o NIT y razón social; la venta registra número de factura (RN-53, RF-47). La emisión electrónica sigue en fase 3.
- **Proveedores:** canal del pedido (WhatsApp, llamada, visita, catálogo) y condición de pago (contado o crédito con fecha) (RN-57, RN-58, RF-48).
- **Recordatorios por WhatsApp** enfocados en clientes con cuotas atrasadas (RN-59, RF-19).
- **Pagos:** opción `aplicar_a` = "solo cuotas" o "cuotas e intereses" (RN-51).
- Monto a cuenta sugerido por variante (`variantes.a_cuenta_sugerida`).
- Categorías iniciales propuestas: Dormitorio, Living, Línea blanca, Electrónica.

### Cambiado
- **Medios de pago:** solo efectivo y QR, siempre con recibo (RN-12, RN-25).
- **Monto a cuenta:** ya no hay % mínimo; lo acuerda quien aprueba y puede ser 0 (RN-31).
- **Varios créditos:** permitidos si no hay cuotas atrasadas y hay buen historial (RN-19, RN-54).
- **Aplicación de pagos:** primero a cuotas (la más antigua), después a intereses (RN-51).
- **Precio a crédito:** confirmado fijo por variante; las cuotas las acuerda el encargado (RN-52).
- **Vendedor:** solo ve precios públicos, stock y características; no ve costo ni precio mínimo (RN-08, RN-11).
- **Color** opcional en la variante (un televisor no tiene color) (RN-02).
- **Stock mínimo** por defecto: 2 unidades (RN-03).
- RN-37 (entregas parciales) confirmada.

### Eliminado
- Límite de crédito por cliente (`clientes.limite_credito`): no hay monto máximo (RN-20).
- Configuración `a_cuenta_min_pct`.
- Medios de pago transferencia y tarjeta.

### Pendiente
- Bloqueante para intereses: **N1** (cómo se calcula el interés por mora).
- La dueña responderá: P1 (rebajas), P23 (incobrables), P25 (pedidos mal entregados), N12 (buen historial).
- No bloqueantes: P5, P28, P29, P31, P32, N3–N8, N10.

---

## [2.0] — 26/11/2026

**Origen:** primera ronda de respuestas del dueño, foto del cuaderno de inventario y foto de un contrato de crédito.
**Preguntas respondidas:** P2, P6, P7, P9, P11, P14, P15, P16, P19, P20, P30.

### Agregado
- **Stock por ubicación** (tienda y depósito) y transferencias: `ubicaciones`, `stock_ubicacion`, `transferencias` (RN-45, RF-40).
- **Plan de pagos** obligatorio y versionado: `planes_pago`, modalidad diaria/semanal/quincenal/mensual, función `generar_cuotas` con redondeo en la última cuota (RN-21, RN-47, RN-48).
- **Intereses por mora** por cuota, acumulables y perdonables: `cargos_mora`, cálculo diario con `pg_cron` (RN-27, RN-49, RF-42, RF-43).
- **Aplicación de pagos** a cuotas e intereses: `pago_aplicaciones`.
- **Contrato de crédito** en PDF con el formato actual (RN-50, RF-41).
- **Conteo físico** guiado: `conteos_fisicos`, `conteo_items` (RF-32 pasa al MVP).
- Números de serie / IMEI: `unidades_serie` (uso en fase 2).
- Vistas `v_stock`, `v_cuotas`; `v_cartera` rehecha.
- Preguntas nuevas N1–N9.

### Cambiado
- Producto = tipo + marca + modelo; variante = color + presentación (armado / para armar) (RN-02).
- Dos precios por variante: contado y crédito, más costo (RN-08, RN-10).
- Reprogramar = nuevo plan de pagos; se guarda el anterior (RN-28).
- Documentos del cliente: archivados en físico, foto opcional (RN-17).
- Rol Encargado confirmado (RN-18).

### Eliminado
- Tabla `reprogramaciones_credito` (reemplazada por `planes_pago`).

---

## [1.0] — 26/11/2026

**Origen:** entrevista inicial con la dueña.

### Agregado
- 32 preguntas abiertas (P1–P32) con propuesta estándar para cada una.
- 44 reglas de negocio y matriz de permisos (Dueño, Encargado, Vendedor).
- 39 requerimientos funcionales (30 en el MVP) y 14 no funcionales.
- Stack: React + TypeScript + Vite (PWA) en Cloudflare, Supabase como backend. Vercel Hobby descartado por ser solo para uso no comercial.
- Esquema inicial de base de datos: 23 tablas, vistas `v_cartera` y `v_por_reponer`.
- Plan por fases del ciclo de vida.
