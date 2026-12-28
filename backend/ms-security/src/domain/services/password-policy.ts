// Política de contraseña propuesta (PDF §04, pendiente de política institucional). Keycloak aplica la vigente
const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

// Fuerte y sin contener el nombre de usuario
export function satisfiesPasswordPolicy(password: string, username?: string): boolean {
    const containsUser = !!username && password.toLowerCase().includes(username.toLowerCase());
    return PASSWORD_POLICY.test(password) && !containsUser;
}
