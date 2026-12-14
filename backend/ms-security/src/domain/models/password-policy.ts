/** Política de contraseña propuesta (PDF §04, pendiente de política institucional). */
export const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

export const isStrongPassword = (password: string) => PASSWORD_POLICY.test(password ?? '');
