# CLAUDE.md — Sistema Lindo Hogar

Contexto del proyecto para quien programe con IA (Claude Code u otro asistente). Léelo completo antes de escribir código.

| Qué | Versión vigente | Dónde |
| --- | --- | --- |
| Código | **1.0.3** (MVP completo + 3 revisiones) | `app/`, `supabase/` |
| Análisis de requerimientos | **3.1** (27/11/2026) | `docs/analisis/Analisis_Requerimientos_v3.1.md` · vivo: https://claude.ai/artifact/5vux7Dj4pfnHgYQ5LPCcbN |
| Diseño del sistema (diagramas) | **1.2** | `docs/diseno/Diseno_Sistema_v1.2.md` · vivo: https://claude.ai/artifact/NXQYoCkwFxMBts44KdMYCL |
| Esquema SQL | **3.0** (36 tablas, probado en PostgreSQL 16) | `db/schema_v3.0.sql` |
| Modelo entidad-relación | **3.0** | `db/erd_v3.0.md` |
| Historial de cambios | — | `CHANGELOG.md` |

Si este archivo y los documentos vivos no coinciden, mandan los documentos vivos. Avisa la diferencia.

---

## 0. Estado del código (MVP completo: etapas 1 a 5 — 27/11/2026)

| Etapa | Contenido | Estado |
| --- | --- | --- |
| 1 | Base de datos, seguridad, inicio de sesión, inventario, usuarios | ✅ |
| 2 | Vender (contado o crédito), Cobrar (abonos, más plazo, anular), Clientes | ✅ |
| 3 | Proveedores (pedidos, recepción con conteo, reclamos, deudas y pagos), Catálogo y precios, ajuste de stock, Conteo físico, Caja, Reportes | ✅ |
| 4 | Historial de ventas (anular, cambio en 24 h, programar entrega), Apartados, Entregas, avisos en Inicio | ✅ |
| 5 | Contrato, recibos y nota de venta imprimibles (PDF), Configuración, respaldo diario cifrado, publicación en Cloudflare Pages | ✅ Publicada en https://lindo-hogar.pages.dev (falta activar el respaldo con sus 2 secretos) |

- **Supabase:** proyecto `lindo-hogar` (id `ijomyfdwwkfeaavyimxp`, São Paulo, plan gratis). Migraciones en `supabase/migrations/` (0100 esquema · 0200 seguridad · 0300 configuración · 0400 cerrar funciones · 0500 ventas y cobros · 0600 proveedores y reportes · 0610 recepción por entregas · 0700 apartados, entregas y cambios · 0800 contrato · 0900 búsqueda sin tildes · 1000 cerrar pedido con faltantes · 1010 total al cerrar con faltantes). Datos de prueba: `supabase/seed_prueba.sql`.
- **Funciones RPC listas:** `simular_plan`, `registrar_venta(p jsonb)` (contado o crédito + series + factura + entrega en una transacción), `registrar_pago`, `dar_mas_plazo`, `anular_pago`, `anular_venta`, `recibir_pedido(p jsonb)`, `registrar_pago_proveedor`, `ajustar_stock`, `aprobar_conteo`, `transferir_stock`, `reporte_ventas`, `crear_apartado`, `abonar_apartado`, `completar_apartado`, `cancelar_apartado`, `programar_entrega`, `registrar_cambio`, `cerrar_pedido_con_faltantes`. Vistas `v_caja`, `v_apartados`. Ayudas: `cfg_num`, `ubicacion_principal`, `exigir_rol`, `costos_variantes`.
- **Seguridad:** RLS en todas las tablas; sin acceso anónimo; nadie borra; stock y dinero solo por RPC. Costos ocultos por privilegios de columna en `variantes`, `venta_items`, `movimientos_inventario`: **no usar `select('*')` en esas tablas**.
- **Usuarios:** la primera cuenta es la dueña; las siguientes quedan pendientes hasta que la dueña las active.
- **App (`app/`):** React 19 + Vite 7 + Tailwind 4 + TanStack Query + supabase-js + PWA. Pantallas: Login, Inicio (con avisos de entregas y apartados), Inventario, Vender, Ventas (historial y detalle), Apartados, Entregas, Créditos, Clientes, Proveedores (pedidos, recepción, reclamos, deudas), Catálogo (dueña), Conteo físico, Caja, Reportes, Usuarios, Más. Verificar tipos: `npx tsc --noEmit` en `app/`.
- **Supuestos de la etapa 2 (⚠ revisar):** una rebaja de Bs 50 a 100 se registra con la sesión de la dueña (no hay autorización a distancia); el vendedor arma la venta a crédito pero la confirma la dueña o el encargado; el recordatorio de cobro abre WhatsApp con un mensaje listo (no se envía solo).
- **Supuestos de la etapa 3 (⚠ revisar):** el encargado ve el costo en los pedidos a proveedores (los arma él); Caja y Reportes solo para dueña y encargado; la ganancia y el valor del inventario solo los ve la dueña; productos con N° de serie se cargan al stock con sus números (no con ajuste); el pedido queda "recibido en parte" hasta que llegue todo o se cierre con faltantes.
- **Supuestos de la etapa 4 (⚠ revisar):** el cambio es por productos del mismo valor de lista; para otro valor, la dueña anula y se vende de nuevo. Fuera de las 24 h solo la dueña autoriza un cambio. El apartado usa el precio al contado y se completa cobrando el saldo; al cancelar (dueña o encargado) se libera el stock y el adelanto no se devuelve en dinero. En la Caja, los pagos de apartado entran el día que se pagan (la venta final no se cuenta dos veces).
- **Repositorio:** https://github.com/YerckoRamiro/lindo-hogar (rama `main`). La app de Claude en GitHub tiene permiso de escritura. La carpeta del PC `Documentos\Lindo Hogar` es una copia con git: `git pull` para traer cambios.
- **Impresión (etapa 5):** rutas `/imprimir/contrato/:creditoId`, `/imprimir/recibo/credito/:pagoId`, `/imprimir/recibo/apartado/:pagoId`, `/imprimir/venta/:ventaId`. Se imprimen o guardan como PDF desde el navegador (sin librerías). El texto del contrato es la plantilla `configuracion.plantilla_contrato` con marcas `{{cliente}}`, `{{saldo}}`, etc.; la dueña la edita en Más → Configuración. Datos de la tienda en `configuracion.tienda`.
- **Respaldo:** `.github/workflows/respaldo.yml` (pg_dump 17 de `public` y `auth`, cifrado con gpg AES-256; copia diaria como artefacto de 30 días y copia mensual permanente en Releases `respaldo-AAAA-MM`). Los datos de la base no se borran nunca; los respaldos son copias de emergencia. Necesita los secretos `SUPABASE_DB_URL` y `BACKUP_PASSPHRASE`. No respalda las fotos de Storage.
- **Publicación (27/11/2026):** https://lindo-hogar.pages.dev — Cloudflare Pages (cuenta Yerckoramiro@gmail.com, proyecto `lindo-hogar`) conectado a GitHub; cada push a `main` se publica solo. Supabase Auth: Site URL `https://lindo-hogar.pages.dev`, Redirect URLs `https://lindo-hogar.pages.dev/**` y `http://localhost:5173/**`. Configuración: (raíz `app`, `npm run build`, salida `dist`, `NODE_VERSION=22`). `app/public/_redirects` para las rutas de la SPA. Pasos en `docs/operacion/Publicar_y_Respaldar.md`.
- **Revisión 27/11/2026 (v1.0.1):** todo el flujo probado en la app publicada con datos marcados "PRUEBA". Buscar siempre con `normalizar()` de `lib/format.ts` (sin tildes); clientes por `clientes.busqueda`. Ventas y apartados comparten la numeración (`seq_venta`) y los recibos de crédito y apartado también: por eso los números saltan.
- **Revisión 2 (v1.0.2):** permisos probados con usuarios simulados por rol en transacciones que se deshacen (ver CHANGELOG). Errores al usuario siempre con `mensajeError()` de `lib/datos.ts`. Contraseña olvidada: cada usuario la recupera por correo (Login → "Olvidé mi contraseña" → `NuevaClave`).
- **v1.0.3 (05/12/2026):** Supabase gratis **pausa el proyecto tras 7 días sin uso**; la app lo muestra como "No se pudo conectar con el servidor del sistema". Se reactiva en Supabase → proyecto → Restore. Para evitarlo, `.github/workflows/mantener-activo.yml` consulta la base cada 3 días (si falla, GitHub avisa por correo). Errores de conexión con `mensajeConexion()` de `lib/datos.ts`.
- **Pendiente técnico:** que la dueña cambie la contraseña de un empleado sin correo necesita una Edge Function con la llave de servicio. El correo de Supabase gratis manda pocos mensajes por hora.

## 1. El negocio

Comercial Mueblería **"Lindo Hogar"** está en Riberalta (Beni, Bolivia) y vende al contado y a crédito. Lo usarán la dueña y unos pocos empleados, desde el celular y la computadora.

- **Productos:** unos 12 productos de muebles, colchones, sofás y electrodomésticos (cocinas, lavadoras, refrigeradores, televisores, celulares). El catálogo va a crecer.
- **Ubicaciones:** una tienda y varios depósitos.
- **Origen de la mercadería:** se compra ya hecha a proveedores, casi siempre a crédito, y se paga en abonos.
- **Otros servicios:** entregas a domicilio y apartados (separar un producto con un adelanto).

**Los tres dolores que el MVP debe resolver**

1. Saber al instante qué productos, colores y medidas hay, y qué falta reponer.
2. Saber exactamente quién debe, cuánto y desde cuándo está atrasado.
3. Comprobar que cada pedido al proveedor llegó tal como se pidió.

## 2. Glosario

| Término | Significado |
| --- | --- |
| Venta | Solo dos tipos: **al contado** o **a crédito**. Un apartado no es un tipo de venta: al completarse se convierte en venta al contado. |
| Producto | Tipo + marca + modelo. Ejemplo: "Ropero Izzi Dione M1". |
| Variante | Producto + color (opcional) + medida + material + presentación. Stock y precios van por variante. |
| Presentación | `armado`, `para_armar` o `no_aplica`. |
| Precio al contado / a crédito | Los dos precios públicos de cada variante. El de crédito es más alto y no cambia con el número de cuotas. |
| Rebaja | Descuento negociado: hasta **Bs 50 por producto** sin permiso; de Bs 50 a 100, con autorización de la dueña; más de Bs 100, nunca. |
| A cuenta | Pago inicial del crédito: **mínimo Bs 500**. Cada producto tiene un monto sugerido entre Bs 500 y 3.000. |
| Plan de pagos | Cuotas fijas: modalidad (diaria, semanal, quincenal o mensual), número de cuotas y fecha de la primera cuota. Está versionado. |
| Dar más plazo | Reemplazar las cuotas pendientes por un plan nuevo **sin recargo**. Es la única "reprogramación". |
| Intereses | **No existen.** Un atraso nunca aumenta lo que el cliente paga. |
| Cliente fijo | Lo marca la dueña. Puede tener hasta **6 productos** a crédito a la vez; los demás clientes, solo **1**. |
| Garante | Se pide siempre: CI, celular y domicilio obligatorios. Sin garante, solo con familiar de referencia. |
| Familiar de referencia | Nombre y teléfono, obligatorios en todo cliente. |
| Apartado | Producto separado con adelanto. Queda reservado (`stock_ubicacion.reservado`) hasta completar el pago o cancelarse. |
| Encargado | Empleado de confianza: aprueba créditos, recibe y cuenta mercadería, hace transferencias. |

## 3. Roles y permisos

| Acción | Propietario (dueña) | Encargado | Vendedor |
| --- | --- | --- | --- |
| Ver stock, características y precios públicos | Sí | Sí | Sí |
| Vender y rebajar hasta Bs 50 por producto | Sí | Sí | Sí |
| Autorizar rebaja de Bs 50 a 100 | Sí | No | No |
| Registrar clientes, garantes, abonos, apartados y entregas | Sí | Sí | Sí |
| Aprobar crédito y generar contrato | Sí | Sí | No |
| Ver documentos e historial del cliente | Sí | Sí | No |
| Pedidos, recepción con conteo, transferencias | Sí | Sí | No |
| Pagos a proveedores | Sí | No | No |
| Dar más plazo, marcar incobrable, marcar cliente fijo | Sí | No | No |
| Ver costos y ganancias, cambiar precios y configuración, anular, crear usuarios | Sí | No | No |

En la base de datos los roles se llaman `propietario`, `encargado` y `vendedor`.

## 4. Reglas que el código NUNCA debe romper

**Stock**
1. El stock solo cambia mediante funciones SQL, y cada cambio deja una fila en `movimientos_inventario` (RN-04).
2. No se vende ni se aparta más de lo **disponible**, es decir, `cantidad − reservado` en la ubicación de salida (RN-05). Bloquea con `FOR UPDATE`.
3. La mercadería se cuenta al recibirla; si no cuadra, se recuenta antes de cerrar la recepción (RN-62).

**Dinero y registros**
4. Nada de dinero ni de stock se borra. Ventas y pagos se anulan con motivo y usuario (RN-13, RN-25, RN-43).
5. **No hay intereses ni recargos** (RN-27). El saldo es `monto_total − pagos válidos − devoluciones` (RN-22) y sale de `v_cartera`.
6. Las cuotas las genera `generar_cuotas`. La última absorbe el redondeo: 14.500 en 6 cuotas = 5 × 2.416 + 2.420 (RN-48).
7. Los pagos se aplican a las cuotas, de la más antigua a la más nueva (RN-51). Medios de pago: efectivo, QR o transferencia.

**Créditos**
8. Para aprobar un crédito:
   - el cliente no tiene cuotas atrasadas (RN-19);
   - no supera el límite de productos: 6 si es cliente fijo, 1 los demás (RN-54);
   - paga a cuenta al menos Bs 500 (RN-31);
   - presenta documentos (RN-16);
   - tiene familiar de referencia, y garante salvo excepción (RN-15, RN-55).

**Precios y permisos**
9. Rebaja por producto: ≤ Bs 50 libre, ≤ Bs 100 con `autorizado_por`, > Bs 100 la base la rechaza (RN-11).
10. El vendedor nunca recibe `costo_ultimo`, ni siquiera por la API (privilegios de columna + RLS) (RN-08).
11. RLS está habilitado en **todas** las tablas.

**Cambios y proveedores**
12. Solo cambios de producto, dentro de 24 horas; nunca se devuelve dinero (RN-38).
13. Cada diferencia en una recepción abre un reclamo; lo normal es que el proveedor cambie el producto (RN-36).

## 5. Stack y arquitectura

- **Frontend:**
  - React + TypeScript + Vite como PWA (vite-plugin-pwa).
  - Tailwind CSS + shadcn/ui.
  - TanStack Query + supabase-js.
  - React Hook Form + Zod.
- **Backend:** Supabase.
  - PostgreSQL con RLS por rol.
  - Funciones SQL transaccionales (RPC).
  - Auth.
  - Storage: fotos de productos públicas; documentos de clientes en un bucket privado.
  - **Sin `pg_cron`**: ya no hay cálculo nocturno de mora.
- **Hosting:** Cloudflare, con archivos estáticos (gratis y permitido para uso comercial). No usar Vercel Hobby.
- **Código y respaldo:** GitHub, con `pg_dump` diario mediante GitHub Actions.

**Funciones RPC por implementar**

| Módulo | Funciones |
| --- | --- |
| Ventas y créditos | `simular_plan`, `registrar_venta(…, credito?, entrega?)` (venta a crédito en **una sola transacción**), `registrar_pago(credito_id, monto, medio_pago)`, `dar_mas_plazo` |
| Apartados | `crear_apartado`, `abonar_apartado`, `completar_apartado`, `cancelar_apartado` |
| Entregas y cambios | `programar_entrega`, `marcar_entregado`, `registrar_cambio` |
| Inventario y compras | `transferir_stock`, `recibir_pedido`, `registrar_pago_proveedor`, `cerrar_conteo` / `aprobar_conteo` |
| Anulaciones | `anular_venta`, `anular_pago` |

**Navegación:** 5 pestañas fijas (Inicio, Stock, Vender, Cobrar, Más). Vender ofrece contado, apartado o un asistente de crédito de 5 pasos; el vendedor completa hasta el paso 2.

## 6. Base de datos (v3.0: 36 tablas, 6 vistas)

| Grupo | Tablas |
| --- | --- |
| Usuarios y sistema | `perfiles`, `configuracion`, `auditoria` |
| Catálogo e inventario | `categorias`, `productos`, `variantes`, `ubicaciones`, `stock_ubicacion`, `movimientos_inventario`, `transferencias`, `conteos_fisicos`, `conteo_items`, `unidades_serie` |
| Clientes | `clientes`, `documentos_cliente`, `garantes` |
| Ventas, apartados y entregas | `ventas`, `venta_items`, `apartados`, `apartado_items`, `apartado_pagos`, `entregas`, `devoluciones`, `devolucion_items` |
| Créditos | `creditos`, `planes_pago`, `cuotas_credito`, `pagos_credito`, `pago_aplicaciones` |
| Proveedores | `proveedores`, `pedidos_proveedor`, `pedido_items`, `recepciones`, `recepcion_items`, `reclamos_proveedor`, `pagos_proveedor` |

**Vistas:** `v_stock`, `v_por_reponer`, `v_cuotas`, `v_cartera`, `v_historial_cliente`, `v_deuda_proveedores`.

**Configuración inicial** (tabla `configuracion`):

| Clave | Valor |
| --- | --- |
| `rebaja_fija_bs` | 50 |
| `rebaja_maxima_bs` | 100 |
| `a_cuenta_minimo_bs` | 500 |
| `max_productos_credito_fijo` | 6 |
| `max_productos_credito_normal` | 1 |
| `horas_cambio` | 24 |
| `dias_por_vencer` | 3 |

## 7. Convenciones

- **Idioma:** español para tablas, columnas, pantallas y mensajes; inglés solo para nombres técnicos genéricos.
- **Dinero:** `numeric(12,2)` en la base y nunca `float`. En pantalla: "Bs 14.500,00".
- **Fechas:** zona horaria `America/La_Paz`, formato dd/mm/aaaa.
- **Base de datos:** cada cambio es una migración en `supabase/migrations/`. Los tipos TypeScript se generan con `supabase gen types`.
- **Diseño:** pensado primero para el celular. Consultar el stock de un producto debe tomar 3 toques o menos.

## 7b. Decisiones del 27/11/2026 (v3.1)

- **Ubicación al vender:** no se elige. La tienda y el depósito están en el mismo lugar, así que la app llena `venta_items.ubicacion_id` con la ubicación principal sin preguntar.
- **Número de serie:** se pide al recibir y al vender celulares y electrodomésticos (`productos.lleva_serie`, `unidades_serie`). Entra en el MVP.
- **Armado / para armar:** mismo precio; es solo una característica.
- **Cliente fijo:** lo marca la dueña o el encargado al aprobar el crédito.
- **Envío:** costo variable, anotado en cada entrega.
- **Factura:** talonario físico; el sistema solo guarda el número. No hay facturación electrónica.
- **Contrato:** plantilla configurable. Por ahora es el formato actual; va a cambiar.

## 7c. Inicio de sesión y dispositivos

- **Una sola app para computadora y celular:** PWA responsive. Se abre en el navegador y se puede "instalar" en el celular (ícono en la pantalla de inicio) y en la PC (Chrome/Edge → Instalar app). Un solo código y una sola dirección web.
- **Diseño adaptable:** en el celular, 5 pestañas abajo; en la computadora (≥ 1024 px), menú lateral con las mismas secciones y tablas más anchas.
- **Inicio de sesión obligatorio** con Supabase Auth: usuario (correo o celular) y contraseña. Cada persona tiene su propia cuenta; nadie comparte usuario.
- **Usuarios:** solo la dueña los crea, les asigna rol (`propietario`, `encargado`, `vendedor`) y puede desactivarlos. No hay registro público.
- **Sesión:** queda abierta en el dispositivo hasta cerrar sesión; se puede cerrar la sesión de un empleado desde la cuenta de la dueña. Contraseña olvidada → la dueña la restablece.

## 7d. Marca (ver `docs/marca/Identidad_Marca_v1.0.md`)

- Colores: verde `#17463A` (estructura), terracota `#B9532C` (acciones), dorado `#E0A83E` (resaltar), crema `#FBF4E8` (fondo), café `#3B2E24` (texto), arena `#E6D9C3` (bordes), neblina `#DCE7E2`, dorado oscuro `#A86A10`.
- Tipografía: Nunito. Esquinas siempre redondeadas.
- Computadora: menú lateral verde (Inicio, Ventas, Créditos, Clientes, Inventario, Caja, Reportes). Celular: 5 pestañas abajo.
- El estado de cuota atrasada se muestra como **"Atrasado"**, no "En mora", porque no hay intereses.

## 8. Supuestos de Claude por revisar

El negocio no respondió estas preguntas porque estuvo de acuerdo con el supuesto (27/11/2026). En el código y la configuración se marcan con el comentario `⚠ SUPUESTO — revisar (Nxx)` para encontrarlos fácil.

| ID | Pregunta | Supuesto en uso (⚠ revisar) |
| --- | --- | --- |
| N13 | ¿La rebaja de Bs 50 es por producto o por toda la venta? ¿Quién autoriza entre Bs 50 y 100? | Por producto; autoriza la dueña. |
| N15 | ¿Hay alguna excepción al a cuenta mínimo de Bs 500? | No; menos de Bs 500 solo con autorización de la dueña. |
| N16 | ¿Cuánto adelanto, qué plazo y qué pasa si no se completa un apartado? | Adelanto libre, 30 días, el adelanto no se devuelve en dinero. |
| N18 | ¿Cómo se llaman los depósitos? | Se cargan al configurar. |
| N3 | ¿La última cuota absorbe el redondeo? | Sí. |
| N5 | ¿Qué significa el resaltado amarillo del cuaderno? | No tiene efecto; lo que falta reponer lo marca el stock mínimo. |

## 9. Cómo mantener este archivo

Cada vez que cambie el análisis o el diseño:

1. Actualizar el documento vivo.
2. Sumar una entrada en `CHANGELOG.md` y subir la versión.
3. Exportar la versión nueva a `docs/` y el SQL a `db/schema_vX.Y.sql` (sin borrar las versiones anteriores).
4. Actualizar este `CLAUDE.md`.
