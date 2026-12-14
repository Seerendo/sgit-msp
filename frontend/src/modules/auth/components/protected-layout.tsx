'use client';

import type { ReactNode } from 'react';

import { AppShell } from '@/shared/components/layout/app-shell';
import { NAVIGATION } from '@/shared/config/navigation';

import { SessionProvider, useSession } from '../context/session-context';
import { PROFILE_LABEL } from '../types/auth.types';

function Shell({ children }: { children: ReactNode }) {
  const { user, can, logout, changePassword } = useSession();
  const navigation = NAVIGATION.filter((item) => can(item.permission));
  return (
    <AppShell navigation={navigation} userName={user.fullName} profileName={PROFILE_LABEL[user.profile] ?? user.profile} onLogout={logout} onChangePassword={changePassword}>
      {children}
    </AppShell>
  );
}

export function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}
