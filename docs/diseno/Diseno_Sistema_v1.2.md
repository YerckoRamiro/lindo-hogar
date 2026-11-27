# Lindo Hogar — Diseño del sistema (v1.2)

26/11/2026 · Documento vivo: https://claude.ai/artifact/NXQYoCkwFxMBts44KdMYCL

## Resumen

Este documento traduce el análisis de requerimientos v3.0 a un modelo de funcionamiento: quién hace qué, en qué orden, qué estados recorre cada crédito y pedido, y cómo conversan la app y la base de datos. Todos los diagramas están en Mermaid, así que se pueden editar como texto y la IA los entiende al programar.

| # | Diagrama | Responde a |
| --- | --- | --- |
| 1 | Casos de uso | ¿Qué puede hacer cada rol? |
| 2 | Proceso de venta | ¿Cómo se vende al contado y a crédito? |
| 3 | Proceso de cobranza | ¿Cómo se cobra y se da más plazo? |
| 4 | Proceso de compras | ¿Cómo se pide, se recibe y se reclama al proveedor? |
| 5 | Estados | ¿Por qué estados pasan un crédito, una cuota, un pedido, un apartado y una entrega? |
| 6 | Secuencias | ¿Qué pasa por dentro al vender a crédito y al cobrar? |
| 7 | Mapa de pantallas | ¿Qué pantallas hay y quién ve cada una? |
| 8 | Modelo entidad-relación | ¿Cómo se relacionan las 36 tablas? |

Las referencias RN-xx y RF-xx apuntan al análisis de requerimientos v2.1 (`docs/analisis/Analisis_Requerimientos_v3.1.md`).

## 1. Casos de uso

El Vendedor atiende y cobra; el Encargado además aprueba créditos y maneja mercadería; la Dueña hace todo, incluido lo que toca dinero sensible. Ya no hay tareas automáticas de mora, porque el negocio no cobra intereses por atraso.

```mermaid
flowchart LR
    V([Vendedor])
    E([Encargado])
    D([Dueña])

    subgraph INV[Inventario]
        UC1[Consultar stock, colores y precios públicos]
        UC2[Transferir tienda / depósito]
        UC3[Registrar conteo físico]
        UC4[Aprobar ajuste de inventario]
        UC5[Gestionar productos y precios]
    end

    subgraph VEN[Ventas]
        UC6[Registrar venta al contado]
        UC7[Registrar venta a crédito]
        UC8[Autorizar rebaja de Bs 50 a 100]
        UC9[Registrar factura emitida]
        UC10[Anular venta]
        UC26[Programar y marcar entregas]
    end

    subgraph CRE[Créditos y cobranza]
        UC11[Registrar cliente, garante y referencia]
        UC12[Aprobar crédito y generar contrato]
        UC13[Registrar abono y emitir recibo]
        UC14[Ver cartera y enviar recordatorio WhatsApp]
        UC15[Dar más plazo sin recargo]
        UC16[Marcar cliente fijo]
        UC17[Marcar incobrable]
        UC18[Separar producto con adelanto]
    end

    subgraph COM[Compras]
        UC19[Crear y enviar pedido]
        UC20[Recibir pedido línea por línea]
        UC21[Seguir reclamos al proveedor]
        UC22[Registrar abono a deuda con proveedor]
    end

    subgraph ADM[Administración]
        UC23[Ver costos, ganancias y reportes]
        UC24[Gestionar usuarios y roles]
        UC25[Consultar auditoría]
    end

    V --> UC1 & UC6 & UC7 & UC11 & UC13 & UC14 & UC18 & UC26
    E --> UC1 & UC2 & UC3 & UC6 & UC7 & UC9 & UC11 & UC12 & UC13 & UC14 & UC18 & UC19 & UC20 & UC21 & UC26
    D --> UC4 & UC5 & UC8 & UC10 & UC15 & UC16 & UC17 & UC22 & UC23 & UC24 & UC25
    D -. también hace todo lo del Encargado .-> E
```

| Caso de uso | Vendedor | Encargado | Dueña | Reglas |
| --- | --- | --- | --- | --- |
| Registrar venta a crédito | Inicia | Aprueba | Aprueba | RN-15, RN-16, RN-19, RN-31, RN-54, RN-55 |
| Registrar abono | Sí | Sí | Sí | RN-23, RN-24, RN-51 |
| Dar más plazo, incobrable, cliente fijo | No | No | Sí | RN-28, RN-30, RN-54 |
| Recibir pedido | No | Sí | Sí | RN-34 a RN-37 |

## 2. Proceso de venta

Toda venta empieza igual (buscar, ofrecer alternativas, negociar) y se divide en contado o crédito. El crédito tiene cuatro controles antes de entregar: documentos, cuotas atrasadas, límite de productos y garante o referencia; recién después se arma el plan y se firma el contrato.

```mermaid
flowchart TD
    A([Cliente pregunta por un producto]) --> B[Buscar por nombre, marca, modelo o color]
    B --> C{¿Hay stock del color que busca?}
    C -- No --> D[Ofrecer productos de la misma categoría con stock]
    D --> C2{¿Le interesa alguno?}
    C2 -- No --> Z1([Fin sin venta])
    C2 -- Sí --> E
    C -- Sí --> E[Negociar precio: contado o crédito]
    E --> F{¿Rebaja mayor a Bs 50 por producto?}
    F -- Sí --> G[Pedir autorización a la dueña, máximo Bs 100]
    G --> G2{¿Autoriza?}
    G2 -- No --> E
    G2 -- Sí --> H
    F -- No --> H{¿Contado, crédito o apartado?}

    H -- Contado --> I[Registrar número de serie si es celular o electrodoméstico]
    I --> J[Cobrar en efectivo, QR o transferencia]
    J --> K[registrar_venta: descuenta stock y guarda movimiento]
    K --> L{¿Pide factura?}
    L -- Sí --> M[Anotar NIT y número de la factura del talonario]
    L -- No --> N
    M --> N[Entregar comprobante por WhatsApp o impreso]
    N --> EN{¿Entrega a domicilio?}
    EN -- Sí --> EN2[Programar entrega: dirección, fecha y costo de envío]
    EN -- No --> Z2([Venta cerrada])
    EN2 --> Z2

    H -- Apartado --> AP1[Registrar adelanto y fecha límite: el producto queda reservado]
    AP1 --> AP2{¿Completa el pago a tiempo?}
    AP2 -- Sí --> AP3[Se convierte en venta y se entrega]
    AP2 -- No --> AP4[Se cancela el apartado y se libera el stock]

    H -- Crédito --> O{¿Cliente registrado?}
    O -- No --> P[Registrar CI, celular, dirección y familiar de referencia]
    O -- Sí --> Q
    P --> Q{¿Presentó boleta, NIT o datos del empleador?}
    Q -- No --> Z3([No se aprueba])
    Q -- Sí --> R{¿Tiene cuotas atrasadas?}
    R -- Sí --> Z3
    R -- No --> R2{¿Supera el límite de productos: 6 cliente fijo, 1 los demás?}
    R2 -- Sí --> Z3
    R2 -- No --> S{¿Trae garante?}
    S -- Sí --> T[Registrar garante: CI, celular, domicilio]
    S -- No --> U[Aprobar con familiar de referencia]
    T --> V
    U --> V[Encargado revisa historial de pagos y aprueba]
    V --> W[Acordar a cuenta desde Bs 500, modalidad, cuotas fijas y primera fecha]
    W --> X[Mostrar cuota y fechas antes de confirmar]
    X --> Y[registrar_venta con crédito: stock, plan, cuotas y pago a cuenta]
    Y --> Y2[Generar contrato PDF y firmar]
    Y2 --> Y3[Archivar documentos físicos y marcar archivados]
    Y3 --> Z4([Entregar producto])
```

- **Puntos de control automáticos:** la rebaja máxima (RN-11), el stock disponible (RN-05), las cuotas atrasadas (RN-19), el límite de productos (RN-54) y el a cuenta mínimo (RN-31) los valida la base de datos, no la pantalla.
- **Un solo paso atómico:** venta, stock, crédito, plan, cuotas y pago a cuenta se guardan juntos; si algo falla, no se guarda nada.

## 3. Proceso de cobranza, mora y reprogramación

La cobranza es simple porque no hay intereses: los empleados cobran desde la cartera, cada pago va a las cuotas más antiguas y, si el cliente se atrasa, se le recuerda por WhatsApp o se le da más plazo. Si deja de pagar, se recupera el producto.

```mermaid
flowchart TD
    A([Abrir pantalla de inicio]) --> B[Ver: vencen hoy, con atraso, total por cobrar]
    B --> C[Abrir cartera filtrada por Con atraso]
    C --> D[Enviar recordatorio por WhatsApp con cuota, saldo y fecha]
    D --> E{¿El cliente paga?}
    E -- Sí --> F[Registrar abono: efectivo, QR o transferencia]
    F --> G[Aplicar a las cuotas, de la más antigua a la más nueva]
    G --> I[Emitir recibo numerado]
    I --> J{¿Saldo = 0?}
    J -- Sí --> K([Crédito Pagado])
    J -- No --> C
    E -- No --> M[Conversar con el cliente]
    M --> O{Decisión de la dueña}
    O -- Esperar --> C
    O -- Dar más plazo --> P[Plan nuevo con el saldo actual, sin recargo]
    P --> C
    O -- Deja de pagar --> R[Recuperar el producto y marcar incobrable]
    R --> R2[El producto vuelve al stock como recuperado]
    R2 --> Z([Crédito cerrado])
```

- **Saldo** = total a crédito − pagos válidos − devoluciones (RN-22). Nunca se cobra más de lo acordado (RN-27).
- **Dar más plazo** crea una versión nueva del plan de pagos; la anterior queda en el historial (RN-28).

## 4. Proceso de compras

El pedido queda registrado antes de enviarse, así hay prueba de lo que se pidió. Al llegar la mercadería, cada línea se compara con el pedido: solo lo aceptado entra al stock y cada diferencia abre un reclamo que sigue abierto hasta resolverse.

```mermaid
flowchart TD
    A([Lista Por reponer o necesidad de la dueña]) --> B[Crear pedido: proveedor, variantes, cantidades, costo]
    B --> C[Elegir canal: WhatsApp, llamada, visita o catálogo]
    C --> D[Elegir pago: normalmente a crédito con plazo]
    D --> E[Enviar pedido como PDF o texto - queda bloqueado]
    E --> F([Llega mercadería])
    F --> G[Elegir dónde se recibe: tienda o depósito]
    G --> H[Contar línea por línea y comparar con el pedido]
    H --> HC{¿El conteo cuadra?}
    HC -- No, volver a contar --> H
    HC -- Sí --> I{Resultado de la línea}
    I -- Conforme --> J[Cantidad aceptada entra al stock]
    I -- Faltante, sobrante, distinto o dañado --> K[Aceptar lo que sirve y abrir reclamo]
    K --> J
    J --> L{¿Llegó todo lo pedido?}
    L -- No --> M[Pedido Recibido parcial: espera otra entrega]
    M --> F
    L -- Sí --> N[Pedido Recibido]
    M -. la dueña decide cerrar .-> O[Cerrado con faltantes]

    K --> R1{Seguimiento del reclamo}
    R1 --> R2[Lo normal: el proveedor lo cambia]

    N --> P{¿Pedido a crédito?}
    O --> P
    P -- Sí --> Q[Queda la deuda con el proveedor]
    Q --> Q2[Registrar abonos hasta pagar el total]
    P -- No --> Z([Fin])
    Q2 --> Z
```

- **Respuesta oficial:** cuando llega algo distinto, se pide al proveedor que lo cambie (RN-36). La mercadería se cuenta siempre al llegar y se recuenta si no cuadra (RN-62).
- **Deuda:** las compras casi siempre son a crédito y se pagan en abonos cuando hay dinero (RN-58).

## 5. Diagramas de estados

Seis objetos cambian de estado con el tiempo. En la base, el crédito guarda solo `activo`, `pagado`, `incobrable` o `anulado`; los sub-estados de cobranza (al día, por vencer, con atraso, vencido) se calculan en `v_cartera` y nadie los escribe.

### 5.1 Crédito

```mermaid
stateDiagram-v2
    [*] --> Activo: registrar_venta con crédito
    state Activo {
        [*] --> AlDia
        AlDia --> PorVencer: una cuota vence en 3 días o menos
        PorVencer --> AlDia: paga la cuota
        PorVencer --> ConAtraso: la cuota vence sin pagar
        ConAtraso --> AlDia: se pone al día
        ConAtraso --> Vencido: pasa la fecha de la última cuota
        Vencido --> AlDia: dar más plazo sin recargo
        ConAtraso --> AlDia: dar más plazo sin recargo
    }
    Activo --> Pagado: saldo llega a 0
    Activo --> Incobrable: se recupera el producto
    Activo --> Anulado: se anula la venta
    Pagado --> [*]
    Incobrable --> [*]
    Anulado --> [*]
```

### 5.2 Cuota

```mermaid
stateDiagram-v2
    [*] --> Pendiente: generar_cuotas
    Pendiente --> Pagada: los abonos cubren el monto
    Pendiente --> Atrasada: llega la fecha sin pagar
    Atrasada --> Pagada: paga, sin recargo
    Pendiente --> Reemplazada: se da más plazo
    Atrasada --> Reemplazada: se da más plazo
    Pagada --> [*]
    Reemplazada --> [*]
    note right of Atrasada
        Un atraso no genera intereses:
        el cliente nunca paga más
        de lo acordado
    end note
```

### 5.3 Pedido a proveedor

```mermaid
stateDiagram-v2
    [*] --> Borrador
    Borrador --> Enviado: se envía y queda bloqueado
    Borrador --> Cancelado
    Enviado --> Recibido: llega todo
    Enviado --> RecibidoParcial: llega una parte
    RecibidoParcial --> Recibido: llega el resto
    RecibidoParcial --> CerradoConFaltantes: la dueña lo cierra
    Enviado --> Cancelado
    Recibido --> [*]
    CerradoConFaltantes --> [*]
    Cancelado --> [*]
```

### 5.4 Reclamo al proveedor

```mermaid
stateDiagram-v2
    [*] --> Abierto: diferencia en la recepción
    Abierto --> Reclamado: se avisa al proveedor
    Reclamado --> Cambiado: el proveedor lo cambia
    Reclamado --> Descontado: rebaja el costo
    Reclamado --> Devuelto: se le devuelve
    Abierto --> Aceptado: se acepta tal cual
    Reclamado --> Aceptado: se acepta tal cual
    Cambiado --> [*]
    Descontado --> [*]
    Devuelto --> [*]
    Aceptado --> [*]
```

### 5.5 Apartado

```mermaid
stateDiagram-v2
    [*] --> Activo: adelanto registrado y stock reservado
    Activo --> Activo: abono
    Activo --> Completado: paga el total
    Activo --> Cancelado: vence o desiste
    Completado --> [*]: se convierte en venta
    Cancelado --> [*]: se libera el stock
```

### 5.6 Entrega a domicilio

```mermaid
stateDiagram-v2
    [*] --> Pendiente: se programa con la venta
    Pendiente --> EnCamino: sale de la tienda o del depósito
    EnCamino --> Entregado: el cliente recibe
    EnCamino --> Pendiente: no estaba, se reprograma
    Pendiente --> Cancelada
    Entregado --> [*]
    Cancelada --> [*]
```

## 6. Diagramas de secuencia

La app nunca escribe stock, saldos ni cuotas directamente: llama a una función SQL que valida todo y guarda en una sola transacción. Decisión de diseño: la venta a crédito es **una sola llamada** (`registrar_venta` con los datos del crédito), para que venta, stock, cuotas y pago a cuenta se guarden juntos o no se guarde nada.

### 6.1 Registrar una venta a crédito

```mermaid
sequenceDiagram
    autonumber
    actor U as Vendedor / Encargado
    participant APP as App PWA
    participant RPC as Funciones SQL
    participant DB as PostgreSQL
    participant ST as Storage privado

    U->>APP: Busca producto y elige variante
    APP->>DB: Lee v_stock (solo precios públicos por RLS)
    U->>APP: Elige cliente y negocia precio
    APP->>RPC: simular_plan(monto, a cuenta, modalidad, cuotas, primera fecha)
    RPC-->>APP: Cuotas y fechas (no guarda nada)
    U->>APP: Confirma con el encargado
    APP->>RPC: registrar_venta(cliente, credito, items, datos del plan, garante)
    RPC->>DB: Bloquea stock_ubicacion (FOR UPDATE)
    RPC->>DB: Valida stock, rebaja, a cuenta mínimo, límite de productos, documentos, atrasos y garante o referencia
    alt Alguna regla falla
        RPC-->>APP: Error con el motivo (nada se guarda)
        APP-->>U: Muestra el motivo
    else Todo correcto
        RPC->>DB: Inserta venta, items y movimientos y descuenta stock
        RPC->>DB: Inserta crédito, plan v1 y cuotas (generar_cuotas)
        RPC->>DB: Inserta pago a cuenta y recibo
        RPC-->>APP: venta_id, credito_id, número de contrato
        APP->>APP: Genera contrato PDF
        APP->>ST: Sube contrato al bucket privado
        APP->>DB: Guarda la ruta del contrato
        APP-->>U: Contrato listo para imprimir y firmar
    end
```

### 6.2 Registrar un abono

```mermaid
sequenceDiagram
    autonumber
    actor U as Empleado
    participant APP as App PWA
    participant RPC as Funciones SQL
    participant DB as PostgreSQL

    U->>APP: Busca cliente y abre su crédito
    APP->>DB: Lee v_cuotas y v_cartera
    U->>APP: Monto y medio de pago (efectivo, QR o transferencia)
    APP->>RPC: registrar_pago(credito, monto, medio)
    RPC->>DB: Bloquea el crédito y valida monto menor o igual al saldo
    RPC->>DB: Inserta pago con número de recibo
    loop Cuotas pendientes, de la más antigua a la más nueva
        RPC->>DB: Aplica a la cuota
    end
    alt Saldo = 0
        RPC->>DB: Crédito pasa a pagado
    end
    RPC-->>APP: Número de recibo y saldo nuevo
    APP-->>U: Recibo para WhatsApp o impresión
```

### 6.3 Apartar un producto

```mermaid
sequenceDiagram
    autonumber
    actor U as Empleado
    participant APP as App PWA
    participant RPC as Funciones SQL
    participant DB as PostgreSQL

    U->>APP: Elige cliente, variantes, adelanto y fecha límite
    APP->>RPC: crear_apartado(cliente, items, adelanto, fecha_limite)
    RPC->>DB: Bloquea stock_ubicacion y valida lo disponible
    RPC->>DB: Inserta apartado, items y adelanto con recibo
    RPC->>DB: Suma a reservado, el stock no sale todavía
    RPC-->>APP: Número de apartado y recibo
    Note over U,DB: Cuando el cliente completa el pago
    APP->>RPC: completar_apartado(apartado)
    RPC->>DB: Crea la venta, descuenta stock y libera la reserva
    RPC-->>APP: Venta lista para entregar o para programar la entrega
```

Funciones que salen de este diseño: `simular_plan` (calcula sin guardar), `registrar_venta` con crédito y entrega opcionales (en lugar de `crear_credito` por separado) y las del apartado: `crear_apartado`, `abonar_apartado`, `completar_apartado` y `cancelar_apartado`. Ya no existe `calcular_mora`.

## 7. Mapa de pantallas y navegación

La app tiene 5 pestañas fijas abajo en el celular (Inicio, Stock, Vender, Cobrar, Más) y las mismas como menú lateral en la computadora. Las tres tareas más frecuentes (ver stock, vender, cobrar) están a un toque desde cualquier pantalla.

```mermaid
flowchart TD
    LOGIN[Iniciar sesión] --> HOME

    subgraph NAV[Barra inferior en celular / menú lateral en PC]
        HOME[Inicio]
        STOCK[Stock]
        VENDER[Vender]
        COBRAR[Cobrar]
        MAS[Más]
    end

    HOME --> H1[Vencen hoy]
    HOME --> H2[Créditos con atraso]
    HOME --> H3[Por reponer]
    HOME --> H4[Ventas del día]
    HOME --> H5[Entregas del día]
    HOME --> H6[Apartados por vencer]

    STOCK --> S1[Buscador por nombre, marca, modelo o color]
    S1 --> S2[Ficha del producto: colores, stock tienda y depósito, precios]
    STOCK --> S3[Por reponer y agotados]
    STOCK --> S4[Transferir tienda / depósito]
    STOCK --> S5[Conteo físico]

    VENDER --> V1[Carrito: variantes, precio y número de serie]
    V1 --> V2{Tipo}
    V2 --> V3[Cobro contado: efectivo, QR o transferencia, factura con NIT]
    V2 --> VA[Apartado: adelanto y fecha límite]
    V2 --> V4[Asistente de crédito]
    V4 --> V5[Paso 1: cliente y referencia]
    V5 --> V6[Paso 2: documentos y garante]
    V6 --> V7[Paso 3: historial, límite de productos y aprobación]
    V7 --> V8[Paso 4: a cuenta desde Bs 500, modalidad y cuotas]
    V8 --> V9[Paso 5: confirmar y contrato PDF]

    COBRAR --> C1[Cartera con semáforo]
    C1 --> C2[Ficha del cliente]
    C2 --> C3[Detalle del crédito: cuota por cuota]
    C3 --> C4[Registrar abono y recibo]
    C1 --> C5[Recordatorio por WhatsApp]
    C3 --> C6[Dar más plazo / recuperar producto]

    MAS --> M1[Clientes]
    MAS --> M7[Entregas y apartados]
    MAS --> M2[Compras: pedidos, recepción con conteo, reclamos, deudas]
    MAS --> M3[Historial de ventas y anulaciones]
    MAS --> M4[Reportes y costos]
    MAS --> M5[Productos, precios y carga inicial]
    MAS --> M6[Configuración: usuarios, rebajas, límites, ubicaciones, auditoría]
```

| Pantalla | Vendedor | Encargado | Dueña | RF |
| --- | --- | --- | --- | --- |
| Inicio | Sin montos de dinero | Sin costos | Completo | RF-28 |
| Stock: buscador y ficha | Precios públicos | Precios públicos | + costo y margen | RF-03, RF-30 |
| Transferir, conteo físico | No | Sí | Sí | RF-40, RF-32 |
| Vender: contado | Sí | Sí | Sí | RF-08, RF-47 |
| Asistente de crédito | Hasta el paso 2 | Completo | Completo | RF-14, RF-15, RF-41 |
| Cobrar: cartera, abono, WhatsApp | Sí | Sí | Sí | RF-16, RF-17, RF-19 |
| Dar más plazo, incobrable, cliente fijo | No | No | Sí | RF-20, RF-51 |
| Compras | No | Sí | Sí | RF-21 a RF-24, RF-48 |
| Reportes y costos | No | No | Sí | RF-29, RF-34 |
| Productos, precios, configuración | No | No | Sí | RF-01, RF-02, RF-26, RF-27 |
| Apartados y entregas | Sí | Sí | Sí | RF-49, RF-50 |
| Deudas con proveedores | No | No | Sí | RF-48 |

En el asistente de crédito, el vendedor puede cargar cliente, referencia, documentos y garante; la aprobación (paso 3 en adelante) la completa un encargado o la dueña.

## 8. Modelo entidad-relación

Las 36 tablas forman tres núcleos: **inventario** (todo cuelga de `variantes` y `ubicaciones`), **ventas y créditos** (`ventas` → `creditos` → `planes_pago` → `cuotas_credito`, más apartados y entregas) y **compras** (`pedidos_proveedor` → `recepciones` → `reclamos_proveedor`, con `pagos_proveedor` para la deuda). Se generó automáticamente del esquema SQL v3.0.

```mermaid
erDiagram
    categorias ||--o{ productos : "categoria_id"
    proveedores |o--o{ productos : "proveedor_habitual_id"
    productos ||--o{ variantes : "producto_id"
    variantes ||--o{ stock_ubicacion : "variante_id"
    ubicaciones ||--o{ stock_ubicacion : "ubicacion_id"
    variantes ||--o{ movimientos_inventario : "variante_id"
    ubicaciones ||--o{ movimientos_inventario : "ubicacion_id"
    variantes ||--o{ transferencias : "variante_id"
    ubicaciones ||--o{ transferencias : "origen_id"
    ubicaciones ||--o{ transferencias : "destino_id"
    ubicaciones ||--o{ conteos_fisicos : "ubicacion_id"
    conteos_fisicos ||--o{ conteo_items : "conteo_id"
    variantes ||--o{ conteo_items : "variante_id"
    clientes ||--o{ documentos_cliente : "cliente_id"
    clientes ||--o{ apartados : "cliente_id"
    apartados ||--o{ apartado_items : "apartado_id"
    variantes ||--o{ apartado_items : "variante_id"
    ubicaciones ||--o{ apartado_items : "ubicacion_id"
    apartados ||--o{ apartado_pagos : "apartado_id"
    clientes |o--o{ ventas : "cliente_id"
    apartados |o--o| ventas : "apartado_id"
    ventas ||--o{ venta_items : "venta_id"
    variantes ||--o{ venta_items : "variante_id"
    ubicaciones ||--o{ venta_items : "ubicacion_id"
    variantes ||--o{ unidades_serie : "variante_id"
    ubicaciones |o--o{ unidades_serie : "ubicacion_id"
    venta_items |o--o{ unidades_serie : "venta_item_id"
    ventas ||--o{ entregas : "venta_id"
    ventas ||--o| creditos : "venta_id"
    clientes ||--o{ creditos : "cliente_id"
    garantes |o--o{ creditos : "garante_id"
    creditos ||--o{ planes_pago : "credito_id"
    planes_pago ||--o{ cuotas_credito : "plan_id"
    creditos ||--o{ pagos_credito : "credito_id"
    pagos_credito ||--o{ pago_aplicaciones : "pago_id"
    cuotas_credito ||--o{ pago_aplicaciones : "cuota_id"
    proveedores ||--o{ pedidos_proveedor : "proveedor_id"
    pedidos_proveedor ||--o{ pedido_items : "pedido_id"
    variantes |o--o{ pedido_items : "variante_id"
    pedidos_proveedor |o--o{ recepciones : "pedido_id"
    proveedores ||--o{ recepciones : "proveedor_id"
    ubicaciones ||--o{ recepciones : "ubicacion_id"
    recepciones ||--o{ recepcion_items : "recepcion_id"
    pedido_items |o--o{ recepcion_items : "pedido_item_id"
    variantes |o--o{ recepcion_items : "variante_id"
    proveedores ||--o{ reclamos_proveedor : "proveedor_id"
    pedidos_proveedor |o--o{ reclamos_proveedor : "pedido_id"
    recepcion_items |o--o{ reclamos_proveedor : "recepcion_item_id"
    pedidos_proveedor ||--o{ pagos_proveedor : "pedido_id"
    ventas ||--o{ devoluciones : "venta_id"
    devoluciones ||--o{ devolucion_items : "devolucion_id"
    venta_items ||--o{ devolucion_items : "venta_item_id"
```

- **No se dibujan para que el diagrama se lea:** las referencias a `perfiles` (columnas `*_por`, `usuario_id`, `vendedor_id`) y las tablas sueltas `configuracion` y `auditoria`.
- **Versión con todas las columnas:** `db/erd_v3.0.md` en la carpeta Lindo Hogar.
- **Cardinalidad:** `||--o{` = uno a muchos; `|o--o{` = la referencia es opcional; `||--o|` y `|o--o|` = como máximo uno.
