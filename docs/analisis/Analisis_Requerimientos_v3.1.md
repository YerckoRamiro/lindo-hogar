# Lindo Hogar — Análisis de Requerimientos y Arquitectura (v3.1)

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

**Versión 3.1 (27/11/2026):** incorpora las respuestas oficiales del negocio, que reemplazan a las anteriores donde no coinciden. Cambios principales: sin intereses por atraso, rebaja fija de Bs 50 (máximo 100), a cuenta mínimo Bs 500, límite de productos a crédito por cliente, apartados, entregas a domicilio y deudas con proveedores. La 3.1 suma el número de serie al MVP, quita la factura electrónica y la elección de ubicación al vender. En las reglas, **Oficial** sale de esas respuestas, **Entrevista** de rondas anteriores y **Propuesta** es un supuesto por confirmar.

## 1. Vacíos y dudas por resolver

Las respuestas oficiales del negocio (26/11/2026) responden las 32 preguntas y reemplazan a las anteriores donde no coinciden; lo que no respondieron se toma de las rondas anteriores. 18 respuestas cambian o completan el sistema. La más importante: **no se cobran intereses por atraso**, así que desaparecen la mora, su cálculo nocturno y el perdón de intereses.

### Respuestas oficiales comparadas con las anteriores

| Msj / P | Tema | Respuesta oficial | Antes | Cambio en el sistema |
| --- | --- | --- | --- | --- |
| 1 / P1 | Rebajas | Bs 50 normal, Bs 100 como máximo. | Sin respuesta (propuesta: precio mínimo) | Rebaja fija Bs 50 por producto; de 50 a 100 con autorización; más de 100 no se permite. Se elimina el precio mínimo. |
| 2 / P2 | Ventas al contado | Se anotan ambas. | Igual | Sin cambio. |
| 3 / P6 | Qué venden | Muebles, colchones, electrodomésticos, sofás. | Igual | Sin cambio. |
| 4 / P7 | Qué diferencia un producto | Medidas, material y modelos. | Marca y modelo | La variante suma **medida y material**. |
| 5 / P9 | Ubicaciones | Hay depósitos. | Un depósito | Tienda y **varios depósitos**. |
| 6 / P11 | Conteo | Se cuenta cada vez que llega mercadería; si no cuadra, se vuelve a contar. | No era rutinario | Conteo al recibir obligatorio y recuento si no cuadra. |
| 7 / P14 | Plan de cuotas | Cuotas fijas acordadas. | Igual | Sin cambio. |
| 8 / P15 | Precio e intereses | El precio a crédito es más alto. Si se atrasan **no se cobra más** de lo acordado. | Interés por cuota atrasada | **Se eliminan los intereses por mora.** |
| 9 / P16 | Crédito atrasado | Se le da más plazo y se espera. | Reprogramar, con intereses | "Dar más plazo" = plan nuevo sin recargo. |
| 10 / P20 | Documentos | Se guardan como respaldo; sí guardaría fotos. | Foto opcional | Foto de documentos recomendada en cada crédito. |
| 11 / P23 | Cliente que no paga | Se recupera el producto. | Propuesta | Confirmado. |
| 12 / P25 | Pedido mal entregado | Se pide al proveedor que lo cambie. | Propuesta | El reclamo se cierra como "cambiado". |
| 13 / P3 | Medios de pago | Efectivo, QR y transferencia. | Efectivo y QR | Se agrega **transferencia**. |
| 14 / P4 | Factura | A quien la pide; se pide su NIT. | Preferido CI | Factura con **NIT**. |
| 15 / P5 | Entregas y apartados | Sí hay entregas a domicilio y se separan productos. | Sin respuesta | **Nuevo en el MVP:** entregas y apartados. |
| 16 / P28 | Cambios | No ha pasado; solo cambios, en menos de 24 horas. | Propuesta: 7 días | Solo cambios, dentro de 24 horas; no se devuelve dinero. |
| 17 / P29 | Devolución en crédito | No saben; "responde tú". | Propuesta | Se mantiene: el cambio o devolución ajusta el saldo. |
| 18 / P8 | Cantidad de productos | Unos 12. | Lista de categorías | Catálogo chico: carga inicial a mano. |
| 19 / P10 | Stock mínimo | Los que más salen, se reponen cuando queda 1. | 2 a 3 unidades | Stock mínimo por defecto = **1**. |
| 20 / P12 | Costos | Solo la dueña los conoce. | Igual | Sin cambio. |
| 21 / P13 | Monto a cuenta | Mínimo Bs 500, máximo Bs 3.000 según el producto. | No fijo; podía ser 0 | A cuenta **mínimo Bs 500**; sugerido por producto entre 500 y 3.000. |
| 22 / P17 | Varios créditos | Cliente fijo: 5 a 6 productos a crédito; los demás, 1. | 2 créditos sin atrasos | Límite por productos: **6 cliente fijo, 1 los demás**. |
| 23 / P18 | Garante | Sí se pide. | Igual | Sin cambio. |
| 24 / P21 | Recordatorios WhatsApp | Sí sirven. | Igual | Sin cambio. |
| 25 / P22 | Recibos | Siempre. | Igual | Sin cambio. |
| 26 / P24 | Canal de pedidos | Todos, más WhatsApp y llamadas. | Igual | Sin cambio. |
| 27 / P26 | Entregas parciales | A veces. | Igual | Sin cambio. |
| 28 / P27 | Pago a proveedores | Se compra a crédito y se paga cuando hay dinero. | Contado o crédito con fecha | **Nuevo en el MVP:** deuda con proveedores y abonos. |
| 29 / P31 | Empleados | No deben hacer cambios en el sistema. | Propuesta | Confirmado: precios, usuarios y configuración solo la dueña. |
| 30 / P32 | Caja | A veces, solo cuando hay venta. | Sin respuesta | Reporte diario en el MVP; arqueo en fase 2. |

Se mantienen de rondas anteriores: tipo + marca + modelo del producto, rol Encargado, garante con CI, celular y domicilio, familiar de referencia obligatorio, pagos aplicados a la cuota más antigua, y precio a crédito fijo por producto.

Categorías iniciales: **Muebles** (roperos, tocadores, camas, somieres, espaldares), **Colchones**, **Sofás y living**, **Electrodomésticos** (cocinas, lavadoras, refrigeradores, televisores, celulares).

### Lo que muestran los cuadernos

- **Inventario:** cada fila es un producto (tipo + línea + modelo, por ejemplo "Ropero Izzi Dione M1") con su lista de colores, si viene armado o para armar, y la foto del catálogo. Casi nunca dice cuántas unidades hay, que es justo el dolor de "no saber rápido qué hay".
- **Colores combinados:** hay colores de dos tonos ("Castaño Marfil", "Adobe/Marfil"); el sistema los guardará con un formato único ("Castaño / Marfil") para que la búsqueda funcione.
- **Contrato de crédito:** un mismo crédito incluye varios productos, un pago "a cuenta" (Bs 2.000), el saldo (Bs 14.500) y un plan mensual de 6 cuotas el mismo día de cada mes, con firmas de entrega y recepción y valor legal. El sistema debe generar este documento.
- **Redondeo:** 6 cuotas de Bs 2.416 suman Bs 14.496, no 14.500. Faltan Bs 4 que hoy no quedan anotados en ningún lado.

### Preguntas pendientes

| # | Área | Pregunta | Propuesta estándar | Cambia la BD |
| --- | --- | --- | --- | --- |
| N13 | Rebajas | ¿Los Bs 50 son por producto o por toda la venta? ¿Quién autoriza entre Bs 50 y 100? | Por producto; autoriza la dueña. | No |
| N15 | Crédito | ¿Se puede dar crédito con menos de Bs 500 a cuenta a un cliente fiel? | No, salvo autorización de la dueña. | No |
| N16 | Apartados | ¿Cuánto adelanto, en cuántos días se completa y qué pasa con el adelanto si no completa? | Adelanto libre, 30 días, no se devuelve en dinero. | No |
| N18 | Inventario | ¿Cómo se llaman los depósitos? | Se cargan al configurar. | No |
| N3 | Crédito | Si el saldo no se divide exacto, ¿la última cuota absorbe la diferencia? | Sí, la última cuota. | No |
| N5 | Inventario | En el cuaderno de inventario, ¿qué significa lo resaltado en amarillo? | Por definir. | No |

**Respondidas el 27/11/2026:**

| # | Respuesta | Cambio en el sistema |
| --- | --- | --- |
| N14 | El cliente fijo lo decide la dueña o quien aprueba el crédito: es el que viene regularmente. | Lo marca la dueña o el encargado al aprobar (RN-54). |
| N17 | El costo de envío no es fijo. | Se anota un costo variable en cada entrega (RN-61). |
| N4 | Armado y para armar tienen el mismo precio. | La presentación no cambia el precio (RN-02). |
| N6 | Sí anotan el número de serie. | Número de serie pasa al MVP (RN-46, RF-44). |
| N7 | La tienda y la mercadería están en el mismo lugar. | Al vender no se elige ubicación (RN-12, RF-08). |
| N8 | Por ahora el mismo contrato; luego cambiará. | Plantilla de contrato configurable. |
| N10 | Factura en talonario físico; no hace falta factura por el sistema. | Se retira la factura electrónica (RF-39); solo se anota el número. |

Ya no queda ninguna pregunta original sin responder. Desaparecen N1 (cálculo del interés), N9 (pago a interés o cuota) y N12 (buen historial, reemplazada por "cliente fijo"). Ninguna pregunta pendiente frena el desarrollo; mientras tanto se usa la propuesta estándar.

## 2. Reglas de negocio (RN)

Versión 3.1: 61 reglas vigentes, 47 confirmadas por el negocio y 14 propuestas. RN-49 (perdonar intereses) se retira porque ya no hay intereses. La regla más importante sigue siendo RN-04: el stock solo cambia con un movimiento registrado, así nada se "olvida anotar".

| ID | Área | Regla | Origen |
| --- | --- | --- | --- |
| RN-01 | Inventario | Todos los productos se compran ya hechos a un proveedor; Lindo Hogar no fabrica. | Entrevista |
| RN-02 | Inventario | Un producto se identifica por tipo, marca y modelo. Se vende por variante: color (opcional), medida, material y presentación (armado / para armar, con el mismo precio). | Oficial |
| RN-03 | Inventario | Cada variante tiene un stock mínimo (1 por defecto). Si lo disponible en tienda y depósitos, sin contar lo apartado, llega a ese número, aparece en "Por reponer". | Oficial |
| RN-04 | Inventario | El stock solo cambia por un movimiento registrado (recepción, venta, cambio, anulación, transferencia o ajuste), siempre con su ubicación. | Propuesta |
| RN-05 | Inventario | No se puede vender ni apartar más de lo disponible en la ubicación de donde sale. | Propuesta |
| RN-06 | Inventario | Los ajustes por pérdida, daño o conteo los aprueba solo la dueña y llevan motivo. | Propuesta |
| RN-07 | Inventario | Un producto con historial no se borra, se desactiva. | Propuesta |
| RN-08 | Precios | Cada variante tiene costo, precio al contado y precio a crédito; los fija la dueña. Solo ella ve el costo. | Oficial |
| RN-09 | Ventas | Toda venta, al contado o a crédito, se registra y descuenta stock en el momento. | Oficial |
| RN-10 | Ventas | La venta al contado parte del precio al contado y la venta a crédito del precio a crédito. | Entrevista |
| RN-11 | Ventas | El vendedor puede rebajar hasta Bs 50 por producto. Entre Bs 50 y 100 necesita autorización de la dueña. Más de Bs 100 no se permite. | Oficial |
| RN-12 | Ventas | Cada venta registra vendedor, fecha, hora y medio de pago (efectivo, QR o transferencia). La tienda y el depósito están en el mismo lugar, así que al vender no se elige ubicación. | Oficial |
| RN-13 | Ventas | Una venta no se edita; se anula con motivo (solo la dueña) y la anulación devuelve el stock. | Propuesta |
| RN-14 | Ventas | Si el cliente no se convence, el sistema muestra productos de la misma categoría con stock. | Entrevista |
| RN-15 | Clientes | Solo se da crédito a clientes con CI, nombre, celular, dirección y teléfono de un familiar de referencia. | Entrevista + contrato |
| RN-16 | Clientes | Para aprobar un crédito, el cliente presenta boleta de pago, NIT o datos de su empleador. | Entrevista |
| RN-17 | Clientes | Los documentos se guardan en físico como respaldo y, además, en foto dentro del sistema. | Oficial |
| RN-18 | Clientes | La dueña y los empleados de confianza (rol Encargado) aprueban créditos. | Entrevista |
| RN-19 | Clientes | Un cliente con cuotas atrasadas no recibe un nuevo crédito. | Entrevista |
| RN-20 | Clientes | No hay monto máximo de crédito; el límite es por cantidad de productos (RN-54). | Oficial |
| RN-21 | Créditos | Todo crédito nace de una venta y tiene cuotas fijas: modalidad (diaria, semanal, quincenal o mensual), número de cuotas y fecha de la primera. La fecha límite es la de la última cuota. | Oficial |
| RN-22 | Créditos | Saldo = total a crédito − pagos válidos (incluido el pago a cuenta) − devoluciones. Sin intereses. | Oficial |
| RN-23 | Créditos | Se aceptan pagos en cualquier fecha, adelantados o atrasados, y de cualquier monto. | Entrevista |
| RN-24 | Créditos | Un pago no puede superar el saldo pendiente. | Propuesta |
| RN-25 | Créditos | Cada pago genera un recibo numerado. No se edita; solo la dueña lo anula, con motivo. | Oficial |
| RN-26 | Créditos | Estado de cobranza: Al día, Por vencer (cuota en 3 días o menos), Con atraso, Vencido (pasó la última cuota) y Pagado. | Entrevista |
| RN-27 | Créditos | Un atraso no genera intereses ni recargos: el cliente nunca paga más de lo acordado. | Oficial |
| RN-28 | Créditos | Si el cliente se atrasa, se le puede dar más plazo: las cuotas pendientes se reemplazan por un plan nuevo sin recargo. El plan anterior se guarda; lo decide la dueña. | Oficial |
| RN-29 | Créditos | Cuando el saldo llega a cero, el crédito se cierra solo como Pagado. | Propuesta |
| RN-30 | Créditos | Si el cliente deja de pagar, se recupera el producto, el crédito se cierra como incobrable y el producto vuelve al stock como "recuperado". | Oficial |
| RN-31 | Créditos | El monto a cuenta mínimo es Bs 500. Cada producto tiene un monto sugerido entre Bs 500 y 3.000. | Oficial |
| RN-32 | Proveedores | Todo pedido a proveedor se registra con variante, cantidad y costo antes de enviarlo. | Entrevista |
| RN-33 | Proveedores | Un pedido enviado no se modifica; un cambio es un pedido nuevo. | Propuesta |
| RN-34 | Proveedores | La mercadería entra al stock solo mediante una recepción ligada a un pedido. | Propuesta |
| RN-35 | Proveedores | Al recibir, cada línea se cuenta y se compara con lo pedido; solo lo aceptado entra al stock. | Oficial |
| RN-36 | Proveedores | Cada diferencia abre un reclamo; lo normal es pedir al proveedor que cambie el producto. | Oficial |
| RN-37 | Proveedores | Un pedido se puede recibir en varias entregas. | Oficial |
| RN-38 | Cambios | Solo se aceptan cambios de producto, dentro de las 24 horas y en buen estado. No se devuelve dinero. | Oficial |
| RN-39 | Cambios | Si un producto comprado a crédito se cambia por otro de distinto precio, el saldo se ajusta. | Propuesta |
| RN-40 | Permisos | Cada persona tiene su propio usuario; no se comparten cuentas. | Propuesta |
| RN-41 | Permisos | Hay tres roles: Dueña, Encargado y Vendedor (ver la matriz). | Entrevista |
| RN-42 | Permisos | Solo la dueña ve costos, fija precios, autoriza rebajas mayores a Bs 50, aprueba ajustes, anula, da más plazo, marca incobrables, cambia la configuración y crea usuarios. | Oficial |
| RN-43 | Auditoría | Toda acción que mueve dinero o stock guarda usuario, fecha y hora, y nunca se borra. | Entrevista |
| RN-44 | Privacidad | Las fotos de documentos solo las ven la dueña y el encargado. | Propuesta |
| RN-45 | Inventario | Hay una tienda y varios depósitos. Mover mercadería entre ellos es una transferencia registrada. | Oficial |
| RN-46 | Inventario | Celulares y electrodomésticos registran su número de serie por unidad, al recibirlos y al venderlos. | Oficial |
| RN-47 | Créditos | Las fechas de las cuotas se calculan desde la primera según la modalidad; en mensual, el mismo día de cada mes. | Entrevista + contrato |
| RN-48 | Créditos | Si el saldo no se divide exacto, la última cuota absorbe la diferencia. | Propuesta |
| RN-49 | — | Retirada en v3.0: no hay intereses que perdonar. | — |
| RN-50 | Créditos | Cada crédito genera un contrato imprimible con datos del cliente, productos, a cuenta, saldo, cuotas y firmas. | Entrevista + contrato |
| RN-51 | Créditos | Cada pago se aplica a las cuotas, de la más antigua a la más nueva. | Entrevista |
| RN-52 | Precios | El precio a crédito es fijo por variante; no cambia con el número de cuotas. | Entrevista |
| RN-53 | Ventas | Se da factura a quien la pide, con su NIT y razón social. La factura se hace en talonario físico; el sistema solo guarda su número. | Oficial |
| RN-54 | Clientes | Un cliente fijo puede tener hasta 6 productos a crédito a la vez; los demás clientes, 1. Cliente fijo es el que viene regularmente; lo decide la dueña o quien aprueba el crédito. | Oficial |
| RN-55 | Clientes | Se pide garante con CI, celular y dirección de domicilio obligatorios. Sin garante, solo con familiar de referencia. | Entrevista |
| RN-56 | Clientes | Al aprobar, el sistema muestra el historial del cliente: créditos, productos a crédito, atrasos y veces que se le dio más plazo. | Propuesta |
| RN-57 | Proveedores | Cada pedido registra su canal: WhatsApp, llamada, visita o catálogo. | Oficial |
| RN-58 | Proveedores | Las compras suelen ser a crédito: el sistema registra la deuda con cada proveedor y los abonos hasta pagarla. | Oficial |
| RN-59 | Cobranza | Los recordatorios por WhatsApp van sobre todo a clientes con cuotas atrasadas. | Entrevista |
| RN-60 | Apartados | Un producto se puede separar con un adelanto: queda reservado hasta que el cliente complete el pago o se cancele el apartado. | Oficial |
| RN-61 | Entregas | Una venta puede llevar entrega a domicilio con dirección, fecha, estado (pendiente, en camino, entregado) y un costo de envío variable que se anota en cada caso. | Oficial |
| RN-62 | Inventario | La mercadería se cuenta cada vez que llega; si no cuadra, se vuelve a contar antes de cerrar la recepción. | Oficial |

### Matriz de permisos propuesta

| Acción | Dueña | Encargado | Vendedor |
| --- | --- | --- | --- |
| Consultar stock, características y precios públicos | Sí | Sí | Sí |
| Vender y rebajar hasta Bs 50 por producto | Sí | Sí | Sí |
| Autorizar rebaja entre Bs 50 y 100 | Sí | No | No |
| Registrar clientes, garantes y abonos | Sí | Sí | Sí |
| Crear apartados y programar entregas | Sí | Sí | Sí |
| Aprobar un crédito y generar el contrato | Sí | Sí | No |
| Ver documentos e historial del cliente | Sí | Sí | No |
| Crear pedidos, recibir y contar mercadería | Sí | Sí | No |
| Transferir entre tienda y depósitos | Sí | Sí | No |
| Registrar pagos a proveedores | Sí | No | No |
| Dar más plazo, marcar incobrable, marcar cliente fijo | Sí | No | No |
| Ver costos, ganancias y reportes de dinero | Sí | No | No |
| Aprobar ajustes, anular ventas o pagos | Sí | No | No |
| Cambiar precios, configuración y usuarios | Sí | No | No |

## 3. Requerimientos funcionales y no funcionales

En la versión 3.1 el MVP tiene 41 requerimientos funcionales. Salen los intereses por mora (RF-42 y RF-43); entran apartados (RF-49), entregas a domicilio (RF-50) y el límite de productos por cliente (RF-51), y la deuda con proveedores pasa al MVP (RF-48). La columna *Dolor* indica qué problema resuelve cada uno.

### Requerimientos funcionales (RF)

| ID | Módulo | Requerimiento | Prioridad | Dolor |
| --- | --- | --- | --- | --- |
| RF-01 | Inventario | Registrar productos con categoría, tipo, marca, modelo, descripción, foto y proveedor habitual. | MVP | Saber qué tiene |
| RF-02 | Inventario | Registrar variantes (color opcional, medida, material, armado / para armar) con código, precio al contado, precio a crédito, costo, monto a cuenta sugerido (Bs 500 a 3.000), stock mínimo (1) y foto. | MVP | Colores y medidas disponibles |
| RF-03 | Inventario | Buscador por nombre, marca, modelo, color o medida que muestra en una pantalla el stock en tienda y en cada depósito, lo apartado y lo disponible, con foto y precios públicos. | MVP | Colores disponibles |
| RF-04 | Inventario | Listas "Por reponer" (disponible en o bajo el mínimo) y "Agotados". | MVP | Qué le falta |
| RF-05 | Inventario | Historial de movimientos (kardex) por variante y ubicación. | MVP | "¿Dónde está, se vendió?" |
| RF-06 | Inventario | Ajuste de inventario con motivo (lo aprueba la dueña). | MVP | Descuadres |
| RF-07 | Inventario | Carga inicial de los cerca de 12 productos con sus variantes y stock. | MVP | Pasar los cuadernos |
| RF-08 | Ventas | Registrar venta al contado o a crédito con una o más variantes y medio de pago (efectivo, QR o transferencia); descuenta stock. | MVP | Inventario exacto |
| RF-09 | Ventas | Controlar la rebaja: hasta Bs 50 por producto libre, de 50 a 100 con autorización de la dueña, más de 100 bloqueada. | MVP | Control de rebajas |
| RF-10 | Ventas | Anular una venta con motivo, devolviendo el stock. | MVP | Errores de registro |
| RF-11 | Ventas | Comprobante de venta para compartir por WhatsApp o imprimir. | MVP | Respaldo al cliente |
| RF-12 | Clientes | Registrar cliente (CI, celular, dirección, empleador, familiar de referencia, NIT y razón social) y buscarlo por nombre, CI o celular. | MVP | Quién debe |
| RF-13 | Clientes | Registrar los documentos presentados y subir su foto. | MVP | Respaldo del crédito |
| RF-14 | Créditos | Lista de verificación antes de aprobar: documentos, sin cuotas atrasadas, límite de productos, garante o familiar de referencia, a cuenta de al menos Bs 500. | MVP | Criterio de crédito |
| RF-15 | Créditos | Crear el crédito desde la venta: a cuenta, modalidad, número de cuotas fijas y fecha de la primera. El sistema muestra la cuota antes de confirmar y genera las fechas. | MVP | Quién debe |
| RF-16 | Créditos | Registrar abonos (efectivo, QR o transferencia), aplicarlos a las cuotas y emitir recibo numerado. | MVP | Olvidar anotar |
| RF-17 | Créditos | Cartera: todos los que deben, con saldo, cuotas atrasadas, próxima cuota, semáforo y total por cobrar. | MVP | Quién debe (dolor n.º 1) |
| RF-18 | Créditos | Ficha del cliente con su plan cuota por cuota, pagos e historial. | MVP | Quién debe |
| RF-19 | Créditos | Recordatorio por WhatsApp con la cuota, el saldo y la fecha ya escritos, y lista de clientes atrasados. | MVP | Cobranza |
| RF-20 | Créditos | Dar más plazo (plan nuevo sin recargo) y marcar incobrable con recuperación del producto (solo dueña). | MVP | Créditos atrasados |
| RF-21 | Proveedores | Registrar proveedores con contacto, NIT y notas. | MVP | Pedidos |
| RF-22 | Proveedores | Crear un pedido desde "Por reponer" o a mano, con su canal, y compartirlo por WhatsApp. | MVP | Pedido mal entregado |
| RF-23 | Proveedores | Recibir el pedido contando línea por línea (conforme, faltante, sobrante, distinto, dañado), con recuento si no cuadra, foto opcional y entregas parciales. | MVP | Pedido mal entregado (estrés n.º 1) |
| RF-24 | Proveedores | Reclamos al proveedor hasta que cambie el producto o se cierre. | MVP | Pedido mal entregado |
| RF-25 | Usuarios | Inicio de sesión con tres roles; el vendedor ve solo precios públicos, stock y características. | MVP | Empleados |
| RF-26 | Usuarios | La dueña da de alta, baja y cambia el rol de los usuarios. | MVP | Empleados |
| RF-27 | Usuarios | Registro de auditoría consultable por la dueña. | MVP | Olvidar anotar |
| RF-28 | Reportes | Inicio: cuotas que vencen hoy, atrasados, entregas del día, apartados por vencer, por reponer, ventas del día. | MVP | Todos |
| RF-29 | Reportes | Reporte diario de ventas y cobros por empleado y medio de pago. | MVP | Descuadres |
| RF-30 | Inventario | Al buscar, sugerir productos de la misma categoría con stock. | MVP | Ofrecer alternativas |
| RF-31 | Ventas | Cambios de producto dentro de 24 horas, ligados a la venta original. | Fase 2 | Cambios |
| RF-32 | Inventario | Conteo físico por ubicación, con diferencias contra el sistema y recuento. | MVP | "Falta algo" |
| RF-33 | Proveedores | Indicador de cumplimiento por proveedor. | Fase 2 | Elegir proveedor |
| RF-34 | Reportes | Ventas por período, más vendidos, margen por producto, exportar a Excel. | Fase 2 | Decisiones |
| RF-35 | Caja | Apertura y cierre de caja con arqueo. | Fase 2 | Descuadres |
| RF-36 | Inventario | Código de barras o QR con lectura por cámara. | Fase 3 | Rapidez |
| RF-37 | Créditos | Recordatorios automáticos por WhatsApp. | Fase 3 | Cobranza |
| RF-38 | Proveedores | Integrado en RF-48. | — | — |
| RF-39 | Ventas | Retirado: la factura se hace en talonario físico. | — | Impuestos |
| RF-40 | Inventario | Stock por ubicación (tienda y depósitos) y transferencias registradas. | MVP | "¿Dónde está?" |
| RF-41 | Créditos | Generar el contrato de crédito en PDF, con el formato actual, para imprimir y firmar. | MVP | Respaldo legal |
| RF-42 | — | Retirado en v3.0: no hay intereses por mora. | — | — |
| RF-43 | — | Retirado en v3.0: no hay intereses que perdonar. | — | — |
| RF-44 | Inventario | Número de serie por unidad para celulares y electrodomésticos. | MVP | Garantías |
| RF-45 | Créditos | Historial del cliente visible al aprobar: créditos, productos a crédito, atrasos, veces con más plazo. | MVP | Decidir a quién dar crédito |
| RF-46 | Créditos | Registrar el garante (CI, celular y domicilio obligatorios) y mostrarlo en el contrato. | MVP | Respaldo del crédito |
| RF-47 | Ventas | Registrar NIT, razón social y número de la factura emitida. | MVP | Facturación |
| RF-48 | Proveedores | Deuda con proveedores: compras a crédito, abonos, saldo por proveedor y fecha acordada. | MVP | "¿A quién le debo?" |
| RF-49 | Apartados | Separar productos con adelanto: reservar stock, registrar abonos con recibo, completar (pasa a venta) o cancelar. | MVP | Productos separados |
| RF-50 | Entregas | Programar entregas a domicilio, ver las del día y marcarlas como entregadas. | MVP | Entregas |
| RF-51 | Créditos | Marcar cliente fijo y controlar el límite de productos a crédito (6 fijo, 1 los demás). | MVP | Criterio de crédito |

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

La base v3.0 tiene 36 tablas en seis grupos y seis vistas clave (`v_stock`, `v_por_reponer`, `v_cuotas`, `v_cartera`, `v_historial_cliente` y `v_deuda_proveedores`). Ya no hay intereses: el saldo de un crédito es lo acordado menos lo pagado. Se probó en PostgreSQL 16 con un caso de crédito, un apartado y una deuda con proveedor.

&#91;embedded content: modelo de datos v3.0 · 36 tablas en 6 grupos\]

Cada variante vendida pasa a `venta_items`; una venta a crédito crea un `credito` del cliente con su plan de cuotas; cada `recepcion_item` aceptado suma stock en la ubicación donde se recibió.

Puntos de diseño:

- **Dinero** en `numeric(12,2)`, nunca `float`.
- **Nada se borra:** ventas y pagos se anulan con motivo y usuario.
- **Sin intereses:** se eliminan `cargos_mora`, el cálculo nocturno y `pg_cron`. Dar más plazo es una versión nueva de `planes_pago`.
- **Rebajas:** `venta_items.rebaja` se calcula sola; la base rechaza más de Bs 100 y la función de venta pide autorización entre Bs 50 y 100.
- **Apartados:** `stock_ubicacion.reservado` separa lo apartado; lo disponible es cantidad menos reservado.
- **Deudas con proveedores:** `pagos_proveedor` registra los abonos; `v_deuda_proveedores` muestra el saldo.
- **Cuotas automáticas:** `generar_cuotas` deja el redondeo en la última cuota (14.500 / 6 → 5 × 2.416 + 2.420).

```sql
-- =========================================================
-- LINDO HOGAR · Esquema v3.0 (PostgreSQL / Supabase)
-- Cambio principal frente a v2.1: NO hay intereses por atraso.
-- =========================================================
create extension if not exists pg_trgm;   -- búsqueda por texto parcial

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
-- Valores iniciales (respuestas oficiales):
-- ('rebaja_fija_bs', '50')                 RN-11: rebaja normal por producto
-- ('rebaja_maxima_bs', '100')              RN-11: tope con autorización
-- ('a_cuenta_minimo_bs', '500')            RN-31
-- ('max_productos_credito_fijo', '6')      RN-54: cliente fijo
-- ('max_productos_credito_normal', '1')    RN-54: cliente no fijo
-- ('horas_cambio', '24')                   RN-38
-- ('dias_por_vencer', '3')                 RN-26

-- ---------- 2. Catálogo e inventario ----------
create table categorias (
  id      bigint generated always as identity primary key,
  nombre  text not null unique,           -- Muebles, Colchones, Electrodomésticos, Sofás...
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
  tipo                   text not null,         -- Ropero, Sofá, Colchón, Refrigerador...
  marca                  text not null,
  modelo                 text not null,
  nombre                 text generated always as (tipo || ' ' || marca || ' ' || modelo) stored,
  descripcion            text,
  foto_catalogo_path     text,
  lleva_serie            boolean not null default false,
  activo                 boolean not null default true,
  creado_en              timestamptz not null default now(),
  unique (tipo, marca, modelo)
);

create table variantes (                       -- RN-02: color + medida + material + presentación
  id                 bigint generated always as identity primary key,
  producto_id        bigint not null references productos(id),
  sku                text not null unique,
  color              text,                     -- opcional (un TV no tiene color)
  medida             text,                     -- 2 plazas, 1.40 x 1.90, 55 pulgadas...
  material           text,                     -- madera, melamina, tela, cuerina...
  presentacion       text not null default 'no_aplica'
                       check (presentacion in ('armado','para_armar','no_aplica')),
  precio_contado     numeric(12,2) not null check (precio_contado >= 0),
  precio_credito     numeric(12,2) not null,
  costo_ultimo       numeric(12,2) not null default 0,       -- solo propietario
  a_cuenta_sugerida  numeric(12,2)
                       check (a_cuenta_sugerida between 500 and 3000),   -- RN-31
  stock_minimo       integer not null default 1 check (stock_minimo >= 0),  -- RN-03
  foto_path          text,
  activo             boolean not null default true,
  check (precio_credito >= precio_contado),
  unique nulls not distinct (producto_id, color, medida, material, presentacion)
);

create table ubicaciones (                     -- RN-45: tienda y depósitos
  id      bigint generated always as identity primary key,
  nombre  text not null unique,
  tipo    text not null check (tipo in ('tienda','deposito')),
  activo  boolean not null default true
);

create table stock_ubicacion (
  variante_id   bigint not null references variantes(id),
  ubicacion_id  bigint not null references ubicaciones(id),
  cantidad      integer not null default 0 check (cantidad >= 0),     -- RN-05
  reservado     integer not null default 0 check (reservado >= 0),    -- apartados (RN-60)
  primary key (variante_id, ubicacion_id),
  check (reservado <= cantidad)
);

create table movimientos_inventario (           -- kardex (RN-04)
  id                bigint generated always as identity primary key,
  variante_id       bigint not null references variantes(id),
  ubicacion_id      bigint not null references ubicaciones(id),
  tipo              text not null check (tipo in ('inicial','compra','venta','anulacion_venta',
                      'cambio_entrada','cambio_salida','devolucion_proveedor',
                      'transferencia_salida','transferencia_entrada','ajuste','recuperado')),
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

create table transferencias (                  -- tienda <-> depósitos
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

create table conteos_fisicos (                 -- RF-32: al recibir y cuando no cuadra
  id            bigint generated always as identity primary key,
  ubicacion_id  bigint not null references ubicaciones(id),
  motivo        text not null default 'control' check (motivo in ('recepcion','control','recuento')),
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
  id                     bigint generated always as identity primary key,
  ci                     text not null unique,
  nombre                 text not null,
  celular                text not null,
  direccion              text,
  nit                    text,                       -- RN-53: para factura
  razon_social           text,
  empleador_nombre       text,
  empleador_telefono     text,
  empleador_direccion    text,
  ocupacion              text,
  referencia_nombre      text not null,              -- RN-15: familiar de referencia
  referencia_telefono    text not null,
  referencia_parentesco  text,
  es_cliente_fijo        boolean not null default false,   -- RN-54
  bloqueado              boolean not null default false,
  notas                  text,
  creado_por             uuid references perfiles(id),
  creado_en              timestamptz not null default now()
);

create table documentos_cliente (                 -- RN-16, RN-17, RN-44
  id                bigint generated always as identity primary key,
  cliente_id        bigint not null references clientes(id),
  tipo              text not null check (tipo in ('boleta_pago','nit','datos_empleador','carnet','otro')),
  archivado_fisico  boolean not null default true,
  foto_path         text,                           -- bucket privado
  fecha_documento   date,
  verificado_por    uuid references perfiles(id),
  verificado_en     timestamptz,
  notas             text,
  creado_en         timestamptz not null default now()
);

create table garantes (                           -- RN-55
  id            bigint generated always as identity primary key,
  ci            text not null unique,
  nombre        text not null,
  celular       text not null,
  direccion     text not null,                    -- domicilio, siempre obligatorio
  empleador     text,
  foto_ci_path  text,
  creado_por    uuid references perfiles(id),
  creado_en     timestamptz not null default now()
);

-- ---------- 4. Ventas, apartados y entregas ----------
create sequence seq_venta;
create sequence seq_recibo;                       -- compartida: abonos de crédito y de apartado

create table apartados (                          -- RN-60: producto separado con adelanto
  id              bigint generated always as identity primary key,
  numero          integer not null unique default nextval('seq_venta'),
  cliente_id      bigint not null references clientes(id),
  total           numeric(12,2) not null check (total > 0),
  fecha_limite    date not null,
  estado          text not null default 'activo' check (estado in ('activo','completado','cancelado')),
  creado_por      uuid not null references perfiles(id),
  motivo_cancelacion text,
  creado_en       timestamptz not null default now(),
  check (estado <> 'cancelado' or motivo_cancelacion is not null)
);

create table apartado_items (
  id               bigint generated always as identity primary key,
  apartado_id      bigint not null references apartados(id),
  variante_id      bigint not null references variantes(id),
  ubicacion_id     bigint not null references ubicaciones(id),
  cantidad         integer not null check (cantidad > 0),
  precio_unitario  numeric(12,2) not null check (precio_unitario >= 0)
);

create table apartado_pagos (
  id              bigint generated always as identity primary key,
  numero_recibo   integer not null unique default nextval('seq_recibo'),
  apartado_id     bigint not null references apartados(id),
  monto           numeric(12,2) not null check (monto > 0),
  medio_pago      text not null check (medio_pago in ('efectivo','qr','transferencia')),
  registrado_por  uuid not null references perfiles(id),
  anulado         boolean not null default false,
  creado_en       timestamptz not null default now()
);

create table ventas (
  id                bigint generated always as identity primary key,
  numero            integer not null unique default nextval('seq_venta'),
  cliente_id        bigint references clientes(id),
  apartado_id       bigint unique references apartados(id),   -- si viene de un apartado
  tipo              text not null check (tipo in ('contado','credito')),
  medio_pago        text check (medio_pago in ('efectivo','qr','transferencia')),
  total_lista       numeric(12,2) not null,
  total             numeric(12,2) not null check (total >= 0),
  estado            text not null default 'completada' check (estado in ('completada','anulada')),
  vendedor_id       uuid not null references perfiles(id),
  autorizado_por    uuid references perfiles(id),   -- rebaja entre Bs 50 y 100 (RN-11)
  factura_numero    text,                           -- RN-53
  factura_nit       text,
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
  ubicacion_id     bigint not null references ubicaciones(id),
  cantidad         integer not null check (cantidad > 0),
  precio_lista     numeric(12,2) not null,
  precio_unitario  numeric(12,2) not null check (precio_unitario >= 0),
  rebaja           numeric(12,2) generated always as (precio_lista - precio_unitario) stored,
  costo_unitario   numeric(12,2) not null,          -- solo propietario
  subtotal         numeric(12,2) generated always as (cantidad * precio_unitario) stored,
  check (precio_lista - precio_unitario <= 100)     -- RN-11: tope absoluto Bs 100
);

create table unidades_serie (                     -- RN-46 (uso en fase 2)
  id             bigint generated always as identity primary key,
  variante_id    bigint not null references variantes(id),
  numero_serie   text not null unique,
  ubicacion_id   bigint references ubicaciones(id),
  estado         text not null default 'en_stock'
                   check (estado in ('en_stock','vendida','devuelta','recuperada')),
  venta_item_id  bigint references venta_items(id),
  creado_en      timestamptz not null default now()
);

create table entregas (                           -- RN-61: entrega a domicilio
  id                bigint generated always as identity primary key,
  venta_id          bigint not null references ventas(id),
  direccion         text not null,
  referencia        text,
  fecha_programada  date not null,
  estado            text not null default 'pendiente'
                      check (estado in ('pendiente','en_camino','entregado','cancelada')),
  responsable_id    uuid references perfiles(id),
  entregado_en      timestamptz,
  recibido_por      text,                          -- nombre de quien recibió
  notas             text,
  creado_en         timestamptz not null default now()
);

-- ---------- 5. Créditos y cobranzas (sin intereses) ----------
create sequence seq_contrato;
create table creditos (
  id                     bigint generated always as identity primary key,
  numero_contrato        integer not null unique default nextval('seq_contrato'),
  venta_id               bigint not null unique references ventas(id),
  cliente_id             bigint not null references clientes(id),
  monto_total            numeric(12,2) not null check (monto_total > 0),   -- a precio de crédito
  a_cuenta               numeric(12,2) not null check (a_cuenta >= 0),     -- RN-31 (mínimo en configuración)
  monto_financiado       numeric(12,2) generated always as (monto_total - a_cuenta) stored,
  estado                 text not null default 'activo'
                           check (estado in ('activo','pagado','incobrable','anulado')),
  aprobado_por           uuid not null references perfiles(id),           -- RN-18
  garante_id             bigint references garantes(id),                  -- RN-55
  documentos_archivados  boolean not null default false,
  contrato_pdf_path      text,
  producto_recuperado    boolean not null default false,                  -- RN-30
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
  monto_plan           numeric(12,2) not null check (monto_plan > 0),
  vigente              boolean not null default true,
  motivo               text,                      -- obligatorio al dar más plazo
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

create table pagos_credito (                      -- RN-23, RN-25
  id                bigint generated always as identity primary key,
  numero_recibo     integer not null unique default nextval('seq_recibo'),
  credito_id        bigint not null references creditos(id),
  monto             numeric(12,2) not null check (monto > 0),
  medio_pago        text not null check (medio_pago in ('efectivo','qr','transferencia')),
  es_a_cuenta       boolean not null default false,
  fecha_pago        timestamptz not null default now(),
  registrado_por    uuid not null references perfiles(id),
  anulado           boolean not null default false,
  anulado_por       uuid references perfiles(id),
  anulado_en        timestamptz,
  motivo_anulacion  text,
  notas             text,
  check (not anulado or motivo_anulacion is not null)
);

create table pago_aplicaciones (                  -- RN-51: a qué cuota fue cada pago
  id        bigint generated always as identity primary key,
  pago_id   bigint not null references pagos_credito(id),
  cuota_id  bigint not null references cuotas_credito(id),
  monto     numeric(12,2) not null check (monto > 0)
);

-- ---------- 6. Proveedores, pedidos, recepción y deudas ----------
create sequence seq_pedido;
create table pedidos_proveedor (
  id                   bigint generated always as identity primary key,
  numero               integer not null unique default nextval('seq_pedido'),
  proveedor_id         bigint not null references proveedores(id),
  estado               text not null default 'borrador' check (estado in ('borrador','enviado',
                         'recibido_parcial','recibido','cerrado_con_faltantes','cancelado')),
  canal                text check (canal in ('whatsapp','llamada','visita','catalogo')),   -- RN-57
  condicion_pago       text not null default 'credito'
                         check (condicion_pago in ('contado','credito')),               -- RN-58
  fecha_pago_acordada  date,
  total                numeric(12,2) not null default 0,
  fecha_pedido         date,
  fecha_esperada       date,
  notas                text,
  creado_por           uuid not null references perfiles(id),
  enviado_en           timestamptz,
  creado_en            timestamptz not null default now()
);

create table pedido_items (
  id                 bigint generated always as identity primary key,
  pedido_id          bigint not null references pedidos_proveedor(id),
  variante_id        bigint references variantes(id),
  descripcion_libre  text,
  cantidad_pedida    integer not null check (cantidad_pedida > 0),
  costo_unitario     numeric(12,2),
  check (variante_id is not null or descripcion_libre is not null)
);

create table recepciones (
  id            bigint generated always as identity primary key,
  pedido_id     bigint references pedidos_proveedor(id),
  proveedor_id  bigint not null references proveedores(id),
  ubicacion_id  bigint not null references ubicaciones(id),
  recibido_por  uuid not null references perfiles(id),
  fecha         timestamptz not null default now(),
  foto_path     text,
  notas         text
);

create table recepcion_items (                    -- RN-35: se cuenta al recibir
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

create table reclamos_proveedor (                 -- RN-36: se pide que lo cambie
  id                 bigint generated always as identity primary key,
  proveedor_id       bigint not null references proveedores(id),
  pedido_id          bigint references pedidos_proveedor(id),
  recepcion_item_id  bigint references recepcion_items(id),
  tipo               text not null check (tipo in ('faltante','sobrante','distinto','danado')),
  cantidad           integer not null check (cantidad > 0),
  estado             text not null default 'abierto' check (estado in ('abierto','reclamado',
                       'cambiado','descontado','devuelto','aceptado')),
  resolucion         text,
  abierto_en         timestamptz not null default now(),
  cerrado_en         timestamptz,
  cerrado_por        uuid references perfiles(id)
);

create table pagos_proveedor (                    -- RN-58: se paga a plazo, en abonos
  id              bigint generated always as identity primary key,
  pedido_id       bigint not null references pedidos_proveedor(id),
  monto           numeric(12,2) not null check (monto > 0),
  medio_pago      text not null check (medio_pago in ('efectivo','qr','transferencia')),
  fecha           date not null default current_date,
  registrado_por  uuid not null references perfiles(id),
  notas           text
);

-- ---------- 7. Cambios (RN-38: solo cambios, dentro de 24 horas) ----------
create table devoluciones (
  id              bigint generated always as identity primary key,
  venta_id        bigint not null references ventas(id),
  tipo            text not null check (tipo in ('cambio','reduce_saldo')),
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
create index on entregas (fecha_programada) where estado in ('pendiente','en_camino');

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
         end;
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
select v.id as variante_id, p.nombre as producto, v.color, v.medida, v.material, v.presentacion,
       coalesce(sum(s.cantidad) filter (where u.tipo = 'tienda'), 0)   as en_tienda,
       coalesce(sum(s.cantidad) filter (where u.tipo = 'deposito'), 0) as en_depositos,
       coalesce(sum(s.reservado), 0)                                   as apartado,
       coalesce(sum(s.cantidad - s.reservado), 0)                      as disponible,
       v.stock_minimo
from variantes v
join productos p on p.id = v.producto_id
left join stock_ubicacion s on s.variante_id = v.id
left join ubicaciones u on u.id = s.ubicacion_id
where v.activo
group by v.id, p.nombre;

create view v_por_reponer with (security_invoker = true) as
select * from v_stock where disponible <= stock_minimo;

create view v_cuotas with (security_invoker = true) as         -- solo plan vigente
with hoy as (select (now() at time zone 'America/La_Paz')::date as d),
pagado as (select a.cuota_id, sum(a.monto) as total
           from pago_aplicaciones a join pagos_credito p on p.id = a.pago_id
           where not p.anulado group by a.cuota_id)
select q.id as cuota_id, pl.credito_id, q.numero, q.fecha_vencimiento, q.monto,
       coalesce(pg.total, 0)           as pagado,
       q.monto - coalesce(pg.total, 0) as pendiente,
       case when coalesce(pg.total, 0) >= q.monto then 'pagada'
            when q.fecha_vencimiento < hoy.d     then 'atrasada'
            else 'pendiente' end       as estado
from cuotas_credito q
join planes_pago pl on pl.id = q.plan_id and pl.vigente
cross join hoy
left join pagado pg on pg.cuota_id = q.id;

create view v_cartera with (security_invoker = true) as        -- ¿quién me debe?
with hoy as (select (now() at time zone 'America/La_Paz')::date as d),
pagos as (select credito_id, sum(monto) as total
          from pagos_credito where not anulado group by credito_id),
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
         c.monto_total - coalesce(p.total, 0) - coalesce(d.total, 0) as saldo,   -- RN-22: sin intereses
         coalesce(q.cuotas_atrasadas, 0) as cuotas_atrasadas,
         q.proxima_cuota, q.fecha_limite
  from creditos c
  join clientes cl on cl.id = c.cliente_id
  left join pagos p     on p.credito_id = c.id
  left join devol d     on d.venta_id = c.venta_id
  left join cuotas q    on q.credito_id = c.id
  where c.estado = 'activo')
select b.*,
       case when b.saldo <= 0                      then 'pagado'
            when b.fecha_limite < hoy.d            then 'vencido'
            when b.cuotas_atrasadas > 0            then 'con_atraso'
            when b.proxima_cuota - hoy.d <= 3      then 'por_vencer'
            else 'al_dia' end as estado_cobranza
from base b cross join hoy;

create view v_historial_cliente with (security_invoker = true) as   -- RN-54, RN-56
select c.id as cliente_id, c.nombre, c.es_cliente_fijo,
  (select count(*) from creditos cr where cr.cliente_id = c.id)                        as creditos_total,
  (select count(*) from creditos cr where cr.cliente_id = c.id and cr.estado = 'activo') as creditos_activos,
  (select coalesce(sum(vi.cantidad), 0) from creditos cr
     join venta_items vi on vi.venta_id = cr.venta_id
    where cr.cliente_id = c.id and cr.estado = 'activo')                               as productos_en_credito,
  (select count(*) from v_cuotas q join creditos cr on cr.id = q.credito_id
    where cr.cliente_id = c.id and q.estado = 'atrasada')                              as cuotas_atrasadas_hoy,
  (select count(*) from planes_pago pl join creditos cr on cr.id = pl.credito_id
    where cr.cliente_id = c.id and pl.version > 1)                                     as veces_con_mas_plazo
from clientes c;

create view v_deuda_proveedores with (security_invoker = true) as  -- RN-58: ¿a quién le debo?
select pe.id as pedido_id, pe.numero, pr.nombre as proveedor, pe.total,
       coalesce(sum(pp.monto), 0)            as pagado,
       pe.total - coalesce(sum(pp.monto), 0) as saldo,
       pe.fecha_pago_acordada
from pedidos_proveedor pe
join proveedores pr on pr.id = pe.proveedor_id
left join pagos_proveedor pp on pp.pedido_id = pe.id
where pe.condicion_pago = 'credito' and pe.estado not in ('borrador','cancelado')
group by pe.id, pr.nombre
having pe.total - coalesce(sum(pp.monto), 0) > 0;

-- ---------- Seguridad (ejemplo) ----------
create function rol_actual() returns text
language sql stable security definer set search_path = public as $$
  select rol from perfiles where id = auth.uid() and activo
$$;

alter table variantes enable row level security;
create policy leer_variantes on variantes for select to authenticated
  using (rol_actual() is not null);
revoke select on variantes from authenticated;                -- quitar el permiso de tabla completa
grant select (id, producto_id, sku, color, medida, material, presentacion, precio_contado,
  precio_credito, a_cuenta_sugerida, stock_minimo, foto_path, activo) on variantes to authenticated;
-- Solo el propietario ve costo_ultimo (RN-08), con una función security definer.
revoke insert, update, delete on stock_ubicacion from authenticated;  -- stock solo vía funciones

alter table documentos_cliente enable row level security;
create policy ver_documentos on documentos_cliente for select to authenticated
  using (rol_actual() in ('propietario','encargado'));          -- RN-44
-- (repetir: habilitar RLS y políticas en TODAS las tablas)

-- ---------- Funciones transaccionales (a implementar) ----------
-- simular_plan(monto, a_cuenta, modalidad, numero_cuotas, fecha_primera_cuota) -> cuotas (no guarda)
-- registrar_venta(cliente_id, tipo, medio_pago, items jsonb, credito jsonb?, entrega jsonb?) -> venta_id
--   bloquea stock (FOR UPDATE); rebaja <= Bs 50 libre, hasta Bs 100 con autorización (RN-11);
--   si es crédito valida RN-15, RN-16, RN-19, RN-31 (a cuenta >= 500), RN-54 (límite de productos)
--   y RN-55; crea crédito, plan v1, cuotas y pago a cuenta. Todo en una transacción.
-- registrar_pago(credito_id, monto, medio_pago) -> numero_recibo
--   aplica a las cuotas, de la más antigua a la más nueva (RN-51); cierra si saldo = 0.
-- dar_mas_plazo(credito_id, modalidad, numero_cuotas, fecha_primera_cuota, motivo)   (RN-28)
-- crear_apartado(cliente_id, items, adelanto, fecha_limite) / abonar_apartado / completar_apartado
--   / cancelar_apartado   (RN-60: reserva stock sin sacarlo)
-- programar_entrega / marcar_entregado   (RN-61)
-- registrar_cambio(venta_id, items, motivo)   (RN-38: dentro de 24 horas)
-- transferir_stock(variante_id, cantidad, origen_id, destino_id)
-- recibir_pedido(pedido_id, ubicacion_id, items jsonb)   (RN-34..37)
-- registrar_pago_proveedor(pedido_id, monto, medio_pago)   (RN-58)
-- cerrar_conteo(conteo_id) / aprobar_conteo(conteo_id)   (ajustes solo propietario)
-- anular_venta(venta_id, motivo) / anular_pago(pago_id, motivo)   (solo propietario)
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

- [ ] N13 a N18: rebaja por producto o por venta, quién es cliente fijo, excepción al a cuenta de Bs 500, reglas del apartado, costo de envío y nombres de los depósitos. Ninguna frena el desarrollo.
- [ ] Precio al contado, precio a crédito, costo y a cuenta sugerido de los 12 productos, para la carga inicial.
- [ ] El contrato en Word o PDF (o una foto más nítida) para copiar el formato con logo, sello y texto legal.
- [ ] Nombres de los empleados y quién será encargado, para crear los usuarios.
