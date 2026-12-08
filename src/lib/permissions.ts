import type { Role } from './types';

export type Permission =
  | 'publish'
  | 'manageTeam'
  | 'manageSettings'
  | 'viewAudit'
  | 'deletePayments'
  | 'assignAgents'
  | 'seeAll'
  | 'write';

const matrix: Record<Role, Permission[]> = {
  admin: ['publish', 'manageTeam', 'manageSettings', 'viewAudit', 'deletePayments', 'assignAgents', 'seeAll', 'write'],
  manager: ['publish', 'deletePayments', 'assignAgents', 'seeAll', 'write'],
  agent: ['write'],
  accountant: ['deletePayments', 'seeAll'],
  viewer: ['seeAll'],
};

export function can(role: Role | null | undefined, permission: Permission) {
  if (!role) return false;
  return matrix[role]?.includes(permission) ?? false;
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  manager: 'Manager',
  agent: 'Agent',
  accountant: 'Accountant',
  viewer: 'Viewer',
};
