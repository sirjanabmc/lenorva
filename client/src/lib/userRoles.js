export function getUserRoles(user) {
  const roles = Array.isArray(user?.roles)
    ? user.roles.filter((role) => typeof role === "string")
    : []
  if (typeof user?.role === "string" && user.role) roles.push(user.role)
  return [...new Set(roles)]
}
