export interface Profile {
    id: string;
    code: string;
    name: string;
    description: string | null;
    // Claves "MODULO:accion" concedidas, en orden alfabético
    permissions: string[];
}
