'use client';

import { LogOut, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { LogoMark } from '@/components/brand/logo-mark';
import { LiveIndicator } from '@/components/live/live-indicator';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuLabel,
   DropdownMenuSeparator,
   DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { authClient } from '@/lib/auth-client';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import { isNavItemActive, NAV_ITEMS } from './nav-items';

export type ShellUser = {
   name: string;
   email: string;
   role: string;
};

function Brand({ className }: { className?: string }) {
   return (
      <Link href='/' className={cn('flex items-center gap-2.5 text-sidebar-foreground', className)}>
         <LogoMark className='size-7' />
         <span className='text-[0.95rem] font-semibold tracking-tight'>
            Log Monitor
            <span className='ml-2 font-mono text-[0.65rem] font-medium tracking-widest text-sidebar-muted-foreground uppercase'>
               NOC
            </span>
         </span>
      </Link>
   );
}

/** Desktop: a slim icon rail; labels appear as tooltips. */
function NavRail() {
   const pathname = usePathname();
   return (
      <nav className='flex flex-col items-center gap-1.5 py-4' aria-label='Main'>
         {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item, pathname);
            const Icon = item.icon;
            return (
               <Tooltip key={item.href}>
                  <TooltipTrigger
                     render={
                        <Link
                           href={item.href}
                           aria-label={item.label}
                           aria-current={active ? 'page' : undefined}
                           className={cn(
                              'relative flex size-10 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-primary',
                              active
                                 ? 'bg-sidebar-accent text-sidebar-primary'
                                 : 'text-sidebar-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground',
                           )}
                        />
                     }
                  >
                     <span
                        aria-hidden
                        className={cn(
                           'absolute inset-y-2 -left-3 w-[3px] rounded-r-full bg-sidebar-primary transition-opacity',
                           active ? 'opacity-100' : 'opacity-0',
                        )}
                     />
                     <Icon className='size-[18px]' />
                  </TooltipTrigger>
                  <TooltipContent side='right'>{item.label}</TooltipContent>
               </Tooltip>
            );
         })}
      </nav>
   );
}

/** Mobile drawer: the same items with labels. */
function NavList({ onNavigate }: { onNavigate: () => void }) {
   const pathname = usePathname();
   return (
      <nav className='flex flex-col gap-1 px-3' aria-label='Main'>
         {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item, pathname);
            const Icon = item.icon;
            return (
               <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                     'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
                     active
                        ? 'bg-sidebar-accent font-medium text-sidebar-primary'
                        : 'text-sidebar-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground',
                  )}
               >
                  <Icon className='size-4' />
                  {item.label}
               </Link>
            );
         })}
      </nav>
   );
}

function UserMenu({ user }: { user: ShellUser }) {
   const router = useRouter();

   async function handleSignOut() {
      const { error } = await authClient.signOut();
      if (error) {
         toast.error(error.message ?? 'Could not sign out');
         return;
      }
      router.push('/sign-in');
      router.refresh();
   }

   return (
      <DropdownMenu>
         <DropdownMenuTrigger
            render={
               <Button
                  variant='ghost'
                  className='h-9 gap-2 rounded-lg pr-2.5 pl-1 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
               />
            }
            aria-label='Open user menu'
         >
            <Avatar className='size-7 rounded-md'>
               <AvatarFallback className='rounded-md bg-sidebar-accent font-mono text-[0.7rem] font-semibold text-sidebar-primary'>
                  {initials(user.name)}
               </AvatarFallback>
            </Avatar>
            <span className='hidden text-sm sm:inline'>{user.name}</span>
         </DropdownMenuTrigger>
         <DropdownMenuContent align='end' className='min-w-56'>
            <DropdownMenuLabel>
               <p className='text-sm font-semibold'>{user.name}</p>
               <p className='truncate font-mono text-xs font-normal text-muted-foreground'>{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onClick={() => void handleSignOut()}>
               <LogOut className='h-4 w-4' />
               Sign out
            </DropdownMenuItem>
         </DropdownMenuContent>
      </DropdownMenu>
   );
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
   const [mobileOpen, setMobileOpen] = useState(false);

   return (
      <div className='flex h-screen flex-col overflow-hidden'>
         <header className='sticky top-0 z-40 flex h-12 shrink-0 items-center gap-3 border-b border-sidebar-border bg-sidebar px-3 text-sidebar-foreground md:px-4'>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
               <SheetTrigger
                  render={
                     <Button
                        variant='ghost'
                        size='icon-sm'
                        className='shrink-0 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground md:hidden'
                     />
                  }
                  aria-label='Open navigation menu'
               >
                  <Menu className='size-5' />
               </SheetTrigger>
               <SheetContent
                  side='left'
                  className='flex w-64 flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground'
               >
                  <SheetTitle className='sr-only'>Navigation</SheetTitle>
                  <div className='flex h-12 items-center border-b border-sidebar-border px-4'>
                     <Brand />
                  </div>
                  <p className='eyebrow px-6 pt-5 pb-2 text-sidebar-muted-foreground'>Navigate</p>
                  <NavList onNavigate={() => setMobileOpen(false)} />
               </SheetContent>
            </Sheet>
            <Brand />
            <div className='ml-auto flex items-center gap-2'>
               <LiveIndicator tone='chrome' className='hidden sm:inline-flex' />
               <ThemeToggle tone='chrome' />
               <UserMenu user={user} />
            </div>
         </header>
         <div className='flex min-h-0 flex-1'>
            <aside className='hidden w-16 shrink-0 overflow-y-auto border-r border-sidebar-border bg-sidebar md:block'>
               <NavRail />
            </aside>
            <main className='console-grid min-w-0 flex-1 overflow-y-auto'>
               <div className='mx-auto max-w-[1680px] p-3 md:p-5'>{children}</div>
            </main>
         </div>
      </div>
   );
}
