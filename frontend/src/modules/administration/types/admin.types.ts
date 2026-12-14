import type { ProfileCode } from '@/shared/domain/permissions';

export interface Profile {
  id: string;
  code: ProfileCode;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface UserRow {
  id: string;
  username: string;
  fullName: string;
  email: string;
  active: boolean;
  profile: { id: string; code: ProfileCode; name: string };
  lastLoginAt: string | null;
  /** Tiene cuenta vinculada en Keycloak. */
  identityLinked: boolean;
  createdAt: string;
}

export interface UserInput {
  username: string;
  fullName: string;
  email: string;
  profileId: string;
  active?: boolean;
  password?: string;
}
