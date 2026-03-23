import api from "@/lib/api"

export async function adminLogin(username, password) {
  const { data } = await api.post("/admin/auth/login", { username, password })
  return data // { token, admin }
}

export async function updateAdminAffiliation(adminId, newAffiliatedAdminId) {
  try {
    const { data } = await api.patch(`/admin/users/${adminId}/affiliation`, { newAffiliatedAdminId })
    return data
  } catch (error) {
    console.error('Failed to update admin affiliation:', error.response?.data || error.message)
    throw error // Re-throw the error to be caught by the component
  }
}