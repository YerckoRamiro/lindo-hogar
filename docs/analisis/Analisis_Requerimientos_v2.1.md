# Lindo Hogar — Análisis de Requerimientos y Arquitectura (v2.1)

Nov 26, 2026 · @RAMIRO NINA

## Resumen y alcance del MVP

El MVP de Lindo Hogar resuelve tres dolores: saber al instante qué productos y colores hay (y qué falta), saber exactamente quién debe y cuánto, y comprobar que cada pedido al proveedor llegó tal como se pidió. Será una aplicación web instalable (PWA) que funciona en celular y computadora, con un usuario por persona y permisos distintos para la dueña y los empleados.

| Dolor del negocio | Módulo que lo resuelve | Cómo se ve en el sistema |
| --- | --- | --- |
| No saber rápido qué hay o qué colores quedan | Inventario con variantes (producto + color) | Escribe "sofá" y ve cada color con su stock y foto |
| No saber qué falta | Alertas de stock mínimo | Lista "Por reponer" que se convierte en pedido al proveedor |
| No saber exactamente quién debe | Créditos y cobranzas | Cartera: cliente, saldo, fecha límite y semáforo (al día / por vencer / vencido) |
| El pedido no llega como se pidió | Pedidos a proveedor y recepción | Recepción línea por línea contra el pedido; cada diferencia queda como reclamo abierto |
| Olvidar anotar o no saber dónde se anotó | Registro único con historial | Cada venta, pago y ajuste queda con fecha, hora y usuario que lo hizo |

**Versión 2.1 (26/11/2026):** incorpora tres rondas de respuestas del dueño y lo observado en los cuadernos de inventario y de créditos (tienda + depósito, dos precios, planes de cuotas, intereses por mora y contrato). En las reglas, **Entrevista** sale de sus respuestas o documentos; **Propuesta** es un supuesto que el dueño debe confirmar.

## 1. Vacíos y dudas por resolver

Ya están respondidas 26 de las 32 preguntas originales, incluidas todas las que cambian la base de datos salvo P1, P23 y P25. Las respuestas y los cuadernos abrieron 12 preguntas nuevas (N1–N12; ya respondidas N2, N9 y N11), sobre todo de intereses, facturación y garantes.

### Respuestas recibidas (26/11/2026)

| # | Tema | Respuesta | Qué cambia en el sistema |
| --- | --- | --- | --- |
| P2 | Ventas al contado | Sí, se anotan contado y crédito. | RN-09 confirmada. |
| P3 / P22 | Medios de pago y recibos | Efectivo o QR; cada pago lleva su recibo. | Medios de pago: efectivo y QR. RN-25 confirmada. |
| P4 | Factura | Sí se factura. Se piden los datos del cliente, de preferencia su CI en lugar de NIT. | El cliente guarda CI o NIT y razón social para factura; la venta registra el número de factura. Emisión desde el sistema en fase 3. |
| P6 / P8 | Qué venden | Cocinas, lavadoras, refrigeradores, televisores, celulares, colchones, camas, sofás, juegos de living, somieres, espaldares, roperos, tocadores y más; el catálogo va a crecer (portátiles, etc.). | Categorías abiertas (propuesta inicial abajo). Electrónicos con serie/IMEI en fase 2. |
| P7 | Qué diferencia un producto | Modelo y marca (además del color). | Producto = tipo + marca + modelo. Variante = color + presentación (armado / para armar). |
| P9 | Ubicaciones | Hay tienda y depósito. | Stock por ubicación y transferencias en el MVP. |
| P10 | Stock mínimo | 2 a 3 unidades por producto. | Stock mínimo = 2 por defecto, editable por variante. |
| P11 | Conteo físico | No es rutinario. Cuando falta algo hay preocupación y se busca en los libros de ventas. | Kardex y conteo físico guiado en el MVP. |
| P12 | Lo que ven los empleados | Solo precio público, stock y características (colores cuando aplica; un televisor no se distingue por color). Nunca el costo. | Rol Vendedor sin costo ni precio mínimo. El color es opcional en la variante. |
| P13 | Monto a cuenta | No es fijo. Hay un estándar por producto que fija el dueño, puede cambiarse y puede ser 0 para clientes fieles. | Monto a cuenta sugerido por producto, editable al vender, puede ser 0. Se elimina el % mínimo. |
| P14 | Plan de cuotas | Modalidad diaria, semanal, quincenal o mensual; número de cuotas y fecha desde la que se calculan. La primera cuota puede ir en una fecha acordada. | Plan de cuotas obligatorio y generado automáticamente. |
| P15 | Precios e intereses | Precio a crédito mayor que al contado; el dueño fija contado, crédito y costo. Cada cuota atrasada genera interés acumulable; el dueño puede no cobrarlo. | Dos precios por variante. Interés por cuota atrasada. Perdón de interés registrado. |
| P16 | Crédito vencido | Se cobran intereses, se conversa y, si hace falta, se reprograma a un nuevo plan. | Reprogramar crea un plan nuevo y guarda el anterior. |
| P17 / P18 | Varios créditos y garante | Un cliente puede tener 2 créditos si no tiene cuotas atrasadas y tiene buen historial; siempre se pide garante (CI, celular y dirección de domicilio obligatorios); sin garante, solo si tiene un familiar de referencia. No hay monto máximo si presenta los requisitos. Aprueba el encargado o el dueño. | Se quita el límite de crédito. Nueva tabla de garantes; familiar de referencia obligatorio en todo cliente. Historial de pagos visible al aprobar. |
| P19 / P30 | Empleados | Pocos; algunos de confianza aprueban créditos y reciben mercadería. | Rol Encargado confirmado. |
| P20 | Documentos | Se archivan en físico con el contrato. Foto opcional en el sistema. | El sistema genera el contrato; foto opcional. |
| P21 | Recordatorios por WhatsApp | Sí, sobre todo a clientes con cuotas atrasadas. | Botón de WhatsApp y lista de morosos para enviar recordatorios (RF-19, RN-59). |
| P24 | Cómo se hacen los pedidos | Por WhatsApp, llamada, visita al proveedor o catálogo. | El pedido registra su canal (RN-57). |
| P26 | Entregas parciales | A veces un pedido llega en varias entregas; no es común. | RN-37 confirmada. |
| P27 | Pago a proveedores | Según el trato: al contado, o a crédito con una fecha próxima para pagar el total. | El pedido registra condición de pago, fecha acordada y si ya se pagó (RN-58, RF-48). |
| N2 | Precio a crédito | No cambia con el número de cuotas: el precio ya está fijado. Las cuotas se acuerdan con el cliente y decide el encargado del crédito. | RN-52 confirmada: un solo precio a crédito por variante. |
| N9 | Aplicación de pagos | Un pago parcial va primero a las cuotas y después a los intereses. Al registrar el pago se puede indicar si incluye interés o va solo a cuotas. | RN-51 cambiada. Cada pago guarda la opción "solo cuotas" o "cuotas e intereses". |

Categorías iniciales propuestas: **Dormitorio** (roperos, tocadores, somieres, espaldares, colchones, camas), **Living** (sofás, juegos de living), **Línea blanca** (cocinas, lavadoras, refrigeradores) y **Electrónica** (televisores, celulares; a futuro portátiles).

### Lo que muestran los cuadernos

- **Inventario:** cada fila es un producto (tipo + línea + modelo, por ejemplo "Ropero Izzi Dione M1") con su lista de colores, si viene armado o para armar, y la foto del catálogo. Casi nunca dice cuántas unidades hay, que es justo el dolor de "no saber rápido qué hay".
- **Colores combinados:** hay colores de dos tonos ("Castaño Marfil", "Adobe/Marfil"); el sistema los guardará con un formato único ("Castaño / Marfil") para que la búsqueda funcione.
- **Contrato de crédito:** un mismo crédito incluye varios productos, un pago "a cuenta" (Bs 2.000), el saldo (Bs 14.500) y un plan mensual de 6 cuotas el mismo día de cada mes, con firmas de entrega y recepción y valor legal. El sistema debe generar este documento.
- **Redondeo:** 6 cuotas de Bs 2.416 suman Bs 14.496, no 14.500. Faltan Bs 4 que hoy no quedan anotados en ningún lado.

### Preguntas pendientes

| # | Área | Pregunta | Propuesta estándar | Cambia la BD |
| --- | --- | --- | --- | --- |
| N1 | Crédito | ¿Cuánto es el interés por cuota atrasada: un monto fijo o un % de la cuota? ¿Se cobra una vez o por cada día/semana de atraso? ¿Hay días de tolerancia? | % de la cuota, una vez por cuota vencida, después de 3 días de tolerancia; todo configurable. | Sí |
| N12 | Crédito | ¿Qué es un "buen historial"? Por ejemplo, ninguna cuota pagada con más de cierta cantidad de días de atraso. | El sistema muestra cuotas atrasadas hoy y cuotas que tuvieron mora; decide quien aprueba. | No |
| N3 | Crédito | Si el saldo no se divide exacto (14.500 / 6), ¿cómo se cobra la diferencia? | La última cuota la absorbe: 5 × 2.416 + 1 × 2.420. | No |
| N10 | Factura | ¿Cómo facturan hoy: talonario, o en línea con Impuestos Nacionales? ¿Lo lleva un contador? | En el MVP se registra el número de la factura emitida; emitir desde el sistema se evalúa en fase 3 con el contador. | No |
| N4 | Productos | "Armado" y "para armar", ¿tienen distinto precio? ¿Quién arma? | Misma variante con atributo "presentación"; precio puede variar. | Sí |
| N5 | Inventario | En el cuaderno de inventario, ¿qué significa lo resaltado en amarillo? | Por definir. | No |
| N6 | Productos | En celulares y electrodomésticos, ¿anotan número de serie/IMEI y garantía? | Registro opcional de serie por unidad. | No |
| N7 | Inventario | ¿Se entrega al cliente desde la tienda o desde el depósito? ¿Quién mueve mercadería entre ambos? | La venta indica de dónde sale; transferencias las hace el encargado. | No |
| N8 | Crédito | ¿El contrato del sistema debe verse igual al actual (logo, sello, texto legal)? | Sí, mismo formato en PDF para imprimir y firmar. | No |
| P1 | Ventas | ¿Hasta cuánto se puede rebajar? ¿El empleado puede rebajar solo? | Precio mínimo por variante (oculto al vendedor); por debajo, autoriza el dueño. | Sí |
| P23 | Crédito | Si un cliente deja de pagar del todo, ¿se recupera el producto? | Estados "incobrable" y "producto recuperado". | Sí |
| P25 | Proveedores | Cuando llega algo distinto, ¿qué se hace? | Recepción línea por línea y reclamo abierto hasta resolverse. | Sí |

De la Parte 2 solo quedan sin respuesta P5 (entregas a domicilio y apartados), P28 y P29 (cambios y devoluciones), P31 (qué no pueden hacer los empleados) y P32 (cierre de caja). Ninguna frena el diseño; mientras tanto se usa la propuesta de la versión 1.

## 2. Reglas de negocio (RN)

Son 59 reglas (versión 2.1): 39 salen de las respuestas del dueño o de sus cuadernos y 20 son propuestas que debe aprobar o corregir. La regla más importante sigue siendo RN-04: el stock solo cambia con un movimiento registrado, así nada se "olvida anotar".

| ID | Área | Regla | Origen |
| --- | --- | --- | --- |
| RN-01 | Inventario | Todos los productos se compran ya hechos a un proveedor; Lindo Hogar no fabrica. | Entrevista |
| RN-02 | Inventario | Un producto se identifica por tipo, marca y modelo (ej. "Ropero Izzi Dione M1"). Se vende por variante: color + presentación (armado / para armar) + medida opcional. El color es opcional: un televisor no se distingue por color. | Entrevista + cuaderno |
| RN-03 | Inventario | Cada variante tiene un stock mínimo (2 unidades por defecto). Si el stock total (tienda + depósito) llega a ese número o menos, aparece en "Por reponer". | Entrevista |
| RN-04 | Inventario | El stock solo cambia por un movimiento registrado (recepción, venta, devolución, anulación, transferencia o ajuste), siempre indicando la ubicación. Nunca se escribe a mano. | Propuesta |
| RN-05 | Inventario | No se puede vender más unidades de las que hay en la ubicación de donde sale la mercadería. | Propuesta |
| RN-06 | Inventario | Los ajustes por pérdida, daño o conteo físico los aprueba solo el dueño y siempre llevan motivo. | Propuesta |
| RN-07 | Inventario | Un producto con historial no se borra, se desactiva. | Propuesta |
| RN-08 | Precios | Cada variante tiene costo, precio al contado y precio a crédito; los fija el dueño. Los vendedores solo ven los precios públicos, el stock y las características; nunca el costo. | Entrevista |
| RN-09 | Ventas | Toda venta, al contado o a crédito, se registra y descuenta stock en el mismo momento. | Entrevista |
| RN-10 | Ventas | La venta al contado parte del precio al contado y la venta a crédito del precio a crédito; el vendedor puede rebajar "un poquito" para cerrar la venta. | Entrevista |
| RN-11 | Ventas | La rebaja no puede bajar del precio mínimo sin autorización del dueño. El vendedor no ve el mínimo: el sistema solo le avisa que necesita autorización. | Propuesta (P1 pendiente) |
| RN-12 | Ventas | Cada venta registra vendedor, fecha, hora, medio de pago (efectivo o QR) y ubicación de donde sale la mercadería. | Entrevista + Propuesta |
| RN-13 | Ventas | Una venta no se edita; se anula con motivo (solo el dueño) y la anulación devuelve el stock. | Propuesta |
| RN-14 | Ventas | Si el cliente no se convence, el sistema muestra productos de la misma categoría que sí tienen stock. | Entrevista |
| RN-15 | Clientes | Solo se da crédito a clientes registrados con carnet (CI), nombre, celular, dirección y el teléfono de un familiar de referencia (siempre obligatorio). | Entrevista + contrato |
| RN-16 | Clientes | Para aprobar un crédito, el cliente presenta al menos uno: boleta de pago, NIT o datos de su empleador. | Entrevista |
| RN-17 | Clientes | Los documentos se archivan en físico junto con el contrato. El sistema registra cuáles se presentaron y quién los verificó; la foto es opcional. | Entrevista |
| RN-18 | Clientes | El dueño y los empleados de confianza (rol Encargado) aprueban créditos. | Entrevista |
| RN-19 | Clientes | Un cliente con cuotas atrasadas no recibe un nuevo crédito. | Entrevista |
| RN-20 | Clientes | No hay monto máximo de crédito: se aprueba si el cliente presenta los documentos y requisitos. | Entrevista |
| RN-21 | Créditos | Todo crédito nace de una venta (uno o varios productos) y tiene un plan de pagos: modalidad (diaria, semanal, quincenal o mensual), número de cuotas y fecha de la primera cuota. La fecha límite es la de la última cuota. | Entrevista |
| RN-22 | Créditos | Saldo = total a crédito − pagos válidos (incluido el pago "a cuenta") + intereses no perdonados − devoluciones. El sistema lo calcula; nadie lo escribe. | Propuesta |
| RN-23 | Créditos | Se aceptan pagos en cualquier fecha, adelantados o atrasados, y de cualquier monto. | Entrevista |
| RN-24 | Créditos | Un pago no puede ser mayor que el saldo pendiente (incluidos intereses). | Propuesta |
| RN-25 | Créditos | Cada pago genera un recibo con número correlativo. No se edita; solo el dueño lo anula, con motivo. | Entrevista |
| RN-26 | Créditos | Estado de cobranza: *Al día*, *Por vencer* (una cuota vence en 3 días o menos), *Con atraso* (hay una cuota vencida sin pagar), *Vencido* (pasó la fecha de la última cuota con saldo) y *Pagado*. | Entrevista + Propuesta |
| RN-27 | Créditos | Cada cuota atrasada genera su propio interés por mora, y los intereses de varias cuotas se acumulan. | Entrevista (tasa: N1) |
| RN-28 | Créditos | Reprogramar es reemplazar las cuotas pendientes por un plan nuevo (modalidad, cuotas, fecha). El plan anterior se guarda con el motivo; solo el dueño reprograma. | Entrevista |
| RN-29 | Créditos | Cuando el saldo llega a cero, el crédito se cierra solo como *Pagado*. | Propuesta |
| RN-30 | Créditos | Solo el dueño marca un crédito como incobrable. Si se recupera el producto, vuelve al stock como "recuperado". | Propuesta (P23 pendiente) |
| RN-31 | Créditos | El monto a cuenta lo acuerda quien aprueba el crédito, partiendo del monto sugerido del producto que fija el dueño. Puede ser 0 para clientes fieles. | Entrevista |
| RN-32 | Proveedores | Todo pedido a proveedor se registra con variante, color, cantidad y costo acordado antes de enviarlo. | Entrevista |
| RN-33 | Proveedores | Un pedido enviado no se modifica; un cambio es un pedido nuevo. Así queda la prueba de lo que se pidió. | Propuesta |
| RN-34 | Proveedores | La mercadería entra al stock solo mediante una recepción ligada a un pedido. Una recepción sin pedido requiere al dueño. | Propuesta |
| RN-35 | Proveedores | Al recibir, cada línea se compara con lo pedido: conforme, faltante, sobrante, color o modelo distinto, o dañado. Solo lo aceptado entra al stock, en la ubicación donde se recibe. | Entrevista |
| RN-36 | Proveedores | Cada diferencia abre un reclamo al proveedor que sigue abierto hasta resolverse: reposición, descuento, devolución o aceptado. | Propuesta (P25 pendiente) |
| RN-37 | Proveedores | Un pedido se puede recibir en varias entregas (no es común, pero pasa; confirmado). Se cierra cuando todo llegó o cuando el dueño lo cierra con faltantes. | Entrevista |
| RN-38 | Devoluciones | Se aceptan cambios dentro de 7 días con el producto en buen estado, y vuelve al stock. Devolver dinero requiere al dueño. | Propuesta |
| RN-39 | Devoluciones | La devolución de una compra a crédito reduce el saldo; si sobra, queda saldo a favor del cliente. | Propuesta |
| RN-40 | Permisos | Cada persona tiene su propio usuario y contraseña; no se comparten cuentas. | Propuesta |
| RN-41 | Permisos | Hay tres roles: Dueño(a), Encargado y Vendedor (ver la matriz de abajo). | Entrevista |
| RN-42 | Permisos | Solo el dueño ve costos y ganancias, fija precios, aprueba ajustes, anula ventas o pagos, reprograma, perdona intereses, marca incobrables y crea usuarios. | Entrevista |
| RN-43 | Auditoría | Toda acción que mueve dinero o stock guarda usuario, fecha y hora, y nunca se borra. | Entrevista |
| RN-44 | Privacidad | Las fotos de documentos y carnets solo las ven el dueño y el encargado. | Propuesta |
| RN-45 | Inventario | El stock se lleva por ubicación (tienda y depósito). Mover mercadería entre ellas es una transferencia registrada con quién y cuándo. | Entrevista |
| RN-46 | Inventario | Celulares y electrodomésticos pueden registrar número de serie o IMEI por unidad. | Propuesta (N6) |
| RN-47 | Créditos | Las fechas de las cuotas se calculan desde la primera según la modalidad; en mensual, el mismo día de cada mes (si el mes no tiene ese día, el último del mes). | Entrevista + contrato |
| RN-48 | Créditos | Si el saldo no se divide exacto, la última cuota absorbe la diferencia (ej. 5 × 2.416 + 1 × 2.420 = 14.500). | Propuesta (N3) |
| RN-49 | Créditos | El dueño puede perdonar el interés de una o varias cuotas; queda registrado quién, cuándo y por qué. | Entrevista |
| RN-50 | Créditos | Cada crédito genera un contrato imprimible con datos del cliente, productos, monto a cuenta, saldo, plan de cuotas, texto legal y espacio para firmas. | Entrevista + contrato |
| RN-51 | Créditos | Cada pago se aplica primero a las cuotas (la más antigua primero) y después a los intereses. Al registrarlo se puede indicar si incluye interés o va solo a cuotas. | Entrevista |
| RN-52 | Precios | El precio a crédito es fijo por variante; no cambia con el número de cuotas. Las cuotas y la modalidad las acuerda con el cliente el encargado del crédito. | Entrevista |
| RN-53 | Ventas | Una venta puede facturarse con el CI o el NIT del cliente; el sistema registra el número de factura emitida. | Entrevista |
| RN-54 | Clientes | Un cliente puede tener más de un crédito activo si no tiene cuotas atrasadas y tiene buen historial de pagos. | Entrevista |
| RN-55 | Clientes | Siempre se pide un garante, con CI, nombre, celular y dirección de domicilio obligatorios. Si el cliente no tiene garante, el crédito puede aprobarse igual, apoyado en su familiar de referencia. | Entrevista |
| RN-56 | Clientes | Al aprobar un crédito, el sistema muestra el historial del cliente: créditos, cuotas atrasadas hoy y cuotas que tuvieron mora. | Propuesta (N12) |
| RN-57 | Proveedores | Cada pedido registra por qué canal se hizo: WhatsApp, llamada, visita o catálogo. | Entrevista |
| RN-58 | Proveedores | Cada pedido registra si se paga al contado o a crédito; si es a crédito, la fecha acordada para pagar el total. | Entrevista |
| RN-59 | Cobranza | Los recordatorios de pago por WhatsApp se envían sobre todo a clientes con cuotas atrasadas; el sistema los lista para enviarlos con un toque. | Entrevista |

### Matriz de permisos propuesta

| Acción | Dueño(a) | Encargado | Vendedor |
| --- | --- | --- | --- |
| Consultar stock, características (colores, presentación) y precios públicos | Sí | Sí | Sí |
| Registrar ventas y rebajar hasta el precio mínimo | Sí | Sí | Sí |
| Ver el precio mínimo de rebaja | Sí | Sí | No |
| Autorizar precio bajo el mínimo | Sí | No | No |
| Registrar clientes, garantes y abonos | Sí | Sí | Sí |
| Aprobar un crédito, fijar el monto a cuenta y generar el contrato | Sí | Sí | No |
| Ver documentos, fotos e historial de pagos del cliente | Sí | Sí | No |
| Crear pedidos y recibir mercadería | Sí | Sí | No |
| Transferir entre tienda y depósito | Sí | Sí | No |
| Registrar un conteo físico | Sí | Sí | No |
| Reprogramar un plan de pagos | Sí | No | No |
| Perdonar intereses | Sí | No | No |
| Ver costos, ganancias y reportes de dinero | Sí | No | No |
| Aprobar ajustes, anular ventas o pagos, marcar incobrable | Sí | No | No |
| Crear usuarios y cambiar precios | Sí | No | No |

## 3. Requerimientos funcionales y no funcionales

En la versión 2.1 el MVP tiene 39 requerimientos funcionales: se suman el stock por ubicación, el contrato de crédito, los intereses por mora con perdón, el conteo físico, los garantes, el historial de pagos, el registro de facturas y los pagos a proveedores. La columna *Dolor* indica qué problema resuelve cada uno.

### Requerimientos funcionales (RF)

| ID | Módulo | Requerimiento | Prioridad | Dolor |
| --- | --- | --- | --- | --- |
| RF-01 | Inventario | Registrar productos con categoría, marca, modelo, descripción, foto y proveedor habitual. | MVP | Saber qué tiene |
| RF-02 | Inventario | Registrar variantes (color opcional, presentación armado / para armar, medida) con código, precio al contado, precio a crédito, precio mínimo, costo, monto a cuenta sugerido, stock mínimo (2 por defecto) y foto. | MVP | Colores disponibles |
| RF-03 | Inventario | Buscador por nombre, marca, modelo o color que muestra en una pantalla el stock de cada variante en tienda y en depósito, con foto y precios públicos. | MVP | Colores disponibles |
| RF-04 | Inventario | Listas "Por reponer" (stock total en o bajo el mínimo) y "Agotados". | MVP | Qué le falta |
| RF-05 | Inventario | Historial de movimientos (kardex) por variante y ubicación: quién, cuándo, por qué. | MVP | "¿Dónde está, se vendió?" |
| RF-06 | Inventario | Ajuste de inventario con motivo (lo aprueba el dueño). | MVP | Descuadres |
| RF-07 | Inventario | Carga inicial de productos y stock desde una planilla. | MVP | Pasar los cuadernos |
| RF-08 | Ventas | Registrar venta al contado o a crédito con una o más variantes, con el precio que corresponde, la ubicación de salida y el medio de pago (efectivo o QR); descuenta stock. | MVP | Inventario exacto |
| RF-09 | Ventas | Validar el precio mínimo (sin mostrarlo al vendedor) y pedir autorización del dueño si se baja de él. | MVP | Control de rebajas |
| RF-10 | Ventas | Anular una venta con motivo, devolviendo el stock. | MVP | Errores de registro |
| RF-11 | Ventas | Comprobante de venta para compartir por WhatsApp o imprimir. | MVP | Respaldo al cliente |
| RF-12 | Clientes | Registrar cliente (CI, celular, dirección, empleador, referencia, datos para factura) y buscarlo por nombre, CI o celular. | MVP | Quién debe |
| RF-13 | Clientes | Registrar qué documentos presentó (boleta, NIT, empleador) y, si se quiere, subir su foto. | MVP | Criterio de crédito |
| RF-14 | Créditos | Lista de verificación antes de aprobar: documentos presentados, sin cuotas atrasadas, garante (o, si no hay, familiar de referencia registrado). | MVP | Criterio de crédito |
| RF-15 | Créditos | Crear el crédito desde la venta: monto a cuenta (sugerido por el producto, editable, puede ser 0), modalidad, número de cuotas y fecha de la primera cuota. El sistema muestra la cuota antes de confirmar y genera todas las fechas, con redondeo en la última. | MVP | Quién debe |
| RF-16 | Créditos | Registrar abonos (efectivo o QR, adelantados o atrasados), aplicarlos primero a cuotas y luego a intereses (con opción "solo cuotas"), y emitir recibo numerado. | MVP | Olvidar anotar |
| RF-17 | Créditos | Cartera: todos los que deben, con saldo, cuotas atrasadas, interés acumulado, próxima cuota, semáforo y total por cobrar. | MVP | Quién debe (dolor n.º 1) |
| RF-18 | Créditos | Ficha del cliente con su plan de pagos cuota por cuota (pagada, pendiente, atrasada), pagos e historial. | MVP | Quién debe |
| RF-19 | Créditos | Botón "Recordar por WhatsApp" con la cuota, el saldo y la fecha ya escritos, y lista de clientes con cuotas atrasadas para enviar los recordatorios. | MVP | Cobranza |
| RF-20 | Créditos | Reprogramar las cuotas pendientes con un plan nuevo y marcar incobrable (solo dueño). | MVP | Créditos vencidos |
| RF-21 | Proveedores | Registrar proveedores con contacto, NIT y notas. | MVP | Pedidos |
| RF-22 | Proveedores | Crear un pedido desde "Por reponer" o a mano, y compartirlo como PDF o texto por WhatsApp; registrar el canal (WhatsApp, llamada, visita o catálogo). | MVP | Pedido mal entregado |
| RF-23 | Proveedores | Recibir el pedido línea por línea (conforme, faltante, sobrante, color distinto, dañado) en tienda o depósito, con foto opcional y entregas parciales. | MVP | Pedido mal entregado (estrés n.º 1) |
| RF-24 | Proveedores | Reclamos al proveedor con estado y seguimiento hasta cerrarlos. | MVP | Pedido mal entregado |
| RF-25 | Usuarios | Inicio de sesión por usuario con tres roles; el vendedor ve solo precios públicos, stock y características. | MVP | Empleados |
| RF-26 | Usuarios | El dueño da de alta, baja y cambia el rol de los usuarios. | MVP | Empleados |
| RF-27 | Usuarios | Registro de auditoría consultable por el dueño. | MVP | Olvidar anotar |
| RF-28 | Reportes | Pantalla de inicio: cuotas que vencen hoy, créditos con atraso, total por cobrar, por reponer, ventas del día. | MVP | Todos |
| RF-29 | Reportes | Reporte diario de ventas y cobros por empleado y medio de pago. | MVP | Descuadres |
| RF-30 | Inventario | Al buscar, sugerir productos de la misma categoría con stock. | MVP | Ofrecer alternativas |
| RF-31 | Ventas | Devoluciones y cambios ligados a la venta original. | Fase 2 | Devoluciones |
| RF-32 | Inventario | Conteo físico guiado por ubicación, con cálculo de diferencias contra el sistema. | MVP | "Falta algo" |
| RF-33 | Proveedores | Indicador de cumplimiento por proveedor (pedidos conformes / total). | Fase 2 | Elegir proveedor |
| RF-34 | Reportes | Ventas por período, más vendidos, margen por producto, exportar a Excel. | Fase 2 | Decisiones |
| RF-35 | Caja | Apertura y cierre de caja con arqueo. | Fase 2 | Descuadres |
| RF-36 | Inventario | Código de barras o QR con lectura por cámara. | Fase 3 | Rapidez |
| RF-37 | Créditos | Recordatorios automáticos por WhatsApp. | Fase 3 | Cobranza |
| RF-38 | Proveedores | Cuentas por pagar completas (abonos parciales a proveedores, alertas de vencimiento). | Fase 3 | Pagos |
| RF-39 | Ventas | Emitir la factura electrónica desde el sistema. | Fase 3 | Impuestos |
| RF-40 | Inventario | Stock por ubicación (tienda, depósito) y transferencias registradas entre ellas. | MVP | "¿Dónde está?" |
| RF-41 | Créditos | Generar el contrato de crédito en PDF, con el formato actual, para imprimir y firmar; marcar "documentos archivados". | MVP | Respaldo legal |
| RF-42 | Créditos | Calcular cada día el interés por mora de cada cuota atrasada, según la configuración. | MVP | Intereses |
| RF-43 | Créditos | Perdonar el interés de una cuota o de todo el crédito, con motivo (solo dueño). | MVP | Intereses |
| RF-44 | Inventario | Número de serie o IMEI por unidad para celulares y electrodomésticos. | Fase 2 | Garantías |
| RF-45 | Créditos | Historial de pagos del cliente (créditos, cuotas atrasadas hoy, cuotas que tuvieron mora) visible al aprobar. | MVP | Decidir a quién dar crédito |
| RF-46 | Créditos | Registrar el garante del crédito (CI, nombre, celular y dirección de domicilio obligatorios; trabajo opcional) y mostrarlo en el contrato. | MVP | Respaldo del crédito |
| RF-47 | Ventas | Registrar en la venta el documento usado (CI o NIT), la razón social y el número de factura emitida. | MVP | Facturación |
| RF-48 | Proveedores | Registrar si el pedido se paga al contado o a crédito, con la fecha acordada, y ver la lista de pedidos por pagar. | MVP | Pagos a proveedores |

### Requerimientos no funcionales (RNF)

| ID | Categoría | Requerimiento | Cómo se mide |
| --- | --- | --- | --- |
| RNF-01 | Plataforma | Web responsive instalable (PWA) en Android, iPhone y computadora. | Funciona en Chrome, Edge y Safari, últimas 2 versiones |
| RNF-02 | Usabilidad | Interfaz en español, montos en Bs, botones grandes para celular. | Consultar stock de un producto en 3 toques o menos; registrar un abono en menos de 1 minuto |
| RNF-03 | Rendimiento | Búsquedas y pantallas rápidas con datos de un año. | Búsqueda en menos de 1 s con 5.000 variantes; pantalla en menos de 2 s en 4G |
| RNF-04 | Seguridad | HTTPS, contraseñas gestionadas por el proveedor de autenticación, permisos aplicados en la base de datos y no solo en pantalla. | Un vendedor no puede leer costos ni con la API directa |
| RNF-05 | Integridad | Venta, stock y crédito se guardan en una sola transacción (todo o nada). Dinero en decimal exacto, nunca en flotante. | Sin ventas sin movimiento de stock; sin diferencias de centavos |
| RNF-06 | Concurrencia | Si dos empleados venden la última unidad a la vez, solo una venta pasa. | Prueba con dos dispositivos simultáneos |
| RNF-07 | Auditoría | Los registros de dinero y stock no se borran ni editan; se anulan. | Ningún DELETE sobre ventas, pagos ni movimientos |
| RNF-08 | Correlativos | Recibos y ventas con número correlativo sin duplicados. | Restricción única en la base de datos |
| RNF-09 | Respaldo | Copia automática diaria de la base de datos, guardada fuera del proveedor. | Retención 30 días; restauración probada cada mes |
| RNF-10 | Disponibilidad | Disponible en horario de atención; ante un corte de internet muestra aviso claro (sin modo offline en el MVP). | 99% mensual |
| RNF-11 | Privacidad | Documentos de clientes en almacenamiento privado con enlaces temporales. | Ningún documento accesible por URL pública |
| RNF-12 | Mantenibilidad | TypeScript, código en GitHub, migraciones SQL versionadas, entorno de pruebas separado del real. | Cada cambio de BD es un archivo de migración |
| RNF-13 | Localización | Zona horaria America/La\_Paz, fechas dd/mm/aaaa, Bs con 2 decimales. | Fechas límite correctas a medianoche local |
| RNF-14 | Costo | US$0 durante el desarrollo; hasta unos US$25 al mes en producción. | Factura mensual |

## 4. Stack tecnológico recomendado

Recomiendo una app React + TypeScript instalable (PWA), alojada gratis en Cloudflare, con Supabase como backend: una base PostgreSQL relacional con login y archivos incluidos, sin servidor propio que mantener. Empezar cuesta US$0; en producción, unos US$25 al mes si se quiere respaldo gestionado.

&#91;embedded content: arquitectura · app estática + Supabase\]

La pantalla nunca cambia stock ni saldos directamente: llama a funciones de la base de datos que validan las reglas y guardan todo en una sola transacción.

| Capa | Herramienta | Por qué |
| --- | --- | --- |
| Interfaz | React + TypeScript + Vite | Lo que mejor programan las IA; tipado que evita errores |
| Diseño | Tailwind CSS + shadcn/ui | Componentes listos y responsive para celular y PC |
| Instalación | PWA (vite-plugin-pwa) | Un solo código se instala en celular y computadora |
| Datos en pantalla | supabase-js + TanStack Query | Lectura con caché y recarga automática |
| Formularios | React Hook Form + Zod | Validación de montos, fechas y campos obligatorios |
| Base de datos | Supabase PostgreSQL | Relacional: ideal para créditos, saldos y kardex |
| Lógica crítica | Funciones SQL (RPC) + triggers | Venta, abono y recepción atómicos; reglas imposibles de saltar |
| Permisos | Row Level Security por rol | Un vendedor no ve costos ni con acceso directo a la API |
| Login | Supabase Auth | Usuario y contraseña por empleado |
| Archivos | Supabase Storage | Fotos públicas de productos; documentos de clientes en bucket privado |
| Hosting | Cloudflare Pages / Workers (archivos estáticos) | Gratis y permitido para uso comercial |
| Código y respaldo | GitHub + GitHub Actions | Versiones del código y pg\_dump diario fuera de Supabase |
| Pruebas | Vitest + Playwright | Reglas de negocio y flujos completos en el navegador |

### Alternativas descartadas

- **Vercel gratis (Hobby):** su plan gratuito es solo para uso personal no comercial, y una herramienta de una tienda es uso comercial ([Vercel, Fair Use](https://vercel.com/docs/platform/fair-use-policy)).
- **Firebase / Firestore:** base NoSQL; los saldos, cuotas y kardex son relacionales y los reportes se complican.
- **Next.js con servidor:** no hace falta; la app está detrás de un login y no necesita SEO.
- **App nativa (Android/iOS):** doble trabajo; la PWA cubre ambos.
- **Low-code (AppSheet, Glide):** rápido al inicio, pero cobran por usuario y limitan reglas como precio mínimo y transacciones.

### Costos y límites del plan gratuito

El plan gratis de Supabase incluye 500 MB de base de datos, 1 GB de archivos, 5 GB de transferencia y 2 proyectos activos ([SSD Nodes, sept. 2026](https://www.ssdnodes.com/learn/is-supabase-free-cloud-vs-self-hosted)). Los proyectos gratis se pausan tras 7 días sin uso ([IT Path Solutions](https://www.itpathsolutions.com/supabase-free-tier-limits)), algo que no pasa en una tienda que lo usa a diario. En Cloudflare, los archivos estáticos se sirven gratis y sin límite ([Cloudflare](https://developers.cloudflare.com/pages/functions/pricing/)).

- Usar los 2 proyectos gratis: uno de pruebas y uno real.
- Comprimir fotos a unos 150 KB: 1 GB alcanza para unas 6.000 fotos.
- Al pasar a datos reales, elegir: plan Pro (\~US$25/mes, respaldos gestionados) o quedarse en gratis con el pg\_dump diario de GitHub Actions. Confirmar precios en supabase.com/pricing antes de lanzar.

### Decisiones de arquitectura

1. **Reglas en la base de datos:** `registrar_venta`, `registrar_pago`, `recibir_pedido` y `ajustar_stock` son funciones SQL transaccionales; el frontend solo las llama.
2. **Saldos calculados:** el saldo y el estado de cobranza salen de vistas, no de un campo que alguien edite.
3. **Auditoría automática:** un trigger genérico copia cada cambio en la tabla `auditoria`.
4. **Para programar con IA:** un archivo de contexto en el repositorio (CLAUDE.md o AGENTS.md) con estas reglas, el esquema SQL como fuente de verdad y tipos TypeScript generados con `supabase gen types`.

## 5. Esquema inicial de base de datos

La base v2.1 tiene 32 tablas en seis grupos y cinco vistas clave (`v_stock`, `v_por_reponer`, `v_cuotas`, `v_cartera` y `v_historial_cliente`). El stock vive en `stock_ubicacion` (una fila por variante y ubicación) y solo lo cambian las funciones; el saldo de cada crédito sale de sus cuotas, pagos e intereses.

&#91;embedded content: modelo de datos v2.1 · 32 tablas en 6 grupos\]

Cada variante vendida pasa a `venta_items`; una venta a crédito crea un `credito` del cliente con su plan de cuotas; cada `recepcion_item` aceptado suma stock en la ubicación donde se recibió.

Puntos de diseño:

- **Dinero** en `numeric(12,2)`, nunca `float`.
- **Nada se borra:** ventas y pagos se anulan con motivo y usuario.
- **Dos precios por variante:** `precio_contado` y `precio_credito`, más `precio_minimo` y `costo_ultimo` (este último oculto a vendedores).
- **Plan de pagos versionado:** el plan original es la versión 1; cada reprogramación crea una versión nueva y desactiva la anterior.
- **Cuotas automáticas:** `generar_cuotas` calcula fechas por modalidad y deja el redondeo en la última cuota (14.500 / 6 → 5 × 2.416 + 2.420).
- **Intereses:** un proceso diario (`pg_cron`) crea un `cargo_mora` por cuota atrasada; perdonarlo marca `condonado` con motivo.
- **Aplicación de pagos:** `pago_aplicaciones` dice qué parte de cada pago fue a interés y qué parte a cada cuota.

```sql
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
```

## 6. Plan por fases y próximos pasos

El siguiente paso es validar este documento con tu mamá, sobre todo las 12 preguntas que cambian la base de datos; después se diseñan las pantallas y recién entonces se programa. Cada incremento de construcción deja algo que ella ya puede usar.

1. **Análisis (esta versión):** responder P1–P32, aprobar o corregir las RN y cerrar la versión 2 de este documento.
2. **Diseño:** bocetos de 6 pantallas clave (buscador de stock, nueva venta, cartera, ficha de cliente con abono, nuevo pedido, recepción), probados en el celular de tu mamá; luego la migración SQL v1 definitiva.
3. **Construcción por incrementos:**
   1. Login y roles, catálogo con variantes, carga inicial, buscador de stock y "Por reponer" (resuelve la frustración diaria).
   2. Clientes y documentos, ventas al contado y a crédito, abonos con recibo, cartera (resuelve "quién me debe").
   3. Proveedores, pedidos, recepción con diferencias y reclamos (resuelve el estrés de los pedidos).
   4. Pantalla de inicio, reporte diario, auditoría, anulaciones y recordatorio por WhatsApp.
4. **Pruebas:** pruebas automáticas de las funciones SQL (vender sin stock, pagar más que el saldo, vendedor intentando ver costos) y prueba de aceptación con tu mamá usando casos reales.
5. **Puesta en marcha:** conteo físico inicial; cargar cada crédito vigente del cuaderno como crédito "migrado" con su saldo actual y fecha límite; 2 semanas usando sistema y cuadernos en paralelo; capacitación de empleados.
6. **Mantenimiento:** revisar respaldos cada mes y priorizar la fase 2 según lo que ella pida al usarlo.

### Lo que necesito de ti para la versión 2

- [ ] N1 (cómo se calcula el interés por mora): es lo único que falta para programar los intereses.
- [ ] P1 (rebajas), P23 (incobrables) y P25 (pedidos mal entregados), conversadas con el dueño.
- [ ] N3 a N8: no bloquean, se usa la propuesta mientras tanto.
- [ ] Precio al contado, precio a crédito y costo de 3 productos reales, para probar los cálculos.
- [ ] El contrato en Word o PDF (o una foto más nítida) para copiar el formato con logo, sello y texto legal.
- [ ] Cuántos depósitos hay y cómo los llaman.
