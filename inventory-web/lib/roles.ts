import type { UserRole } from "@/types/database";

export function canManageStock(role: UserRole | null | undefined) {
  return role === "admin" || role === "warehouse_staff";
}

export function canEditMaterials(role: UserRole | null | undefined) {
  return role === "admin" || role === "warehouse_staff";
}

export function canDeleteMaterials(role: UserRole | null | undefined) {
  return role === "admin";
}

export function isAdmin(role: UserRole | null | undefined) {
  return role === "admin";
}

export function canReviewRequests(role: UserRole | null | undefined) {
  return role === "admin" || role === "warehouse_staff";
}

export const roleLabels: Record<UserRole, string> = {
  admin: "Admin",
  warehouse_staff: "Warehouse",
  engineer: "Engineer",
};
