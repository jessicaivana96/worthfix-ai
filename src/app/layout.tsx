import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WorthFix AI',
  description:
    'Get an instant repair-vs-replace verdict backed by predictive hardware economics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
