/** Translation keys for the platform roles of ADR 9 (nexorarent-api); an unknown key is shown as it is. */
export const platformRoleLabels = {
  platform_owner: 'platformRoleOwner',
  platform_security: 'platformRoleSecurity',
  platform_sre: 'platformRoleSre',
  platform_billing: 'platformRoleBilling',
  platform_support: 'platformRoleSupport',
  platform_sales: 'platformRoleSales',
  platform_auditor: 'platformRoleAuditor',
} as const;

export const platformRoleLabelKey = (roleKey: string) =>
  roleKey in platformRoleLabels ? platformRoleLabels[roleKey as keyof typeof platformRoleLabels] : null;
