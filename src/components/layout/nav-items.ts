import { Bell, LayoutDashboard, type LucideIcon, Router, Server, Users } from 'lucide-react';

export type NavItem = {
   href: string;
   label: string;
   icon: LucideIcon;
   /** Path prefix used to decide if the item is active (defaults to `href`). */
   match?: string;
};

export const NAV_ITEMS: readonly NavItem[] = [
   { href: '/', label: 'Dashboard', icon: LayoutDashboard },
   { href: '/devices', label: 'Devices', icon: Server },
   { href: '/pon', label: 'PON ports', icon: Router },
   { href: '/customer-status', label: 'Customer status', icon: Users },
   { href: '/alarm', label: 'Alarms', icon: Bell },
];

export function isNavItemActive(item: NavItem, pathname: string) {
   const base = item.match ?? item.href;
   if (base === '/') return pathname === '/';
   return pathname === base || pathname.startsWith(`${base}/`);
}
