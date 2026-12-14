import { Suspense } from 'react';

export default function PublicoLayout({ children }: LayoutProps<'/'>) {
  return <Suspense>{children}</Suspense>;
}
