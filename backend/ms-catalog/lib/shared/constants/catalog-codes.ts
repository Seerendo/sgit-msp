/** Catálogos: institucionales (solo administrador, RN-12) y tecnológicos (editables con auditoría). */
export enum CatalogKind {
    INSTITUCIONAL = 'INSTITUCIONAL',
    TECNOLOGICO = 'TECNOLOGICO',
}

enum CatalogCode {
    OWNER = 'OWNER',
    EQUIPMENT_STATUS = 'EQUIPMENT_STATUS',
    SERVER_TYPE = 'SERVER_TYPE',
    BRAND = 'BRAND',
    MODEL = 'MODEL',
    CPU = 'CPU',
    STORAGE_UNIT = 'STORAGE_UNIT',
    OPERATING_SYSTEM = 'OPERATING_SYSTEM',
    SERVER_SERVICE = 'SERVER_SERVICE',
    NETWORK_FUNCTION = 'NETWORK_FUNCTION',
    DEVICE_TYPE = 'DEVICE_TYPE',
    CAPACITY_UNIT = 'CAPACITY_UNIT',
    CABLE_CATEGORY = 'CABLE_CATEGORY',
    FIREWALL_TYPE = 'FIREWALL_TYPE',
    VPN_PROTOCOL = 'VPN_PROTOCOL',
    LICENSE_STATUS = 'LICENSE_STATUS',
    END_USER_EQUIPMENT_TYPE = 'END_USER_EQUIPMENT_TYPE',
    ISP_PROVIDER = 'ISP_PROVIDER',
    LINK_TYPE = 'LINK_TYPE',
    LINK_PURPOSE = 'LINK_PURPOSE',
    SPEED_UNIT = 'SPEED_UNIT',
    SERVICE_STATUS = 'SERVICE_STATUS',
    TRANSFER_REASON = 'TRANSFER_REASON',
    HEALTH_FACILITY_TYPOLOGY = 'HEALTH_FACILITY_TYPOLOGY',
}

export interface CatalogSeed {
    code: CatalogCode;
    name: string;
    kind: CatalogKind;
    parentCatalog?: CatalogCode;
    items: string[];
}

const I = CatalogKind.INSTITUCIONAL;
const T = CatalogKind.TECNOLOGICO;
const STATUS = ['Bueno', 'Malo', 'Obsoleto', 'Para baja', 'Dado de baja'];

/** Valores iniciales tomados de las fichas de especificación del PDF (no son datos institucionales). */
export const CATALOG_SEEDS: CatalogSeed[] = [
    { code: CatalogCode.OWNER, name: 'Propietario', kind: I, items: ['MSP', 'CNT', 'Otro'] },
    { code: CatalogCode.EQUIPMENT_STATUS, name: 'Estado del equipo', kind: I, items: STATUS },
    { code: CatalogCode.SERVER_TYPE, name: 'Tipo de servidor', kind: I, items: ['Físico', 'Virtual'] },
    { code: CatalogCode.BRAND, name: 'Marca', kind: T, items: [] },
    { code: CatalogCode.MODEL, name: 'Modelo', kind: T, parentCatalog: CatalogCode.BRAND, items: [] },
    { code: CatalogCode.CPU, name: 'Procesador', kind: T, items: [] },
    { code: CatalogCode.STORAGE_UNIT, name: 'Unidad de almacenamiento', kind: I, items: ['GB', 'TB'] },
    { code: CatalogCode.OPERATING_SYSTEM, name: 'Sistema operativo', kind: T, items: [] },
    { code: CatalogCode.SERVER_SERVICE, name: 'Servicios / aplicaciones', kind: T, items: [] },
    { code: CatalogCode.NETWORK_FUNCTION, name: 'Función de red', kind: I, items: ['Core', 'Distribución', 'Acceso', 'WiFi'] },
    {
        code: CatalogCode.DEVICE_TYPE,
        name: 'Tipo de dispositivo de red',
        kind: I,
        items: ['Switch', 'Router', 'Punto de acceso', 'Otro dentro de red'],
    },
    { code: CatalogCode.CAPACITY_UNIT, name: 'Unidad de capacidad', kind: I, items: ['Mbps', 'Gbps', 'Puertos', 'Otra'] },
    { code: CatalogCode.CABLE_CATEGORY, name: 'Categoría de cableado', kind: I, items: ['Cat 5e', 'Cat 6', 'Cat 6A', 'Otra'] },
    { code: CatalogCode.FIREWALL_TYPE, name: 'Tipo de firewall', kind: I, items: ['Físico', 'Virtual', 'Otro'] },
    { code: CatalogCode.VPN_PROTOCOL, name: 'Protocolo VPN', kind: I, items: ['IPsec', 'SSL/TLS', 'Otros'] },
    {
        code: CatalogCode.LICENSE_STATUS,
        name: 'Estado de licencia / soporte',
        kind: I,
        items: ['Vigente', 'Vencida', 'No aplica', 'Sin información'],
    },
    { code: CatalogCode.END_USER_EQUIPMENT_TYPE, name: 'Tipo de equipo de usuario final', kind: I, items: ['Escritorio', 'Portátil'] },
    { code: CatalogCode.ISP_PROVIDER, name: 'Proveedor de Internet', kind: I, items: ['CNT'] },
    { code: CatalogCode.LINK_TYPE, name: 'Tipo de enlace', kind: I, items: ['Fibra óptica', 'Radioenlace', 'Cobre', 'Otro'] },
    { code: CatalogCode.LINK_PURPOSE, name: 'Finalidad del enlace', kind: I, items: ['Principal', 'Respaldo', 'Otra'] },
    { code: CatalogCode.SPEED_UNIT, name: 'Unidad de velocidad', kind: I, items: ['Mbps', 'Gbps'] },
    { code: CatalogCode.SERVICE_STATUS, name: 'Estado del servicio', kind: I, items: ['Activo', 'Inactivo'] },
    { code: CatalogCode.TRANSFER_REASON, name: 'Motivo de traslado', kind: I, items: ['Reasignación', 'Mantenimiento', 'Préstamo', 'Otro'] },
    {
        code: CatalogCode.HEALTH_FACILITY_TYPOLOGY,
        name: 'Tipología de establecimiento',
        kind: I,
        items: [
            'Puesto de salud',
            'Centro de salud tipo A',
            'Centro de salud tipo B',
            'Centro de salud tipo C',
            'Hospital básico',
            'Hospital general',
        ],
    },
];
