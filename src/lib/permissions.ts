import type { Role } from './types';

export type Permission =
  | 'viewSystemHealth'
  | 'publish'
  | 'manageTeam'
  | 'manageSettings'
  | 'manageSamples'
  | 'viewAudit'
  | 'recordPayments'
  | 'confirmPayments'
  | 'assignAgents'
  | 'seeAll'
  | 'write'
  | 'updateOperations'
  | 'viewListings'
  | 'viewEnquiries'
  | 'viewClients'
  | 'viewViewings'
  | 'viewReservations'
  | 'viewPayments'
  | 'viewAlerts'
  | 'viewReports';

/**
 * Mirrors the server checks in api/helpers.js (requireWrite, requirePaymentWrite, requirePaymentConfirm,
 * requireManager, requireAdmin, requireDev) and each handler's requireRoles list. Keep them in sync.
 * confirmPayments = confirm pending payments to received and void payments (dev, admin, manager, accountant).
 */
const ALL_ADMIN_PERMISSIONS: Permission[] = [
  'publish',
  'manageTeam',
  'manageSettings',
  'manageSamples',
  'viewAudit',
  'recordPayments',
  'confirmPayments',
  'assignAgents',
  'seeAll',
  'write',
  'updateOperations',
  'viewListings',
  'viewEnquiries',
  'viewClients',
  'viewViewings',
  'viewReservations',
  'viewPayments',
  'viewAlerts',
  'viewReports',
];

const matrix: Record<Role, Permission[]> = {
  dev: ['viewSystemHealth', ...ALL_ADMIN_PERMISSIONS],
  admin: ALL_ADMIN_PERMISSIONS,
  manager: [
    'publish',
    'manageSettings',
    'viewAudit',
    'recordPayments',
    'confirmPayments',
    'assignAgents',
    'seeAll',
    'write',
    'updateOperations',
    'viewListings',
    'viewEnquiries',
    'viewClients',
    'viewViewings',
    'viewReservations',
    'viewPayments',
    'viewAlerts',
    'viewReports',
  ],
  agent: [
    'recordPayments',
    'write',
    'viewListings',
    'viewEnquiries',
    'viewClients',
    'viewViewings',
    'viewReservations',
    'viewPayments',
    'viewAlerts',
    'viewReports',
  ],
  accountant: [
    'recordPayments',
    'confirmPayments',
    'seeAll',
    'viewClients',
    'viewReservations',
    'viewPayments',
    'viewReports',
  ],
  caretaker: [
    'seeAll',
    'updateOperations',
    'viewListings',
    'viewViewings',
    'viewAlerts',
  ],
  viewer: [
    'seeAll',
    'viewListings',
    'viewClients',
    'viewReservations',
    'viewPayments',
    'viewReports',
  ],
};

export function can(role: Role | null | undefined, permission: Permission) {
  if (!role) return false;
  return matrix[role]?.includes(permission) ?? false;
}

export const ROLE_LABEL: Record<Role, string> = {
  dev: 'Dev & Maintenance',
  admin: 'Admin',
  manager: 'Manager',
  agent: 'Agent',
  accountant: 'Accountant',
  caretaker: 'Caretaker',
  viewer: 'Viewer',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  dev: 'Owner & root engineering access: system health diagnostics, Resend email setup, adding Admins and full system oversight.',
  admin: 'Company Administrator: adds Managers, Agents and operational staff, manages approvals, sales, payments, settings and backups.',
  manager: 'Operations oversight: approvals, all listings, clients, sales, payments, reports, settings and audit log.',
  agent: 'Own scope only: manages own listings, enquiries, clients, viewings, sales and payment logging.',
  accountant: 'Finance & reconciliation: all payments, invoices/balances, financial reports and read-only client/sales context.',
  caretaker: 'Property & fleet care: upkeep/maintenance status, mileage & service dates, viewing schedules and alerts (no financials).',
  viewer: 'Read-only access across overview, listings, clients, reservations, payments and reports.',
};
