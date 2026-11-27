# Lindo Hogar — Diseño del sistema (v1.0)

26/11/2026 · Documento vivo: https://claude.ai/artifact/NXQYoCkwFxMBts44KdMYCL

## Resumen

Este documento traduce el análisis de requerimientos v2.1 a un modelo de funcionamiento: quién hace qué, en qué orden, qué estados recorre cada crédito y pedido, y cómo conversan la app y la base de datos. Todos los diagramas están en Mermaid, así que se pueden editar como texto y la IA los entiende al programar.

| # | Diagrama | Responde a |
| --- | --- | --- |
| 1 | Casos de uso | ¿Qué puede hacer cada rol? |
| 2 | Proceso de venta | ¿Cómo se vende al contado y a crédito? |
| 3 | Proceso de cobranza | ¿Cómo se cobra, se calcula la mora y se reprograma? |
| 4 | Proceso de compras | ¿Cómo se pide, se recibe y se reclama al proveedor? |
| 5 | Estados | ¿Por qué estados pasa un crédito, una cuota y un pedido? |
| 6 | Secuencias | ¿Qué pasa por dentro al vender a crédito y al cobrar? |
| 7 | Mapa de pantallas | ¿Qué pantallas hay y quién ve cada una? |
| 8 | Modelo entidad-relación | ¿Cómo se relacionan las 32 tablas? |

Las referencias RN-xx y RF-xx apuntan al análisis de requerimientos v2.1 (`docs/analisis/Analisis_Requerimientos_v2.1.md`).

## 1. Casos de uso

El Vendedor atiende y cobra; el Encargado además aprueba créditos y maneja mercadería; el Dueño hace todo, incluido lo que toca dinero sensible. El Sistema ejecuta solo dos tareas automáticas: calcular la mora cada noche y avisar lo que vence.

```mermaid
flowchart LR
    V([Vendedor])
    E([Encargado])
    D([Dueño])
    S([Sistema automático])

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
        UC8[Autorizar precio bajo el mínimo]
        UC9[Registrar factura emitida]
        UC10[Anular venta]
    end

    subgraph CRE[Créditos y cobranza]
        UC11[Registrar cliente, garante y referencia]
        UC12[Aprobar crédito y generar contrato]
        UC13[Registrar abono y emitir recibo]
        UC14[Ver cartera y enviar recordatorio WhatsApp]
        UC15[Reprogramar plan de pagos]
        UC16[Perdonar intereses]
        UC17[Marcar incobrable]
        UC18[Calcular mora diaria]
    end

    subgraph COM[Compras]
        UC19[Crear y enviar pedido]
        UC20[Recibir pedido línea por línea]
        UC21[Seguir reclamos al proveedor]
        UC22[Registrar pago al proveedor]
    end

    subgraph ADM[Administración]
        UC23[Ver costos, ganancias y reportes]
        UC24[Gestionar usuarios y roles]
        UC25[Consultar auditoría]
    end

    V --> UC1 & UC6 & UC7 & UC11 & UC13 & UC14
    E --> UC1 & UC2 & UC3 & UC6 & UC7 & UC9 & UC11 & UC12 & UC13 & UC14 & UC19 & UC20 & UC21
    D --> UC4 & UC5 & UC8 & UC10 & UC15 & UC16 & UC17 & UC22 & UC23 & UC24 & UC25
    D -. también hace todo lo del Encargado .-> E
    S --> UC18
```

| Caso de uso | Vendedor | Encargado | Dueño | Reglas |
| --- | --- | --- | --- | --- |
| Registrar venta a crédito | Inicia | Aprueba | Aprueba | RN-15, RN-16, RN-19, RN-55 |
| Registrar abono | Sí | Sí | Sí | RN-23, RN-24, RN-51 |
| Reprogramar, perdonar, incobrable | No | No | Sí | RN-28, RN-30, RN-49 |
| Recibir pedido | No | Sí | Sí | RN-34 a RN-37 |

## 2. Proceso de venta

Toda venta empieza igual (buscar, ofrecer alternativas, negociar) y se divide en contado o crédito. El crédito tiene tres controles antes de entregar: documentos, cuotas atrasadas y garante o referencia; recién después se arma el plan y se firma el contrato.

```mermaid
flowchart TD
    A([Cliente pregunta por un producto]) --> B[Buscar por nombre, marca, modelo o color]
    B --> C{¿Hay stock del color que busca?}
    C -- No --> D[Ofrecer productos de la misma categoría con stock]
    D --> C2{¿Le interesa alguno?}
    C2 -- No --> Z1([Fin sin venta])
    C2 -- Sí --> E
    C -- Sí --> E[Negociar precio: contado o crédito]
    E --> F{¿Precio bajo el mínimo?}
    F -- Sí --> G[Pedir autorización al dueño]
    G --> G2{¿Autoriza?}
    G2 -- No --> E
    G2 -- Sí --> H
    F -- No --> H{¿Contado o crédito?}

    H -- Contado --> I[Elegir ubicación de salida: tienda o depósito]
    I --> J[Cobrar en efectivo o QR]
    J --> K[registrar_venta: descuenta stock y guarda movimiento]
    K --> L{¿Pide factura?}
    L -- Sí --> M[Registrar CI o NIT, razón social y número de factura]
    L -- No --> N
    M --> N[Entregar comprobante por WhatsApp o impreso]
    N --> Z2([Venta cerrada])

    H -- Crédito --> O{¿Cliente registrado?}
    O -- No --> P[Registrar CI, celular, dirección y familiar de referencia]
    O -- Sí --> Q
    P --> Q{¿Presentó boleta, NIT o datos del empleador?}
    Q -- No --> Z3([No se aprueba])
    Q -- Sí --> R{¿Tiene cuotas atrasadas?}
    R -- Sí --> Z3
    R -- No --> S{¿Trae garante?}
    S -- Sí --> T[Registrar garante: CI, celular, domicilio]
    S -- No --> U[Aprobar con familiar de referencia]
    T --> V
    U --> V[Encargado revisa historial de pagos y aprueba]
    V --> W[Acordar monto a cuenta, modalidad, número de cuotas y primera fecha]
    W --> X[Mostrar cuota y fechas antes de confirmar]
    X --> Y[registrar_venta con crédito: stock, plan, cuotas y pago a cuenta]
    Y --> Y2[Generar contrato PDF y firmar]
    Y2 --> Y3[Archivar documentos físicos y marcar archivados]
    Y3 --> Z4([Entregar producto])
```

- **Puntos de control automáticos:** el precio mínimo (RN-11), el stock de la ubicación (RN-05) y las cuotas atrasadas (RN-19) los valida la base de datos, no la pantalla.
- **Un solo paso atómico:** venta, stock, crédito, plan, cuotas y pago a cuenta se guardan juntos; si algo falla, no se guarda nada.

## 3. Proceso de cobranza, mora y reprogramación

La cobranza corre en dos carriles: cada noche el sistema genera los intereses de las cuotas atrasadas, y durante el día los empleados cobran desde la cartera. Cada pago va primero a las cuotas y después a los intereses, salvo que se elija "solo cuotas".

```mermaid
flowchart TD
    subgraph NOCHE[Cada noche 00:30 - automático]
        N1[calcular_mora revisa cuotas vencidas] --> N2{¿Pasaron los días de tolerancia?}
        N2 -- Sí --> N3[Crear cargo de mora en la cuota]
        N2 -- No --> N4[Sin cargo todavía]
    end

    subgraph DIA[Durante el día]
        A([Abrir pantalla de inicio]) --> B[Ver: vencen hoy, con atraso, total por cobrar]
        B --> C[Abrir cartera filtrada por Con atraso]
        C --> D[Enviar recordatorio por WhatsApp con cuota, saldo y fecha]
        D --> E{¿El cliente paga?}
        E -- Sí --> F[Registrar abono: monto, efectivo o QR]
        F --> G{¿Aplicar a?}
        G -- Cuotas e intereses --> H[Capital de cuotas, más antigua primero, y luego intereses]
        G -- Solo cuotas --> H2[Solo capital de cuotas]
        H --> I[Emitir recibo numerado]
        H2 --> I
        I --> J{¿Saldo = 0?}
        J -- Sí --> K([Crédito Pagado])
        J -- No --> C
        E -- No --> L{¿Pasó la fecha de la última cuota?}
        L -- No --> C
        L -- Sí --> M[Conversar con el cliente]
        M --> O{Decisión del dueño}
        O -- Nuevo plan --> P[Reprogramar: plan versión +1 con el saldo actual]
        P --> C
        O -- Perdonar intereses --> Q[Condonar cargos con motivo]
        Q --> C
        O -- Deja de pagar --> R[Marcar incobrable y, si se recupera, devolver producto al stock]
        R --> Z([Crédito cerrado])
    end

    N3 -. suma al saldo .-> B
```

- **Saldo** = total a crédito + intereses no perdonados − pagos válidos − devoluciones (RN-22).
- **Interés por mora (N1 pendiente):** la fórmula vive en `configuracion.interes_mora`; cambiarla no requiere reprogramar.

## 4. Proceso de compras

El pedido queda registrado antes de enviarse, así hay prueba de lo que se pidió. Al llegar la mercadería, cada línea se compara con el pedido: solo lo aceptado entra al stock y cada diferencia abre un reclamo que sigue abierto hasta resolverse.

```mermaid
flowchart TD
    A([Lista Por reponer o necesidad del dueño]) --> B[Crear pedido: proveedor, variantes, cantidades, costo]
    B --> C[Elegir canal: WhatsApp, llamada, visita o catálogo]
    C --> D[Elegir pago: contado o crédito con fecha acordada]
    D --> E[Enviar pedido como PDF o texto - queda bloqueado]
    E --> F([Llega mercadería])
    F --> G[Elegir dónde se recibe: tienda o depósito]
    G --> H[Revisar línea por línea contra el pedido]
    H --> I{Resultado de la línea}
    I -- Conforme --> J[Cantidad aceptada entra al stock]
    I -- Faltante, sobrante, distinto o dañado --> K[Aceptar lo que sirve y abrir reclamo]
    K --> J
    J --> L{¿Llegó todo lo pedido?}
    L -- No --> M[Pedido Recibido parcial: espera otra entrega]
    M --> F
    L -- Sí --> N[Pedido Recibido]
    M -. el dueño decide cerrar .-> O[Cerrado con faltantes]

    K --> R1{Seguimiento del reclamo}
    R1 --> R2[Repuesto / Descontado / Devuelto / Aceptado]

    N --> P{¿Pedido a crédito?}
    O --> P
    P -- Sí --> Q[Aparece en Pedidos por pagar hasta la fecha acordada]
    Q --> Q2[Registrar pago al proveedor]
    P -- No --> Z([Fin])
    Q2 --> Z
```

- La pregunta **P25** (qué hace hoy el dueño con un pedido mal entregado) sigue abierta; el reclamo con estados cubre las cuatro salidas posibles.

## 5. Diagramas de estados

Cuatro objetos cambian de estado con el tiempo. En la base, el crédito guarda solo `activo`, `pagado`, `incobrable` o `anulado`; los sub-estados de cobranza (al día, por vencer, con atraso, vencido) se calculan en `v_cartera` y nadie los escribe.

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
        Vencido --> AlDia: reprogramar con plan nuevo
        ConAtraso --> AlDia: reprogramar con plan nuevo
    }
    Activo --> Pagado: saldo llega a 0
    Activo --> Incobrable: el dueño lo marca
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
    Atrasada --> ConMora: pasan los días de tolerancia
    ConMora --> ConMora: calcular_mora agrega cargo
    Atrasada --> Pagada: paga el capital
    ConMora --> Pagada: paga el capital
    Pendiente --> Reemplazada: reprogramación
    Atrasada --> Reemplazada: reprogramación
    ConMora --> Reemplazada: reprogramación
    Pagada --> [*]
    Reemplazada --> [*]
    note right of ConMora
        El interés queda como cargo aparte:
        se paga después del capital
        o el dueño lo perdona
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
    RecibidoParcial --> CerradoConFaltantes: el dueño lo cierra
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
    Reclamado --> Repuesto: manda lo que faltaba
    Reclamado --> Descontado: rebaja el costo
    Reclamado --> Devuelto: se le devuelve
    Abierto --> Aceptado: se acepta tal cual
    Reclamado --> Aceptado: se acepta tal cual
    Repuesto --> [*]
    Descontado --> [*]
    Devuelto --> [*]
    Aceptado --> [*]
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

    U->>APP: Busca producto y elige variante y ubicación
    APP->>DB: Lee v_stock (solo precios públicos por RLS)
    U->>APP: Elige cliente y negocia precio
    APP->>RPC: simular_plan(monto, a cuenta, modalidad, cuotas, primera fecha)
    RPC-->>APP: Cuotas y fechas (no guarda nada)
    U->>APP: Confirma con el encargado
    APP->>RPC: registrar_venta(cliente, credito, items, datos del plan, garante)
    RPC->>DB: Bloquea stock_ubicacion (FOR UPDATE)
    RPC->>DB: Valida stock, precio mínimo, documentos, atrasos, garante o referencia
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
    U->>APP: Monto, efectivo o QR, y aplicar a
    APP->>RPC: registrar_pago(credito, monto, medio, aplicar_a)
    RPC->>DB: Bloquea el crédito y valida monto menor o igual al saldo
    RPC->>DB: Inserta pago con número de recibo
    loop Cuotas pendientes, de la más antigua a la más nueva
        RPC->>DB: Aplica al capital de la cuota
    end
    opt aplicar_a = cuotas e intereses y sobra dinero
        loop Cargos de mora pendientes
            RPC->>DB: Aplica al interés
        end
    end
    alt Saldo = 0
        RPC->>DB: Crédito pasa a pagado
    end
    RPC-->>APP: Número de recibo y saldo nuevo
    APP-->>U: Recibo para WhatsApp o impresión
```

### 6.3 Cálculo nocturno de mora

```mermaid
sequenceDiagram
    participant CRON as pg_cron 00:30
    participant RPC as calcular_mora
    participant DB as PostgreSQL

    CRON->>RPC: Ejecuta
    RPC->>DB: Lee configuracion.interes_mora
    RPC->>DB: Busca cuotas vigentes vencidas con capital pendiente
    loop Cada cuota atrasada fuera de tolerancia
        RPC->>DB: Inserta cargo_mora según la regla configurada
    end
    RPC->>DB: Registra la ejecución en auditoria
```

Funciones nuevas que salen de este diseño: `simular_plan` (calcula sin guardar) y `registrar_venta` con parámetro opcional de crédito, en lugar de `crear_credito` por separado.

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

    STOCK --> S1[Buscador por nombre, marca, modelo o color]
    S1 --> S2[Ficha del producto: colores, stock tienda y depósito, precios]
    STOCK --> S3[Por reponer y agotados]
    STOCK --> S4[Transferir tienda / depósito]
    STOCK --> S5[Conteo físico]

    VENDER --> V1[Carrito: variantes, ubicación, precio]
    V1 --> V2{Tipo}
    V2 --> V3[Cobro contado: efectivo o QR, factura]
    V2 --> V4[Asistente de crédito]
    V4 --> V5[Paso 1: cliente y referencia]
    V5 --> V6[Paso 2: documentos y garante]
    V6 --> V7[Paso 3: historial y aprobación]
    V7 --> V8[Paso 4: a cuenta, modalidad y cuotas]
    V8 --> V9[Paso 5: confirmar y contrato PDF]

    COBRAR --> C1[Cartera con semáforo]
    C1 --> C2[Ficha del cliente]
    C2 --> C3[Detalle del crédito: cuota por cuota]
    C3 --> C4[Registrar abono y recibo]
    C1 --> C5[Recordatorio por WhatsApp]
    C3 --> C6[Reprogramar / perdonar interés / incobrable]

    MAS --> M1[Clientes]
    MAS --> M2[Compras: pedidos, recepción, reclamos, por pagar]
    MAS --> M3[Historial de ventas y anulaciones]
    MAS --> M4[Reportes y costos]
    MAS --> M5[Productos, precios y carga inicial]
    MAS --> M6[Configuración: usuarios, interés, ubicaciones, auditoría]
```

| Pantalla | Vendedor | Encargado | Dueño | RF |
| --- | --- | --- | --- | --- |
| Inicio | Sin montos de dinero | Sin costos | Completo | RF-28 |
| Stock: buscador y ficha | Precios públicos | + precio mínimo | + costo y margen | RF-03, RF-30 |
| Transferir, conteo físico | No | Sí | Sí | RF-40, RF-32 |
| Vender: contado | Sí | Sí | Sí | RF-08, RF-47 |
| Asistente de crédito | Hasta el paso 2 | Completo | Completo | RF-14, RF-15, RF-41 |
| Cobrar: cartera, abono, WhatsApp | Sí | Sí | Sí | RF-16, RF-17, RF-19 |
| Reprogramar, perdonar, incobrable | No | No | Sí | RF-20, RF-43 |
| Compras | No | Sí | Sí | RF-21 a RF-24, RF-48 |
| Reportes y costos | No | No | Sí | RF-29, RF-34 |
| Productos, precios, configuración | No | No | Sí | RF-01, RF-02, RF-26, RF-27 |

En el asistente de crédito, el vendedor puede cargar cliente, referencia, documentos y garante; la aprobación (paso 3 en adelante) la completa un encargado o el dueño.

## 8. Modelo entidad-relación

Las 32 tablas forman tres núcleos: **inventario** (todo cuelga de `variantes` y `ubicaciones`), **créditos** (`creditos` → `planes_pago` → `cuotas_credito` → `cargos_mora`, con los pagos repartidos en `pago_aplicaciones`) y **compras** (`pedidos_proveedor` → `recepciones` → `reclamos_proveedor`). El diagrama completo, con todas las columnas, se generó automáticamente del esquema SQL v2.1 y está en `db/erd_v2.1.md`.

- **No se dibujan para que el diagrama se lea:** las 21 referencias a `perfiles` (columnas `*_por`, `usuario_id`, `vendedor_id`) y las tablas sueltas `configuracion` y `auditoria`.
- **Cardinalidad:** `||--o{` = uno a muchos obligatorio; `|o--o{` = la referencia es opcional; `||--o|` = una venta tiene como máximo un crédito.
