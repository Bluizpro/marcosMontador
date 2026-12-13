import type { Metadata } from 'next';

// admin/page.tsx é 'use client', então não pode exportar `metadata` diretamente.
// Este layout (Server Component) resolve isso para a rota /admin sem alterar nada visualmente.
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
