"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "antd";

const items = [
  { key: "/", label: <Link href="/">Firmy</Link> },
  { key: "/revize", label: <Link href="/revize">K revizi</Link> },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/prihlaseni") return <>{children}</>;
  const active = path.startsWith("/revize") ? "/revize" : "/";
  return (
    <>
      <header className="app-header">
        <Link href="/" className="app-brand">Závěrky</Link>
        <Menu mode="horizontal" selectedKeys={[active]} items={items} className="app-menu" />
      </header>
      <main className="app-content">{children}</main>
    </>
  );
}
