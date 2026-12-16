import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://sello.jjorda.com'),
  title: 'Sello — Tableros Kanban Local-First',
  description: 'Gestor de tableros Kanban 100 % local-first en el navegador. Sin registro ni costes de servidor.',
  openGraph: {
    title: 'Sello — Tableros Kanban Local-First',
    description: 'Gestor de tableros Kanban 100 % local-first en el navegador.',
    url: 'https://sello.jjorda.com',
    siteName: 'Sello',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}