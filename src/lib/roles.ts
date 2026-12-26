export const roles = [
  "SUPER_ADMIN",
  "PLATFORM_ADMIN",
  "SALES",
  "SUPPORT",
] as const;
export type PlatformRole = (typeof roles)[number];
export const roleLabels: Record<PlatformRole, string> = {
  SUPER_ADMIN: "Super admin",
  PLATFORM_ADMIN: "Platform admin",
  SALES: "Sales",
  SUPPORT: "Support",
};
export const isStaff = (role: unknown): role is PlatformRole =>
  roles.includes(role as PlatformRole);
export const isAdmin = (role: PlatformRole | null | undefined) =>
  role === "SUPER_ADMIN" || role === "PLATFORM_ADMIN";
export const canCreateOrganization = (role: PlatformRole | null | undefined) =>
  isAdmin(role) || role === "SALES";
export const canReadMembers = (role: PlatformRole | null | undefined) =>
  isAdmin(role) || role === "SUPPORT";
export const canReadTeam = isAdmin;
