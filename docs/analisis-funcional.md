# Análisis funcional SGIT-MSP: documento y Excel frente al sistema

**Fuentes:**
- `SGIT-MSP_V1.0.pdf` (diseño funcional v1.0, diciembre 2026).
- `SGI-LevantamientoInformacion.xlsx`, hoja *Consolidado*, columnas A–BL. Según el propio PDF, este archivo solo sirve como referencia de campos.

**Sistema evaluado:** el backend (gateway + 5 microservicios) y el frontend web de este repositorio, con inicio de sesión por Keycloak.

**Método:** para cada opción del menú se compara lo que pide el PDF (pantalla, campos, regla de la ficha), las columnas del Excel que le corresponden y lo que el sistema hace hoy.

Cada afirmación lleva su respaldo:
- **(N)**: verificada en el navegador contra la API real.
- **(C)**: comprobada leyendo el código.
- **(E)**: cubierta solo por las pruebas end-to-end de la API, sin probarla en la interfaz.
- **(Q)**: verificada por la suite automatizada `qa/e2e` (Keycloak real con OIDC + PKCE, un usuario por perfil, API real); ver §0.

**Leyenda de estado:**
- ✅ Cumple.
- 🟡 Parcial.
- ❌ No implementado.
- ⚠️ Interpretación propia, a validar con el MSP.

**Prioridad de las brechas:**
- **P1**: bloquea la aceptación (criterios mínimos del PDF §04).
- **P2**: funcionalidad pedida en una ficha.
- **P3**: mejora o detalle.

---

## 0. Validación E2E automatizada (11-12-2026)

La suite [`qa/e2e`](../qa/e2e/README.md) recorre los casos de uso del PDF contra el stack levantado con Docker. Inicia sesión en Keycloak por el mismo flujo que el frontend (Authorization Code + PKCE) con seis usuarios QA, uno por perfil más casos límite. Crea en cada ejecución dos establecimientos `[QA]` nuevos y recorre el ciclo completo: borrador → envío → devolución → corrección → aprobación → segunda versión con importación → traslado → consulta, exportación y auditoría. El informe de cada corrida queda en `qa/e2e/reports/resultado-e2e.md`.

**Resultado final: 41 casos · ✅ 31 cumplen · 🟡 10 cumplen con brecha documentada · ❌ 0 fallan.**

Defectos del sistema que encontró la suite y que quedaron corregidos:

| # | Caso | Defecto | Corrección |
|---|---|---|---|
| 1 | Todo el gateway (INV, ORG, TRA, IMP, REP) | La poda de `lib/` dejó vacíos los enums `InventoryContext`, `UnitType`, `TransferStatus` y `EvaluationAnswer` del gateway, y `AppModule`/`PermissionAction` de ms-inventory. Las validaciones `@IsEnum`/`ParseEnumPipe` rechazaban cualquier valor, así que no se podía registrar inventario, crear unidades ni trasladar. | Enums restaurados; regla `enumMembers: off` en el `knip.json` de los 6 servicios, porque esos miembros se usan por reflexión en tiempo de ejecución |
| 2 | INV-05 Red LAN | `PUT /inventories/:id/lan` respondía 400 «each value in aggregates must be an object» al payload que envía el propio frontend: `enableImplicitConversion` convertía cada agregado en `[]` (defecto previo a la reestructuración). | `@Type(() => Object)` en `SaveLanDto.aggregates` |
| 3 | RN-15 / INV-06 | Un registrador **sin** `INVENTORY:sensitive` podía grabar IP pública, responsable técnico y contacto al **crear** equipos (individual, agrupado o importado); la edición y los enlaces sí lo impedían. | `persistEquipment` descarta los campos sensibles si el usuario no tiene el permiso |
| 4 | ADM-03 | Se podían asignar a un usuario unidades organizacionales inexistentes. | El gateway valida los IDs contra ms-organization (`LIST_UNITS_BY_IDS`) y responde 400 |

Comportamiento confirmado que difiere de una lectura estricta del PDF (⚠️): los obligatorios **condicionales** (marca/modelo de un servidor físico, capacidad ↔ unidad, protocolos VPN, vencimiento de licencia) **no bloquean el guardado del borrador**. El registro queda como pendiente con su nombre y **bloquea el envío a revisión**, que es como lo formula INV-00 («bloquear envío incompleto»). Las validaciones de tipo (negativos, enteros, fecha, IP) sí bloquean el guardado.

---

## 1. Resumen

| # | Opción del menú (PDF §02) | Pantallas | Estado | Brechas principales |
|---|---|---|---|---|
| 0 | Seguridad (acceso) | SEG-01/02/03 | ✅ | Ahora lo atiende Keycloak; falta SMTP institucional en producción |
| 1 | Inicio | INI-01 | 🟡 | Sin filtro por unidad («Todas las asignadas») |
| 2 | Unidades organizacionales | ORG-01 | 🟡 | No hay selector en cascada DP → OT → unidad; la tipología no se muestra; falta el catálogo oficial |
| 3 | Inventarios | INV-00…09 | ✅ / 🟡 | El enlace del firewall referencia un enlace de INV-08 (implementado); hay mensajes y criterios por confirmar |
| 4 | Revisión y aprobación | REV-01/02 | ✅ / 🟡 | Sin búsqueda por unidad en la bandeja; RN-05 (publicar sin aprobación) no está implementada |
| 5 | Carga masiva | IMP-01/02 | ✅ | Solo contextos con equipos (coherente con RN-11) |
| 6 | Traslados | TRA-01/02 | ✅ | Ninguna funcional; flujo completo (solicitud, colisión, recepción, cancelación) verificado por API (Q) |
| 7 | Consultas y reportes | CON-01, REP-01 | 🟡 | Solo cubre equipos (sin evaluaciones, LAN ni enlaces); solo exporta a Excel. Versión histórica y territorio: implementados |
| 8 | Historial y auditoría | HIS-01, AUD-01 | ✅ | «Ver / Comparar» implementado |
| 9 | Administración | ADM-01…05 | 🟡 | Los permisos son por acción, no **por campo**; falta el filtro por tipo de unidad en ADM-03 |
| — | Aplicaciones Android e iOS | todas las «-M» | ❌ | Fuera de lo construido; el PDF las aprueba como plataformas |

Estado de los **criterios mínimos de aceptación** (PDF §04):

| Criterio | Estado | Evidencia |
|---|---|---|
| Un registrador no accede a unidades no asignadas | ✅ | `scopedUnitIds` en cada microservicio; el selector solo ofrece las asignadas (C, N) |
| La importación no sobrescribe | ✅ | Un código existente se marca como error y bloquea el lote (C, E) |
| Cada código agrupado genera un equipo | ✅ | Con 2 códigos se crearon 2 equipos, en una sola transacción (N) |
| La aprobación mantiene la versión anterior | ✅ | v1 pasó a «Histórico» y v2 quedó «Vigente» (N) |
| El traslado conserva el historial | ✅ | Mismo ID de equipo; solo cambia la unidad (C, E) |
| Sin permiso no se reciben campos sensibles, ni por API ni por exportación | ✅ | Enmascarado en lectura; 403 al exportar sensibles sin permiso; exportación sensible auditada. La escritura sin permiso se corrigió el 11-12 (Q) |

---

## 2. Aspectos transversales

### 2.1 Plataformas y arquitectura (PDF §01–02)
| Requisito | Estado | Detalle |
|---|---|---|
| Web responsiva | ✅ | Next.js con barra lateral colapsable y formularios que se apilan en pantallas estrechas (N) |
| Apps Android e iOS independientes, en línea | ❌ | No construidas. La API es reutilizable (JSON, Bearer, OIDC con PKCE, que Keycloak soporta para apps nativas) |
| API centralizada por HTTPS con autorización por unidad | ✅ / 🟡 | Autorización por unidad y permiso en cada operación. HTTPS queda para el despliegue: en desarrollo es HTTP |
| Base central con inventarios, versiones y auditoría | ✅ | PostgreSQL, con un esquema por microservicio |
| Menú aprobado de 9 opciones | ✅ | Mismas opciones y orden; cada perfil solo ve las que tiene permitidas (N) |

### 2.2 Perfiles y matriz de permisos (PDF §02)
La matriz propuesta se cargó como valores por defecto, que el administrador puede editar en ADM-02:

| Función (PDF) | Admin | Supervisor | Registrador | Consulta | Sistema |
|---|---|---|---|---|---|
| Usuarios, permisos, catálogos oficiales | Sí | No | No | No | ✅ |
| Registro y edición | Permiso | No | Sí | No | ✅ |
| Enviar a revisión | Permiso | No | Sí | No | ✅ |
| Aprobar / devolver | Permiso | Sí | No | No | ✅ El admin no tiene `REVIEW:approve` por defecto; se puede otorgar |
| Carga masiva y traslado | Permiso | Permiso | Permiso | No | 🟡 Por defecto el supervisor solo *ve* traslados (no solicita ni importa) |
| Consulta / exportación | Permiso | Permiso | Permiso | Permiso | ✅ |
| Datos sensibles | Permiso | Permiso | Permiso | Permiso | ✅ Solo el admin lo tiene por defecto; al resto se le otorga |

- ✅ Se evita la autoaprobación: quien creó o envió la versión no puede aprobarla (C, N).
- 🟡 «Permisos por acción **y campo**» (ADM-02) se cubre con un permiso de *datos sensibles* por módulo (inventario y reportes), no campo por campo. **P2** si el MSP exige la granularidad por campo.
- ⚠️ Lo que en la matriz dice «Permiso» se otorgó por defecto al perfil que normalmente lo usa. Conviene confirmar esa matriz con el MSP.

### 2.3 Seguridad (PDF §04), ahora con Keycloak
| Criterio | Estado | Cómo se cumple |
|---|---|---|
| Hash Argon2id o equivalente | ✅ | Keycloak usa PBKDF2-SHA512 («o equivalente»). SGIT ya no guarda contraseñas |
| Limitación de intentos | ✅ | *Brute force detection*: bloqueo de 15 min tras 5 fallos |
| Recuperación con token temporal | ✅ | Enlace de un solo uso válido 30 min; el correo llegó a Mailpit en desarrollo (N) |
| Política institucional de contraseña | 🟡 | Configurada como propuesta: 10+ caracteres, mayúscula, minúscula, número, símbolo, distinta del usuario, sin repetir las 3 últimas. Falta la política oficial del MSP |
| HTTPS | 🟡 | Pendiente para el despliegue (Keycloak en modo `start` con TLS) |
| Expiración por inactividad | ✅ | Sesión de Keycloak de 30 min sin actividad; access token de 5 min renovado automáticamente |
| Tokens móviles en almacén seguro | n/a | No hay apps móviles |
| Validar permiso y unidad en cada operación; denegar por defecto | ✅ | Guard global en el gateway y control de alcance por unidad en cada microservicio |
| Enmascarar IP, firewall y contactos sin permiso | ✅ | `••••••` en lectura; omisión en exportación (C) |
| No registrar secretos en auditoría | ✅ | No hay contraseñas en SGIT; los campos sensibles no se auditan en claro |
| Paginación y respuestas compactas | ✅ | Listados paginados en toda la API |
| Accesibilidad (etiquetas, foco, errores por campo) | 🟡 | Hay etiquetas visibles y foco nativo; algunos errores se muestran en bloque y no asociados al campo. **P3** |
| Respaldos cifrados, RPO/RTO | ❌ | Operación de infraestructura, no del código. El PDF lo deja «por definir» |

---

## 3. Análisis por opción del menú

### 0. Seguridad: SEG-01 / SEG-02 / SEG-03
**Qué pide el PDF:**
- SEG-01: autenticar con credenciales propias, con mensajes genéricos ante fallos y sin mostrar secretos.
- SEG-02: recuperación por usuario o correo, con token de un solo uso, caducidad y canal institucional verificado.
- SEG-03: verificar la contraseña actual y la coincidencia, y revocar sesiones según la política.

**Qué hace el sistema:**
- ✅ SEG-01: la página de Keycloak (realm `sgit`, en español) muestra un mensaje genérico ante credenciales inválidas. El usuario solo entra si también existe y está activo en SGIT; si no, ve «cuenta no habilitada» (N).
- ✅ SEG-02: «¿Has olvidado tu contraseña?» acepta usuario o correo, responde de forma genérica y envía un enlace temporal (N, vía Mailpit).
- ✅ SEG-03:
  - En el primer ingreso, Keycloak obliga a reemplazar la contraseña temporal y valida la política (N).
  - «Cambiar clave» abre la acción `UPDATE_PASSWORD` de Keycloak, que pide la contraseña actual, la nueva y su confirmación.
  - La casilla «Cerrar sesión en otros dispositivos» revoca las demás sesiones.

**Brechas:**
- 🟡 «Canal institucional verificado»: en desarrollo los correos van a Mailpit. Falta configurar el SMTP institucional (**P2**, despliegue).
- ⚠️ El diseño de la pantalla de login es el tema estándar de Keycloak. Falta aplicar la identidad visual oficial, que el PDF da como no aportada (**P3**).

### 1. Inicio: INI-01
**Qué pide el PDF:**
- Campos: Unidad («Todas las asignadas»), inventarios por estado, equipos por contexto y avance en porcentaje.
- Acción: «Abrir inventario».
- Regla: indicadores calculados solo sobre unidades autorizadas, sin cifras ficticias.

**Qué hace el sistema:**
- ✅ Tarjetas de unidades en alcance, pendientes de revisión, inventarios aprobados y avance promedio de los borradores (N).
- ✅ Gráficos de versiones por estado y de equipos por contexto. Se calculan con el alcance del usuario: un usuario de Consulta sin unidades ve ceros (N).
- ✅ Accesos rápidos según permisos («Registrar inventario» abre la lista de inventarios).

**Brechas:**
- 🟡 No hay selector «Unidad» para restringir los indicadores a una unidad concreta de las asignadas (**P2**).
- ⚠️ El usuario Consulta ve el acceso «Registrar inventario» porque tiene `INVENTORY:view`. Lleva a una vista de solo lectura, pero el texto debería ser «Ver inventarios» para ese perfil (**P3**).

### 2. Unidades organizacionales: ORG-01
**Qué pide el PDF:**
- Seleccionar unidad mediante tipo de unidad → Dirección Provincial → Oficina Técnica → unidad o unicódigo (búsqueda).
- Filtrar según la jerarquía oficial y las asignaciones del usuario; Planta Central no exige provincia.
- Acción: «Abrir inventario».
- Jerarquía: MSP → Planta Central y DP → OT → establecimiento, cada uno con inventario propio, según el catálogo oficial.

**Columnas del Excel:**
- B: unicódigo.
- C: nombre del establecimiento.
- D: tipología.
- E: Oficina Técnica.

**Qué hace el sistema:**
- ✅ Modelo jerárquico con tipos y padre permitido. Planta Central cuelga de MSP, sin provincia. Cada unidad tiene su propio inventario.
- ✅ La lista se puede buscar por código o nombre y filtrar por tipo; muestra la unidad superior y tiene la acción «Inventario» (N).
- ✅ Alta y edición de unidades con permiso. Al editar no se puede cambiar el tipo ni el padre, para mantener la jerarquía.
- ✅ Columnas B, C y E: código oficial, nombre y unidad superior (Oficina Técnica).

**Brechas:**
- 🟡 La pantalla es un listado con filtros, no el **selector en cascada** DP → OT → unidad del PDF (**P2**). Con el catálogo oficial cargado, la cascada será necesaria por volumen: 24 DP con sus OT y establecimientos.
- 🟡 Columna D (tipología): existe en el backend (`typologyId`, catálogo `HEALTH_FACILITY_TYPOLOGY`), pero el formulario y la lista no la muestran (**P2**).
- ❌ **Catálogo oficial de unidades:** no se aportó. Solo hay datos `[DEMO]`, y el PDF prohíbe inventar nombres o unicódigos (**P1** para pasar a producción; depende del MSP).
- ⚠️ Los valores del catálogo de tipologías son una propuesta. Hay que reemplazarlos por la tipología oficial.

### 3. Inventarios: INV-00 a INV-09
#### INV-00 · Resumen de inventario
**Qué pide el PDF:** unidad (solo lectura), versión (borrador), 8 contextos y avance calculado; mostrar pendientes, contextos habilitados y la última versión aprobada; bloquear el envío incompleto.

**Qué hace el sistema:**
- ✅ Ficha de la unidad con el borrador y su estado, la versión vigente y el avance por contexto según RN-07. Solo aparecen los contextos habilitados para el tipo de unidad (ADM-05) (N).
- ✅ «Enviar a revisión» se bloquea con un 422 si hay pendientes, y la lista de pendientes enlaza a cada contexto (N).
- ✅ Se muestran las observaciones de la última devolución.

**Brechas:**
- ⚠️ El avance exige, en los contextos de registros (servidores, red, usuario final, enlaces), **al menos un elemento o declarar «No aplica» con justificación**. Es una interpretación de RN-06/RN-07, porque el PDF no dice qué pasa con un contexto vacío (validar con el MSP).
- 🟡 En Firewall con AO = Sí y sin equipos, el pendiente dice «registre al menos un elemento o declare No aplica». La segunda parte confunde: la declaración NA a nivel de contexto está oculta en Firewall, porque ahí el NA se responde en la pregunta AO (**P3**: ajustar el mensaje).

#### INV-01 · Infraestructura física (columnas F–N)
- **PDF:** nueve preguntas Sí / No / No aplica, obligatorias; evaluación general por unidad, no por sala; «No aplica» requiere una justificación breve.
- **Sistema:** ✅ Las 9 preguntas F–N con su texto, botones Sí / No / NA, justificación obligatoria para NA (RN-06) y guardado con control de concurrencia (N en Firewall; mismo componente) (C).

#### INV-02 · Energía eléctrica (columnas O–R)
- **PDF:** cuatro preguntas; no se crea un inventario de UPS.
- **Sistema:** ✅ Las 4 preguntas O–R, sin inventario de UPS (C).

#### INV-03 · Servidores (columnas S–AB)
| Campo (PDF) | Col. | Sistema |
|---|---|---|
| Propietario (MSP; CNT; otro) | nuevo | ✅ Catálogo institucional |
| Código de inventario, único por unidad, conserva ceros | BH/nuevo | ✅ Texto, RN-08 |
| Nombre del servidor | S | ✅ |
| Tipo (Físico; Virtual) | T | ✅ |
| Marca / Modelo (cond., modelo filtrado por marca) | U, V | ✅ Obligatorios si es Físico; modelo filtrado |
| CPU | W | ✅ Catálogo tecnológico extensible |
| RAM (GB) > 0 | X | ✅ |
| Almacenamiento: valor y unidad GB/TB por separado | Y | ✅ Dos campos, como pide el PDF |
| Sistema operativo | Z | ⚠️ Catálogo de un solo valor (se pueden agregar valores). En el PDF la columna de control está ilegible («múltiple + otro»); confirmar si es selección múltiple |
| Servicios / aplicaciones | AA | ✅ Selección múltiple, opcional, con aviso de no registrar contraseñas |
| Estado | AB | ✅ Bueno, Malo, Obsoleto, Para baja, Dado de baja |
- ✅ Registro individual y agrupado.
- ⚠️ La identificación de servidores virtuales con código individual sigue pendiente de confirmar (el PDF lo deja para la revisión 1.1).

#### INV-04 · Equipos de red (columnas AC–AH)
- ✅ La columna AC «Tipo (Core/Distribución/Acceso/WiFi)» se separa en **Función de red** y **Tipo de dispositivo** (Switch, Router, Punto de acceso), como pide el PDF.
- ✅ Marca y modelo filtrado (AD, AE).
- ✅ Capacidad y unidad (Mbps, Gbps, puertos) juntas y condicionadas entre sí (AF).
- ✅ Ubicación (AG) y estado (AH).

#### INV-05 · Red interna LAN (columnas AI–AN)
- ✅ Preguntas AL, AM y AN (Sí / No / NA).
- ✅ Agregados por categoría (AI), número de puntos como entero no negativo (AJ) y estado (AK); los puntos no se tratan como bienes individuales.
- 🟡 El estado usa el mismo catálogo que los equipos (incluye «Para baja» y «Dado de baja»). El PDF lista Bueno, Malo, Obsoleto… La lista está cortada en el PDF; confirmar si necesita un catálogo propio (**P3**).
- (E) El formulario LAN no se probó en la interfaz. Guarda la lista completa (PUT) con concurrencia.

#### INV-06 · Firewall (columnas AO–BC)
| Requisito | Estado |
|---|---|
| AO = No o NA oculta el alta y conserva el histórico | ✅ Alta bloqueada con AO = No; NA sin justificación rechazado (N) |
| VPN = Sí habilita y obliga los protocolos (AT → AU) | ✅ |
| Marca, modelo, tipo, firmware, licencia, vencimiento (cond.) | ✅ AP–AS, AX, AY |
| Transferencia (Mbps) > 0, opcional (AV) | ✅ |
| **Enlace / ISP (AW): referencia a un enlace registrado** | ✅ Lista de los enlaces de INV-08 del borrador. La API y la carga masiva rechazan un enlace no registrado; si se renombra el enlace, los firewalls conservan la referencia |
| IP pública, responsable y contacto protegidos (AZ, BA, BB) | ✅ Marcados como sensibles: enmascarados y omitidos sin permiso |
| Observaciones (BC) | ✅ Con aviso de no incluir secretos |

#### INV-07 · Equipos de usuario final (columnas BD–BL)
- ✅ Tipo (BD), marca y modelo filtrado (BE, BF).
- ✅ Número de serie individual (BG).
- ✅ Código del propietario: BH «Nro. Código Activos Fijos MSP» se generaliza a código del propietario, como dice el PDF §05.
- ✅ Procesador (BI), disco como valor y unidad (BJ), RAM (BK) y estado (BL).
- ✅ Validado en el navegador: obligatorios, filtro de modelo, código duplicado rechazado (RN-08) y alta individual (N).

#### INV-08 · Servicios de Internet (AW, AZ + campos nuevos)
- ✅ Varios enlaces por unidad.
- ✅ Campos: proveedor, identificación (única por unidad), tipo, finalidad, subida y descarga > 0, unidad de velocidad, IP pública IPv4/IPv6 (sensible), estado y observaciones.
- ✅ «AW y AZ se conservan vinculados al firewall cuando corresponda»: el firewall guarda la identificación del enlace (ver INV-06).
- (E) No se probó en la interfaz.

#### INV-09 · Registro agrupado
- **PDF:** características comunes, propietario, código y serie individuales por fila, cantidad calculada; un registro por código; validar duplicados en el lote y en la unidad; operación atómica.
- **Sistema:** ✅ Modal con características comunes y filas de código y serie; valida todos los códigos antes de guardar y crea todo en una sola transacción (RN-09). Probado con 2 códigos → 2 equipos (N).

### 4. Revisión y aprobación: REV-01 / REV-02
**Qué pide el PDF:**
- REV-01: buscar unidad, ver la versión enviada (solo lectura), estado pendiente, detalle por contexto; aprobar en una transacción conservando la anterior.
- REV-02: contexto, observación obligatoria y versión; registrar actor y fecha; habilitar la corrección y el reenvío.

**Qué hace el sistema:**
- ✅ Bandeja de pendientes limitada al alcance del supervisor (N).
- ✅ Detalle de solo lectura de la versión completa.
- ✅ Aprobación con confirmación. La anterior pasa a «Histórico» (RN-04) y no se permite la autoaprobación (N).
- ✅ Devolución con observación general obligatoria y observaciones opcionales por contexto. Guarda actor y fecha; la versión pasa a «Observado» y vuelve a «En edición» al corregirse (RN-02) (N para la validación; el flujo completo, E).

**Brechas:**
- 🟡 La bandeja no tiene campo de búsqueda por unidad (**P3**: útil con muchas unidades).
- ❌ **RN-05:** «si no se exige aprobación según configuración, publicar mediante acción autorizada y auditada». Hoy siempre se exige aprobación y no existe esa configuración (**P2**; el PDF lo lista como pendiente de la revisión 1.1).

### 5. Carga masiva: IMP-01 / IMP-02
**Qué pide el PDF:**
- IMP-01: unidad, contexto, plantilla descargable y archivo .xlsx; plantilla por contexto, solo equipos nuevos, validar estructura y tipos.
- IMP-02: filas válidas, filas con error y duplicados; detalle por fila, campo y causa; bloquear el lote con errores, no sobrescribir y registrar el resultado.

**Qué hace el sistema:**
- ✅ Plantilla oficial por contexto: la descarga respondió 200 (N).
- ✅ Validación de estructura, tipos y catálogos; detección de duplicados dentro del archivo y contra la unidad; detalle por fila, campo y causa (C).
- ✅ Un lote con errores no se puede confirmar. La confirmación es atómica, no actualiza registros (RN-11) y se audita (C, E).

**Brechas:**
- ⚠️ Solo se importan los contextos con equipos (servidores, red, firewall, usuario final). Es coherente con RN-11 («nuevos equipos»). Las evaluaciones, la LAN y los enlaces se registran a mano.
- (E) La validación y confirmación de un archivo real no se probó en la interfaz.

### 6. Traslados: TRA-01 / TRA-02
**Qué pide el PDF:**
- TRA-01: buscar equipo o código; origen (solo lectura), destino, fecha, motivo y observaciones; validar destino distinto, código libre en destino y que no haya otro traslado pendiente.
- TRA-02: buscar solicitud; equipo y destino (solo lectura), observación; confirmar la recepción y actualizar la ubicación de forma atómica, conservando ID e historial.

**Qué hace el sistema:**
- ✅ Formulario con equipo, destino, fecha, motivo (catálogo) y observaciones.
- ✅ Valida destino distinto, motivo válido, ausencia de traslado pendiente y código libre en destino. El código se vuelve a validar al recibir (C).
- ✅ La recepción es transaccional y conserva el ID, el historial y el propietario (RN-10). Hay cancelación (C, E).

**Brechas:**
- ⚠️ La recepción por la unidad de destino es una propuesta que el PDF deja pendiente para la revisión 1.1.
- (E) El flujo completo no se probó en la interfaz.

### 7. Consultas y reportes: CON-01 / REP-01
**Qué pide el PDF:**
- CON-01: unidad, contexto, estado y versión («Vigente / historial»); filtrar según la asignación.
- REP-01: unidad o **territorio**, contexto, estado y formato Excel; exportar solo los campos permitidos y registrar la exportación sensible.

**Qué hace el sistema:**
- ✅ Consulta paginada limitada al alcance, con filtros de unidad, contexto, estado, búsqueda por código y versión (vigente o borrador) (N: 7 equipos).
- ✅ Exportación a Excel con una hoja por contexto. Sin permiso se omiten los campos sensibles; se audita como `REPORT_EXPORTED` o `REPORT_EXPORTED_SENSITIVE` (N, C).

**Brechas:**
- 🟡 **Solo hay equipos.** No se consultan ni exportan las evaluaciones (INV-01, 02 y las preguntas de 05 y 06), los agregados LAN ni los enlaces de Internet (**P2**). Un consolidado como la hoja del Excel original necesitaría todas las secciones.
- ✅ «Versión: vigente / **historial**»: además de vigente y borrador, «Aprobada a una fecha» devuelve, por unidad, la versión aprobada vigente al cierre de la fecha de corte. También aplica a la exportación.
- ✅ «Unidad / **territorio**»: se puede elegir una DP u OT y se incluyen todas sus unidades dependientes, siempre dentro del alcance asignado al usuario. También aplica a la exportación.

### 8. Historial y auditoría: HIS-01 / AUD-01
**Qué pide el PDF:**
- HIS-01: unidad, versión, estado y fecha; acción «Ver / **Comparar**»; versiones aprobadas inmutables; mostrar diferencias y vigencia.
- AUD-01: usuario, acción, rango de fechas; registrar actor, fecha, unidad, objeto, acción y valores anterior y nuevo, sin secretos.

**Qué hace el sistema:**
- ✅ HIS-01 lista las versiones de la unidad con estado, fechas y actores, marca la vigente y muestra el detalle completo de cada versión (N).
- ✅ Las versiones aprobadas o históricas no son editables.
- ✅ AUD-01 filtra por usuario, acción, unidad y fechas, y muestra el detalle con los valores anterior y nuevo. Exige el permiso `AUDIT:view` (C).

**Brechas:**
- ✅ **Comparar versiones**: en el historial se marcan dos versiones y se ven, por contexto, las respuestas cambiadas, los registros agregados o quitados y los campos modificados (antes → después). Los equipos se emparejan por su ID invariable y los enlaces por su identificación. Sin permiso sensible, los campos protegidos no se comparan.
- 🟡 Los eventos de login, fallos y bloqueos los registra Keycloak, no la bitácora de SGIT. SGIT registra el ingreso al sistema (`LOGIN`) y la administración de usuarios (**P3**: volcar los eventos de Keycloak si AUD-01 debe mostrarlos).

### 9. Administración: ADM-01 a ADM-05
**ADM-01 · Gestión de usuarios**
- **PDF:** usuario, nombre, correo, perfil y estado; usuario único; alta y desactivación sin borrar historial.
- **Sistema:**
  - ✅ Alta, edición y desactivación con unicidad de usuario y correo (N).
  - ✅ Al dar de alta se crea la cuenta en Keycloak con contraseña temporal y cambio obligatorio (N).
  - ✅ Desactivar a un usuario lo deshabilita en Keycloak y cierra sus sesiones.
  - ✅ La columna «Keycloak» indica si la cuenta está vinculada.

**ADM-02 · Perfiles y permisos**
- **PDF:** perfil, módulo, acción y acceso sensible (permitir o denegar); denegar por defecto; permisos por acción y campo.
- **Sistema:**
  - ✅ Matriz editable por perfil, módulo y acción, incluido «Datos sensibles» por módulo; se deniega por defecto (N).
  - ✅ Los cambios se aplican a las sesiones abiertas de inmediato, porque se vacía la caché de identidad del gateway.
- **Brecha:** 🟡 no hay permisos campo por campo (ver §2.2).

**ADM-03 · Asignar dependencias**
- **PDF:** usuario, tipo de unidad, unidades (selección múltiple); sin acceso implícito a toda la provincia.
- **Sistema:** ✅ Asignación múltiple explícita: asignar una DP no da acceso a sus OT ni a sus establecimientos.
- **Brecha:** 🟡 falta el filtro «Tipo de unidad» en el modal (**P3**).

**ADM-04 · Gestión de catálogos**
- **PDF:** catálogo, valor, estado y solicitud (pendiente o resuelta); los institucionales se cambian por solicitud, los tecnológicos con control de duplicidad y auditoría (RN-12).
- **Sistema:**
  - ✅ Catálogos institucionales y tecnológicos con alta, activación e inactivación sin borrado (RN-13) (N).
  - ✅ Bandeja de solicitudes pendientes para resolver.
  - ✅ El registrador puede crear valores tecnológicos (marca, modelo, CPU, sistema operativo, servicio) desde el formulario de inventario, con control de duplicidad.

**ADM-05 · Configurar contextos**
- **PDF:** tipo de unidad, contexto y habilitado (Sí/No); un contexto deshabilitado no afecta el avance ni elimina la historia.
- **Sistema:** ✅ Matriz de tipo de unidad × contexto (N). Los deshabilitados se excluyen del avance sin borrar datos (C).
- ⚠️ La matriz por defecto lo habilita todo. La «matriz de contextos por dependencia» oficial está pendiente según el PDF.

---

## 4. Reglas de negocio (PDF §03)

| Regla | Estado | Evidencia |
|---|---|---|
| RN-01 Borrador editable + versión vigente | ✅ | `draft_version_id` y `current_version_id` por inventario (C, N) |
| RN-02 Estados y transiciones | ✅ | En edición → Pendiente → Aprobado u Observado; Observado → En edición al editar (C) |
| RN-03 El supervisor aprueba la versión completa; el registrador corrige y reenvía | ✅ | (N, E) |
| RN-04 La aprobación sustituye la vigente sin borrar la anterior | ✅ | Estado «Histórico» (N) |
| RN-05 Publicar sin aprobación según configuración | ❌ | Ver §3.4 |
| RN-06 «No aplica» ≠ pendiente, con justificación | ✅ | (N) |
| RN-07 Avance = obligatorios aplicables completos / total, con pendientes | ✅ ⚠️ | Ver la interpretación en INV-00 |
| RN-08 Código único por unidad; ID global invariable | ✅ | Duplicado rechazado (N); UUID |
| RN-09 El agrupado genera bienes individuales y valida todo antes | ✅ | (N) |
| RN-10 El traslado conserva ID, historial y propietario y valida colisiones | ✅ | (C, E) |
| RN-11 Importación solo de nuevos | ✅ | (C, E) |
| RN-12 Institucionales solo admin; tecnológicos con auditoría | ✅ | (C, N) |
| RN-13 Sin borrado físico; la baja conserva historial | ✅ | Estados «Para baja» y «Dado de baja»; inactivación de catálogos y usuarios |
| RN-14 Concurrencia por versión con aviso | ✅ | Banner de conflicto ante un 409 (N) |
| RN-15 Permisos sensibles en lectura, escritura, exportación y API | ✅ | Lectura, exportación y API (Q); la escritura en el alta de equipos estaba abierta y se corrigió (§0, defecto 3) |

---

## 5. Brechas priorizadas

| Prio. | Brecha | Opción | Esfuerzo estimado |
|---|---|---|---|
| P1 | Cargar el **catálogo oficial de unidades** (unicódigos, jerarquía, tipología) | ORG-01 | Bajo en código; depende de que el MSP entregue el catálogo |
| P2 | Consultas y exportación de **evaluaciones, LAN y enlaces** (consolidado tipo Excel) | CON-01 / REP-01 | Medio |
| P2 | **Selector en cascada** DP → OT → unidad; mostrar y editar la **tipología** | ORG-01 | Bajo–medio |
| P2 | Filtro de unidad en INI-01 | INI-01 | Bajo |
| P2 | **RN-05** publicación sin aprobación configurable (pendiente 1.1) | REV | Medio |
| P2 | Permisos **por campo** (si el MSP lo confirma) | ADM-02 | Medio–alto |
| P2 | SMTP institucional, HTTPS y Keycloak en modo producción | Seguridad | Despliegue |
| P3 | Búsqueda por unidad en REV-01; filtro por tipo en ADM-03 | REV-01 / ADM-03 | Bajo |
| P3 | Integrar en SGIT la contraseña actual y el cierre de otras sesiones al cambiar la contraseña (hoy lo resuelve Keycloak) | SEG-03 | Bajo |
| P3 | Mensaje del pendiente de Firewall; texto del acceso rápido para Consulta | INV-00 / INI-01 | Bajo |
| P3 | Errores asociados a cada campo (accesibilidad) | Transversal | Bajo–medio |
| P3 | Volcar los eventos de login de Keycloak a AUD-01 | AUD-01 | Medio |
| — | Apps **Android e iOS** | Todas las «-M» | Alto (proyecto aparte; la API ya sirve) |

## 6. Puntos a confirmar con el MSP
1. Si un contexto de registros sin elementos exige declarar «No aplica» (interpretación actual de RN-07).
2. Si el sistema operativo del servidor (Z) es de selección múltiple.
3. El catálogo de estados propio de la LAN.
4. La identificación de servidores virtuales.
5. La matriz de permisos por defecto y si se requieren permisos por campo.
6. La matriz de contextos por tipo de dependencia.
7. La aprobación configurable (RN-05) y quién recibe los traslados.
8. La política institucional de contraseñas y el canal de correo.
9. La identidad visual oficial (también para el tema de Keycloak).
