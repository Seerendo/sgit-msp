import { SetMetadata } from '@nestjs/common';

import { PermissionKey } from '../constants/permissions';

export const PERMISSIONS_KEY = 'requiredPermissions';
/** Requiere TODOS los permisos indicados (denegar por defecto). */
export const RequirePermissions = (...permissions: PermissionKey[]) => SetMetadata(PERMISSIONS_KEY, permissions);
