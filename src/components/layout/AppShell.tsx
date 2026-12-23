'use client';

import { LogOut, Menu } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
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
import { authClient } from '@/lib/auth-client';
import { LiveIndicator } from '@/components/live/live-indicator';
import { ThemeToggle } from '@/components/theme/theme-toggle';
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
      <Link
         href='/'
         className={cn('flex items-center gap-2.5 font-semibold text-sidebar-foreground', className)}
      >
         <Image src='/logo-white.svg' alt='' width={28} height={28} className='size-7' priority />
         <span className='font-display text-lg tracking-tight'>Log Monitor</span>
      </Link>
   );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
   const pathname = usePathname();
   return (
      <nav className='flex flex-col gap-1 px-3'>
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
                     'relative flex h-11 items-center gap-3 rounded-md px-3 text-[0.95rem] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-highlight',
                     active
                        ? 'bg-sidebar-accent font-semibold text-sidebar-foreground'
                        : 'font-medium text-sidebar-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                  )}
               >
                  {/* Terracotta marker on the active row, like a flag on the map. */}
                  <span
                     aria-hidden
                     className={cn(
                        'absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-sidebar-primary transition-opacity',
                        active ? 'opacity-100' : 'opacity-0',
                     )}
                  />
                  <Icon
                     className={cn('size-[17px] shrink-0', active ? 'text-sidebar-primary' : 'opacity-90')}
                  />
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
                  className='h-10 gap-2.5 rounded-full pr-3 pl-1 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
               />
            }
            aria-label='Open user menu'
         >
            <Avatar className='h-8 w-8'>
               <AvatarFallback className='bg-sidebar-primary text-xs font-semibold text-white'>
                  {initials(user.name)}
               </AvatarFallback>
            </Avatar>
            <span className='hidden text-sm font-medium sm:inline'>{user.name}</span>
         </DropdownMenuTrigger>
         <DropdownMenuContent align='end' className='min-w-56'>
            <DropdownMenuLabel>
               <p className='text-sm font-semibold'>{user.name}</p>
               <p className='truncate text-xs font-normal text-muted-foreground'>{user.email}</p>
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
         <header className='sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground'>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
               <SheetTrigger
                  render={
                     <Button
                        variant='ghost'
                        size='icon'
                        className='shrink-0 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground md:hidden'
                     />
                  }
                  aria-label='Open navigation menu'
               >
                  <Menu className='size-5' />
               </SheetTrigger>
               <SheetContent
                  side='left'
                  className='flex w-72 flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground'
               >
                  <SheetTitle className='sr-only'>Navigation</SheetTitle>
                  <div className='flex h-14 items-center border-b border-sidebar-border px-5'>
                     <Brand />
                  </div>
                  <p className='eyebrow px-6 pt-6 pb-3 text-sidebar-muted-foreground'>Navigate</p>
                  <NavLinks onNavigate={() => setMobileOpen(false)} />
               </SheetContent>
            </Sheet>
            <Brand className='md:ml-2' />
            <div className='ml-auto flex items-center gap-3'>
               <LiveIndicator tone='chrome' className='hidden sm:inline-flex' />
               <ThemeToggle tone='chrome' />
               <UserMenu user={user} />
            </div>
         </header>
         <div className='flex min-h-0 flex-1'>
            <aside className='hidden w-60 shrink-0 overflow-y-auto border-r border-sidebar-border bg-sidebar md:block'>
               <p className='eyebrow px-6 pt-8 pb-3 text-sidebar-muted-foreground'>Navigate</p>
               <NavLinks />
            </aside>
            <main className='min-w-0 flex-1 overflow-y-auto'>
               <div className='mx-auto max-w-[1536px] p-4 md:p-6 lg:p-8'>{children}</div>
            </main>
         </div>
      </div>
   );
}
