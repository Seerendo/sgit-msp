import { CatalogCode } from './catalog-codes';
import { EvaluationAnswer } from './inventory-status';

/** Los ocho contextos aprobados (PDF §01, fichas INV-01 … INV-08). */
export enum InventoryContext {
    INFRAESTRUCTURA_FISICA = 'INFRAESTRUCTURA_FISICA',
    ENERGIA_ELECTRICA = 'ENERGIA_ELECTRICA',
    SERVIDORES = 'SERVIDORES',
    EQUIPOS_RED = 'EQUIPOS_RED',
    RED_LAN = 'RED_LAN',
    FIREWALL = 'FIREWALL',
    EQUIPOS_USUARIO_FINAL = 'EQUIPOS_USUARIO_FINAL',
    SERVICIOS_INTERNET = 'SERVICIOS_INTERNET',
}

/** internet-link: identificación de un enlace registrado en Servicios de Internet (INV-08) de la misma versión. */
type FieldType = 'answer' | 'text' | 'textarea' | 'number' | 'integer' | 'date' | 'catalog' | 'catalog-multi' | 'ip' | 'internet-link';

/** Oblig.: yes = obligatorio al enviar; no = opcional; cond = según dependencia. */
type Requirement = 'yes' | 'no' | 'cond';

interface FieldCondition {
    /** Campo (o pregunta) del que depende. */
    field: string;
    /** Valores que habilitan/obligan este campo. */
    in?: string[];
    /** true: obligatorio cuando el campo de referencia tiene valor. */
    filled?: boolean;
}

export interface FieldSpec {
    key: string;
    label: string;
    type: FieldType;
    required: Requirement;
    excelColumn?: string;
    catalog?: CatalogCode;
    /** Catálogo filtrado por otro campo (ej.: Modelo filtrado por Marca). */
    filterBy?: string;
    maxLength?: number;
    /** Mayor que cero / entero no negativo. */
    min?: number;
    exclusiveMin?: boolean;
    /** Campo protegido: requiere permiso sensible para leer/escribir/exportar (RN-15). */
    sensitive?: boolean;
    condition?: FieldCondition;
    /** Código individual del propietario: único por unidad (RN-08). */
    unique?: boolean;
    help?: string;
}

interface QuestionSpec {
    code: string;
    excelColumn: string;
    label: string;
}

type ContextKind = 'evaluation' | 'equipment' | 'evaluation+equipment' | 'evaluation+aggregate' | 'links';

export interface ContextDefinition {
    context: InventoryContext;
    screen: string;
    title: string;
    kind: ContextKind;
    description: string;
    questions: QuestionSpec[];
    /** Campos de cada registro (equipo, agregado LAN o enlace). */
    fields: FieldSpec[];
    /** Para FIREWALL: si la pregunta AO no es SI se oculta el alta de equipos. */
    equipmentEnabledWhen?: { question: string; answer: EvaluationAnswer };
    allowGrouped?: boolean;
}

const OWNER_FIELD: FieldSpec = {
    key: 'ownerId',
    label: 'Propietario',
    type: 'catalog',
    required: 'yes',
    catalog: CatalogCode.OWNER,
};

const CODE_FIELD: FieldSpec = {
    key: 'code',
    label: 'Código de inventario',
    type: 'text',
    required: 'yes',
    maxLength: 80,
    unique: true,
    excelColumn: 'BH',
    help: 'Único por unidad; se conservan ceros a la izquierda.',
};

const statusField = (excelColumn?: string, label = 'Estado'): FieldSpec => ({
    key: 'statusId',
    label,
    type: 'catalog',
    required: 'yes',
    catalog: CatalogCode.EQUIPMENT_STATUS,
    excelColumn,
});

export const INVENTORY_CONTEXTS: ContextDefinition[] = [
    {
        context: InventoryContext.INFRAESTRUCTURA_FISICA,
        screen: 'INV-01',
        title: 'Infraestructura física',
        kind: 'evaluation',
        description: 'Evaluación general por unidad, no por sala. No aplica requiere justificación breve.',
        questions: [
            { code: 'F', excelColumn: 'F', label: '¿Dispone de espacio para equipos de conectividad?' },
            { code: 'G', excelColumn: 'G', label: '¿Dispone de espacio para servidores?' },
            { code: 'H', excelColumn: 'H', label: '¿Existen controles de acceso físico a equipos de conectividad?' },
            { code: 'I', excelColumn: 'I', label: '¿Existen controles de acceso físico a servidores?' },
            { code: 'J', excelColumn: 'J', label: '¿Dispone de espacios en terrazas o ductos para acometidas de cableado estructurado y eléctrico?' },
            { code: 'K', excelColumn: 'K', label: '¿Dispone de climatización que garantice temperatura inferior a 25 °C?' },
            { code: 'L', excelColumn: 'L', label: '¿Están protegidos los equipos interiores contra humedad, polvo y otros agentes nocivos?' },
            { code: 'M', excelColumn: 'M', label: '¿Dispone de rack aéreo o de piso con al menos 6U disponibles?' },
            { code: 'N', excelColumn: 'N', label: '¿Dispone de bandeja en rack para instalar un router?' },
        ],
        fields: [],
    },
    {
        context: InventoryContext.ENERGIA_ELECTRICA,
        screen: 'INV-02',
        title: 'Energía eléctrica',
        kind: 'evaluation',
        description: 'Evaluación general; no se crea un inventario adicional de UPS.',
        questions: [
            { code: 'O', excelColumn: 'O', label: '¿Dispone de puesta a tierra para los puntos eléctricos?' },
            { code: 'P', excelColumn: 'P', label: '¿Dispone de UPS o respaldo eléctrico para equipos de comunicación?' },
            { code: 'Q', excelColumn: 'Q', label: '¿Dispone de una toma regulada y una normal cerca de equipos de comunicación?' },
            { code: 'R', excelColumn: 'R', label: '¿Dispone de al menos dos tomas reguladas cerca de servidores?' },
        ],
        fields: [],
    },
    {
        context: InventoryContext.SERVIDORES,
        screen: 'INV-03',
        title: 'Servidores',
        kind: 'equipment',
        allowGrouped: true,
        description: 'Registro individual o agrupado. Servidores virtuales: identificación técnica individual propuesta.',
        questions: [],
        fields: [
            OWNER_FIELD,
            CODE_FIELD,
            { key: 'serverName', label: 'Nombre del servidor', type: 'text', required: 'yes', maxLength: 100, excelColumn: 'S' },
            { key: 'serverTypeId', label: 'Tipo de servidor', type: 'catalog', required: 'yes', catalog: CatalogCode.SERVER_TYPE, excelColumn: 'T' },
            {
                key: 'brandId',
                label: 'Marca',
                type: 'catalog',
                required: 'cond',
                catalog: CatalogCode.BRAND,
                excelColumn: 'U',
                condition: { field: 'serverTypeId', in: ['Físico'] },
            },
            {
                key: 'modelId',
                label: 'Modelo',
                type: 'catalog',
                required: 'cond',
                catalog: CatalogCode.MODEL,
                filterBy: 'brandId',
                excelColumn: 'V',
                condition: { field: 'serverTypeId', in: ['Físico'] },
            },
            { key: 'cpuId', label: 'CPU', type: 'catalog', required: 'yes', catalog: CatalogCode.CPU, excelColumn: 'W' },
            { key: 'ramGb', label: 'RAM (GB)', type: 'number', required: 'yes', min: 0, exclusiveMin: true, excelColumn: 'X' },
            {
                key: 'storageCapacity',
                label: 'Capacidad de almacenamiento',
                type: 'number',
                required: 'yes',
                min: 0,
                exclusiveMin: true,
                excelColumn: 'Y',
            },
            {
                key: 'storageUnitId',
                label: 'Unidad de almacenamiento',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.STORAGE_UNIT,
                excelColumn: 'Y',
            },
            {
                key: 'operatingSystemId',
                label: 'Sistema operativo',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.OPERATING_SYSTEM,
                excelColumn: 'Z',
            },
            {
                key: 'serviceIds',
                label: 'Servicios / aplicaciones',
                type: 'catalog-multi',
                required: 'no',
                catalog: CatalogCode.SERVER_SERVICE,
                excelColumn: 'AA',
                help: 'No registrar contraseñas.',
            },
            statusField('AB'),
        ],
    },
    {
        context: InventoryContext.EQUIPOS_RED,
        screen: 'INV-04',
        title: 'Equipos de red',
        kind: 'equipment',
        allowGrouped: true,
        description: 'Separar función y tipo de dispositivo; capacidad y unidad se registran juntas.',
        questions: [],
        fields: [
            OWNER_FIELD,
            CODE_FIELD,
            {
                key: 'networkFunctionId',
                label: 'Función de red',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.NETWORK_FUNCTION,
                excelColumn: 'AC',
            },
            {
                key: 'deviceTypeId',
                label: 'Tipo de dispositivo',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.DEVICE_TYPE,
                excelColumn: 'AC',
            },
            { key: 'brandId', label: 'Marca', type: 'catalog', required: 'yes', catalog: CatalogCode.BRAND, excelColumn: 'AD' },
            { key: 'modelId', label: 'Modelo', type: 'catalog', required: 'yes', catalog: CatalogCode.MODEL, filterBy: 'brandId', excelColumn: 'AE' },
            {
                key: 'capacity',
                label: 'Capacidad',
                type: 'number',
                required: 'cond',
                min: 0,
                exclusiveMin: true,
                excelColumn: 'AF',
                condition: { field: 'capacityUnitId', filled: true },
            },
            {
                key: 'capacityUnitId',
                label: 'Unidad de capacidad',
                type: 'catalog',
                required: 'cond',
                catalog: CatalogCode.CAPACITY_UNIT,
                excelColumn: 'AF',
                condition: { field: 'capacity', filled: true },
            },
            { key: 'location', label: 'Ubicación', type: 'text', required: 'yes', maxLength: 150, excelColumn: 'AG' },
            statusField('AH'),
        ],
    },
    {
        context: InventoryContext.RED_LAN,
        screen: 'INV-05',
        title: 'Red interna LAN',
        kind: 'evaluation+aggregate',
        description: 'Registrar cantidades por categoría y estado; los puntos LAN son agregados de infraestructura, no bienes individuales.',
        questions: [
            { code: 'AL', excelColumn: 'AL', label: '¿Dispone de cableado Cat 6 o superior desde comunicaciones hasta puestos de trabajo?' },
            { code: 'AM', excelColumn: 'AM', label: '¿Dispone de switch con al menos cuatro puertos de velocidad 100/1000 Mbps o superior?' },
            { code: 'AN', excelColumn: 'AN', label: '¿Dispone de patch cords para interconectar equipos y puntos de red?' },
        ],
        fields: [
            { key: 'categoryId', label: 'Categoría', type: 'catalog', required: 'yes', catalog: CatalogCode.CABLE_CATEGORY, excelColumn: 'AI' },
            { key: 'points', label: 'Número de puntos', type: 'integer', required: 'yes', min: 0, excelColumn: 'AJ' },
            statusField('AK'),
        ],
    },
    {
        context: InventoryContext.FIREWALL,
        screen: 'INV-06',
        title: 'Firewall',
        kind: 'evaluation+equipment',
        description: 'Si AO = No o No aplica, ocultar alta de firewall; conservar registros históricos. VPN = Sí habilita protocolos.',
        questions: [{ code: 'AO', excelColumn: 'AO', label: '¿Dispone de firewall?' }],
        equipmentEnabledWhen: { question: 'AO', answer: EvaluationAnswer.SI },
        fields: [
            OWNER_FIELD,
            CODE_FIELD,
            { key: 'brandId', label: 'Marca / fabricante', type: 'catalog', required: 'yes', catalog: CatalogCode.BRAND, excelColumn: 'AP' },
            { key: 'modelId', label: 'Modelo', type: 'catalog', required: 'yes', catalog: CatalogCode.MODEL, filterBy: 'brandId', excelColumn: 'AQ' },
            {
                key: 'firewallTypeId',
                label: 'Tipo de firewall',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.FIREWALL_TYPE,
                excelColumn: 'AR',
            },
            { key: 'firmwareVersion', label: 'Versión de firmware / OS', type: 'text', required: 'yes', maxLength: 100, excelColumn: 'AS' },
            { key: 'supportsVpn', label: '¿Soporta VPN?', type: 'answer', required: 'yes', excelColumn: 'AT' },
            {
                key: 'vpnProtocolIds',
                label: 'Protocolos VPN',
                type: 'catalog-multi',
                required: 'cond',
                catalog: CatalogCode.VPN_PROTOCOL,
                excelColumn: 'AU',
                condition: { field: 'supportsVpn', in: [EvaluationAnswer.SI] },
            },
            { key: 'throughputMbps', label: 'Transferencia (Mbps)', type: 'number', required: 'no', min: 0, exclusiveMin: true, excelColumn: 'AV' },
            {
                key: 'internetLinkId',
                label: 'Enlace / ISP',
                type: 'internet-link',
                required: 'no',
                maxLength: 100,
                excelColumn: 'AW',
                help: 'Enlace registrado en Servicios de Internet (INV-08) de esta unidad.',
            },
            {
                key: 'licenseStatusId',
                label: 'Estado de licencia / soporte',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.LICENSE_STATUS,
                excelColumn: 'AX',
            },
            {
                key: 'licenseExpiresAt',
                label: 'Vencimiento de licencia',
                type: 'date',
                required: 'cond',
                excelColumn: 'AY',
                condition: { field: 'licenseStatusId', in: ['Vigente', 'Vencida'] },
            },
            { key: 'publicIp', label: 'IP pública / publicación', type: 'text', required: 'no', maxLength: 255, excelColumn: 'AZ', sensitive: true },
            {
                key: 'technicalOwner',
                label: 'Responsable técnico TIC',
                type: 'text',
                required: 'no',
                maxLength: 150,
                excelColumn: 'BA',
                sensitive: true,
            },
            { key: 'contact', label: 'Contacto', type: 'text', required: 'no', maxLength: 150, excelColumn: 'BB', sensitive: true },
            { key: 'notes', label: 'Observaciones', type: 'textarea', required: 'no', excelColumn: 'BC', help: 'No incluir secretos.' },
            statusField(undefined, 'Estado del equipo'),
        ],
    },
    {
        context: InventoryContext.EQUIPOS_USUARIO_FINAL,
        screen: 'INV-07',
        title: 'Equipos de usuario final',
        kind: 'equipment',
        allowGrouped: true,
        description: 'En registro agrupado, capturar código y número de serie por cada unidad; las características comunes se replican.',
        questions: [],
        fields: [
            OWNER_FIELD,
            CODE_FIELD,
            {
                key: 'equipmentTypeId',
                label: 'Tipo de equipo',
                type: 'catalog',
                required: 'yes',
                catalog: CatalogCode.END_USER_EQUIPMENT_TYPE,
                excelColumn: 'BD',
            },
            { key: 'brandId', label: 'Marca', type: 'catalog', required: 'yes', catalog: CatalogCode.BRAND, excelColumn: 'BE' },
            { key: 'modelId', label: 'Modelo', type: 'catalog', required: 'yes', catalog: CatalogCode.MODEL, filterBy: 'brandId', excelColumn: 'BF' },
            {
                key: 'serialNumber',
                label: 'Número de serie',
                type: 'text',
                required: 'cond',
                maxLength: 100,
                excelColumn: 'BG',
                help: 'Individual por equipo cuando exista.',
            },
            { key: 'cpuId', label: 'Procesador', type: 'catalog', required: 'yes', catalog: CatalogCode.CPU, excelColumn: 'BI' },
            { key: 'diskCapacity', label: 'Capacidad de disco', type: 'number', required: 'yes', min: 0, exclusiveMin: true, excelColumn: 'BJ' },
            { key: 'diskUnitId', label: 'Unidad de disco', type: 'catalog', required: 'yes', catalog: CatalogCode.STORAGE_UNIT, excelColumn: 'BJ' },
            { key: 'ramGb', label: 'RAM (GB)', type: 'number', required: 'yes', min: 0, exclusiveMin: true, excelColumn: 'BK' },
            statusField('BL'),
        ],
    },
    {
        context: InventoryContext.SERVICIOS_INTERNET,
        screen: 'INV-08',
        title: 'Servicios de Internet',
        kind: 'links',
        description: 'Permite varios enlaces por unidad. AW y AZ se conservan vinculados al firewall cuando corresponda.',
        questions: [],
        fields: [
            { key: 'providerId', label: 'Proveedor', type: 'catalog', required: 'yes', catalog: CatalogCode.ISP_PROVIDER, excelColumn: 'AW' },
            { key: 'linkIdentifier', label: 'Identificación del enlace', type: 'text', required: 'yes', maxLength: 100, unique: true },
            { key: 'linkTypeId', label: 'Tipo de enlace', type: 'catalog', required: 'yes', catalog: CatalogCode.LINK_TYPE },
            { key: 'purposeId', label: 'Finalidad', type: 'catalog', required: 'yes', catalog: CatalogCode.LINK_PURPOSE },
            { key: 'downloadSpeed', label: 'Descarga contratada', type: 'number', required: 'yes', min: 0, exclusiveMin: true },
            { key: 'uploadSpeed', label: 'Subida contratada', type: 'number', required: 'yes', min: 0, exclusiveMin: true },
            { key: 'speedUnitId', label: 'Unidad de velocidad', type: 'catalog', required: 'yes', catalog: CatalogCode.SPEED_UNIT },
            { key: 'publicIp', label: 'IP pública', type: 'ip', required: 'no', maxLength: 45, excelColumn: 'AZ', sensitive: true },
            { key: 'serviceStatusId', label: 'Estado del servicio', type: 'catalog', required: 'yes', catalog: CatalogCode.SERVICE_STATUS },
            { key: 'notes', label: 'Observaciones', type: 'textarea', required: 'no' },
        ],
    },
];

const DEFINITIONS = new Map(INVENTORY_CONTEXTS.map((definition) => [definition.context, definition]));

// Hay una definición por cada contexto del enum: la búsqueda nunca falla
export const getContextDefinition = (context: InventoryContext): ContextDefinition => DEFINITIONS.get(context)!;

// Campos protegidos de cada contexto (RN-15)
export const SENSITIVE_FIELDS = Object.fromEntries(
    INVENTORY_CONTEXTS.map((definition) => [definition.context, definition.fields.filter((field) => field.sensitive).map((field) => field.key)]),
) as Record<InventoryContext, string[]>;

// ¿Se registran equipos individuales (con código de inventario) en este contexto?
export const hasEquipmentCode = (definition: ContextDefinition): boolean => definition.fields.some((field) => field.key === 'code');
