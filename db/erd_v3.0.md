# Modelo entidad-relación completo — esquema v3.0

Generado automáticamente desde `db/schema_v3.0.sql` (36 tablas, todas las columnas). Las referencias a `perfiles` (usuarios) se marcan como FK pero no se dibujan como líneas.

```mermaid
erDiagram
    perfiles {
        uuid id PK
        text nombre
        text rol
        bool activo
        timestamp creado_en
    }
    configuracion {
        text clave PK
        json valor
        uuid actualizado_por FK
        timestamp actualizado_en
    }
    categorias {
        bigint id PK
        text nombre
        bool activo
    }
    proveedores {
        bigint id PK
        text nombre
        text contacto
        text telefono
        text nit
        text direccion
        text notas
        bool activo
        timestamp creado_en
    }
    productos {
        bigint id PK
        bigint categoria_id FK
        bigint proveedor_habitual_id FK
        text tipo
        text marca
        text modelo
        text nombre
        text descripcion
        text foto_catalogo_path
        bool lleva_serie
        bool activo
        timestamp creado_en
    }
    variantes {
        bigint id PK
        bigint producto_id FK
        text sku
        text color
        text medida
        text material
        text presentacion
        numeric precio_contado
        numeric precio_credito
        numeric costo_ultimo
        numeric a_cuenta_sugerida
        int stock_minimo
        text foto_path
        bool activo
    }
    ubicaciones {
        bigint id PK
        text nombre
        text tipo
        bool activo
    }
    stock_ubicacion {
        bigint variante_id PK,FK
        bigint ubicacion_id PK,FK
        int cantidad
        int reservado
    }
    movimientos_inventario {
        bigint id PK
        bigint variante_id FK
        bigint ubicacion_id FK
        text tipo
        int cantidad
        int stock_resultante
        numeric costo_unitario
        text referencia_tabla
        bigint referencia_id
        text motivo
        uuid usuario_id FK
        timestamp creado_en
    }
    transferencias {
        bigint id PK
        bigint variante_id FK
        int cantidad
        bigint origen_id FK
        bigint destino_id FK
        uuid usuario_id FK
        text nota
        timestamp creado_en
    }
    conteos_fisicos {
        bigint id PK
        bigint ubicacion_id FK
        text motivo
        text estado
        uuid iniciado_por FK
        uuid aprobado_por FK
        timestamp creado_en
        timestamp cerrado_en
    }
    conteo_items {
        bigint id PK
        bigint conteo_id FK
        bigint variante_id FK
        int cantidad_sistema
        int cantidad_contada
        int diferencia
    }
    clientes {
        bigint id PK
        text ci
        text nombre
        text celular
        text direccion
        text nit
        text razon_social
        text empleador_nombre
        text empleador_telefono
        text empleador_direccion
        text ocupacion
        text referencia_nombre
        text referencia_telefono
        text referencia_parentesco
        bool es_cliente_fijo
        bool bloqueado
        text notas
        uuid creado_por FK
        timestamp creado_en
    }
    documentos_cliente {
        bigint id PK
        bigint cliente_id FK
        text tipo
        bool archivado_fisico
        text foto_path
        date fecha_documento
        uuid verificado_por FK
        timestamp verificado_en
        text notas
        timestamp creado_en
    }
    garantes {
        bigint id PK
        text ci
        text nombre
        text celular
        text direccion
        text empleador
        text foto_ci_path
        uuid creado_por FK
        timestamp creado_en
    }
    apartados {
        bigint id PK
        int numero
        bigint cliente_id FK
        numeric total
        date fecha_limite
        text estado
        uuid creado_por FK
        text motivo_cancelacion
        timestamp creado_en
    }
    apartado_items {
        bigint id PK
        bigint apartado_id FK
        bigint variante_id FK
        bigint ubicacion_id FK
        int cantidad
        numeric precio_unitario
    }
    apartado_pagos {
        bigint id PK
        int numero_recibo
        bigint apartado_id FK
        numeric monto
        text medio_pago
        uuid registrado_por FK
        bool anulado
        timestamp creado_en
    }
    ventas {
        bigint id PK
        int numero
        bigint cliente_id FK
        bigint apartado_id FK
        text tipo
        text medio_pago
        numeric total_lista
        numeric total
        text estado
        uuid vendedor_id FK
        uuid autorizado_por FK
        text factura_numero
        text factura_nit
        text factura_razon
        uuid anulada_por FK
        timestamp anulada_en
        text motivo_anulacion
        timestamp creado_en
    }
    venta_items {
        bigint id PK
        bigint venta_id FK
        bigint variante_id FK
        bigint ubicacion_id FK
        int cantidad
        numeric precio_lista
        numeric precio_unitario
        numeric rebaja
        numeric costo_unitario
        numeric subtotal
    }
    unidades_serie {
        bigint id PK
        bigint variante_id FK
        text numero_serie
        bigint ubicacion_id FK
        text estado
        bigint venta_item_id FK
        timestamp creado_en
    }
    entregas {
        bigint id PK
        bigint venta_id FK
        text direccion
        text referencia
        date fecha_programada
        text estado
        uuid responsable_id FK
        timestamp entregado_en
        text recibido_por
        text notas
        timestamp creado_en
    }
    creditos {
        bigint id PK
        int numero_contrato
        bigint venta_id FK
        bigint cliente_id FK
        numeric monto_total
        numeric a_cuenta
        numeric monto_financiado
        text estado
        uuid aprobado_por FK
        bigint garante_id FK
        bool documentos_archivados
        text contrato_pdf_path
        bool producto_recuperado
        text notas
        timestamp creado_en
    }
    planes_pago {
        bigint id PK
        bigint credito_id FK
        int version
        text modalidad
        int numero_cuotas
        date fecha_primera_cuota
        numeric monto_plan
        bool vigente
        text motivo
        uuid creado_por FK
        timestamp creado_en
    }
    cuotas_credito {
        bigint id PK
        bigint plan_id FK
        int numero
        date fecha_vencimiento
        numeric monto
    }
    pagos_credito {
        bigint id PK
        int numero_recibo
        bigint credito_id FK
        numeric monto
        text medio_pago
        bool es_a_cuenta
        timestamp fecha_pago
        uuid registrado_por FK
        bool anulado
        uuid anulado_por FK
        timestamp anulado_en
        text motivo_anulacion
        text notas
    }
    pago_aplicaciones {
        bigint id PK
        bigint pago_id FK
        bigint cuota_id FK
        numeric monto
    }
    pedidos_proveedor {
        bigint id PK
        int numero
        bigint proveedor_id FK
        text estado
        text canal
        text condicion_pago
        date fecha_pago_acordada
        numeric total
        date fecha_pedido
        date fecha_esperada
        text notas
        uuid creado_por FK
        timestamp enviado_en
        timestamp creado_en
    }
    pedido_items {
        bigint id PK
        bigint pedido_id FK
        bigint variante_id FK
        text descripcion_libre
        int cantidad_pedida
        numeric costo_unitario
    }
    recepciones {
        bigint id PK
        bigint pedido_id FK
        bigint proveedor_id FK
        bigint ubicacion_id FK
        uuid recibido_por FK
        timestamp fecha
        text foto_path
        text notas
    }
    recepcion_items {
        bigint id PK
        bigint recepcion_id FK
        bigint pedido_item_id FK
        bigint variante_id FK
        int cantidad_recibida
        int cantidad_aceptada
        text resultado
        text observacion
    }
    reclamos_proveedor {
        bigint id PK
        bigint proveedor_id FK
        bigint pedido_id FK
        bigint recepcion_item_id FK
        text tipo
        int cantidad
        text estado
        text resolucion
        timestamp abierto_en
        timestamp cerrado_en
        uuid cerrado_por FK
    }
    pagos_proveedor {
        bigint id PK
        bigint pedido_id FK
        numeric monto
        text medio_pago
        date fecha
        uuid registrado_por FK
        text notas
    }
    devoluciones {
        bigint id PK
        bigint venta_id FK
        text tipo
        numeric monto
        text motivo
        uuid autorizado_por FK
        uuid creado_por FK
        timestamp creado_en
    }
    devolucion_items {
        bigint id PK
        bigint devolucion_id FK
        bigint venta_item_id FK
        int cantidad
        bool vuelve_a_stock
    }
    auditoria {
        bigint id PK
        text tabla
        text registro_id
        text accion
        json antes
        json despues
        uuid usuario_id
        timestamp creado_en
    }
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
