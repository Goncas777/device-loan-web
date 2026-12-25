export function readRole(roles: unknown) {
  if (!Array.isArray(roles) || roles.length !== 1) return undefined;

  const role: unknown = roles[0];
  return role === "student" || role === "staff" ? role : undefined;
}
