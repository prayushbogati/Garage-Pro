'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RoleBadge } from './role-badge';

export interface UserMenuProps {
  user: {
    fullName: string;
    email: string;
    role: string;
  };
  onSignOut: () => void;
}

function roleForBadge(role: string): 'CUSTOMER' | 'MECHANIC' | 'ADMIN' {
  return role === 'ADMIN' || role === 'MECHANIC' ? role : 'CUSTOMER';
}

export function UserMenu({ user, onSignOut }: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-2 rounded-full py-0 pl-1 pr-3"
        >
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-danger-soft text-xs font-semibold text-primary">
              {user.fullName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="hidden sm:block">{user.fullName}</span>
          <RoleBadge role={roleForBadge(user.role)} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem className="flex-col items-start gap-0.5">
          <span className="text-sm font-semibold text-foreground">{user.fullName}</span>
          <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSignOut}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
