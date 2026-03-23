<template>
  <div class="admin-page">
    <!-- 헤더 -->
    <header
      class="admin-header d-flex justify-content-between align-items-center"
    >
      <div class="d-flex align-items-center gap-3">
        <h5 class="mb-0 fw-semibold">Admin Users</h5>
        <div class="d-flex align-items-center bg-white px-3 py-1 rounded-pill border shadow-sm" style="font-size: 0.9rem;">
          <span class="fw-bold me-2">{{ currentUser.username }}</span>
          <span class="text-muted me-2">|</span>
          <span class="me-1">💎</span>
          <span class="fw-bold">{{ currentUser.pointsBalance?.toLocaleString() || 0 }}</span>
          <span class="ms-1 text-muted" style="font-size: 0.8em;">테더</span>
          <template v-if="isSuperAdmin">
            <span class="mx-2 text-muted">|</span>
            <span class="me-1" title="전체 하위 유저 보유 총합">∑</span>
            <span class="fw-bold text-primary">{{ totalUserPoints?.toLocaleString() || 0 }}</span>
          </template>
        </div>
      </div>

      <div class="d-flex align-items-center gap-2">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          @click="goToCreate"
        >
          + 새 관리자 추가
        </button>
        <button
          v-if="isSuperAdmin"
          type="button"
          class="btn btn-outline-info btn-sm"
          @click="goToPointsHistory"
        >
          테더거래 내역
        </button>
            <button
      v-if="isSuperAdmin"
      type="button"
      class="btn btn-outline-dark btn-sm"
      @click="goToLogs"
    >
     로그 보기
    </button>
        <button
          v-if="isSuperAdmin"
          type="button"
          class="btn btn-outline-dark btn-sm"
          @click="openMyDetail"
        >
          내정보
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary btn-sm"
          @click="goBack"
        >
          ← 로그아웃
        </button>
      </div>
    </header>

    <!-- 메인 -->
    <main class="flex-grow-1 py-4">
      <div class="admin-container mx-auto">
        <div class="card admin-card shadow-sm">
          <div class="card-body">
            <h6 class="card-title mb-2">관리자 계정 목록</h6>
            <p class="text-muted small mb-3">
              검색/필터 후, 행을 클릭하면 상세 정보와 메모 일지가 모달로 열립니다.
            </p>

            <!-- 필터 바 -->
            <div class="filter-bar d-flex flex-wrap align-items-end gap-3 mb-3">
              <!-- 테넌트 필터 (슈퍼 관리자 전용) -->
              <div v-if="isSuperAdmin" class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  사이트(테넌트)
                </label>
                <select
                  v-model="filters.tenantId"
                  class="form-select form-select-sm"
                >
                  <option value="all">전체 사이트</option>
                  <option v-for="t in tenants" :key="t.id" :value="t.id">
                    {{ t.domain }}
                  </option>
                </select>
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  검색어
                </label>
                <input
                  v-model.trim="filters.keyword"
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="ID, Name 검색"
                />
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  권한
                </label>
                <select
                  v-model="filters.role"
                  class="form-select form-select-sm"
                >
                  <option value="">전체</option>
                  <option value="SUPER_ADMIN">본사</option>
                  <option value="ADMIN">부본사</option>
                  <option value="VIEWER">총판</option>
                </select>
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  상태
                </label>
                <select
                  v-model="filters.status"
                  class="form-select form-select-sm"
                >
                  <option value="">전체</option>
                  <option value="ACTIVE">활성화</option>
                  <option value="INACTIVE">비활성화</option>
                </select>
              </div>

              <div class="ms-auto d-flex gap-2">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-secondary"
                  @click="handleResetFilters"
                >
                  초기화
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="handleSearch"
                >
                  검색
                </button>
              </div>
            </div>

            <!-- 테이블 -->
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-1 admin-table">
                <thead>
                  <tr>
                    <th scope="col" class="cursor-pointer user-select-none" @click="handleSort('id')">
                      ID <span v-if="sortState.field === 'id'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" class="cursor-pointer user-select-none" @click="handleSort('username')">
                      관리자ID <span v-if="sortState.field === 'username'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" class="cursor-pointer user-select-none" @click="handleSort('name')">
                      이름 <span v-if="sortState.field === 'name'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" class="cursor-pointer user-select-none" @click="handleSort('role')">
                      권한 <span v-if="sortState.field === 'role'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" v-if="isSuperAdmin">
                      사이트(테넌트)
                    </th>
                    <th scope="col" v-if="isSuperAdmin">
                      소속 부본사
                    </th>
                    <th scope="col" class="cursor-pointer user-select-none" @click="handleSort('isActive')">
                      상태 <span v-if="sortState.field === 'isActive'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" class="text-end cursor-pointer user-select-none" @click="handleSort('affinityPercent')">
                      커미션 % <span v-if="sortState.field === 'affinityPercent'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                    <th scope="col" class="text-end cursor-pointer user-select-none" @click="handleSort('pointsBalance')">
                      테더 <span v-if="sortState.field === 'pointsBalance'" class="small text-muted">{{ sortState.order === 'asc' ? '▲' : '▼' }}</span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  <tr v-if="isLoading">
                    <td :colspan="superAdminColspan" class="text-center py-4">
                      Loading...
                    </td>
                  </tr>

                  <tr
                    v-for="user in adminUsers"
                    :key="user.id"
                    v-else
                    @click="openDetail(user)"
                    class="cursor-pointer"
                  >
                    <td>{{ user.id }}</td>
                    <td>{{ user.username }}</td>
                    <td>{{ user.name }}</td>
                    <td>
                      <span class="badge rounded-pill" :class="roleBadgeClass(user.role)">
                        {{ displayRole(user.role) }}
                      </span>
                    </td>
                    <td v-if="isSuperAdmin">{{ user.tenantId }}</td>
                    <td v-if="isSuperAdmin">{{ user.affiliatedAdminUsername }}</td>
                    <td>
                      <span
                        class="badge rounded-pill"
                        :class="user.isActive ? 'badge-status-active' : 'badge-status-inactive'"
                      >
                        {{ user.isActive ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td class="text-end">
                      {{ user.affinityPercent }}%
                    </td>
                    <td class="text-end">
                      {{ user.pointsBalance.toLocaleString() }}
                    </td>
                  </tr>

                  <tr v-if="!isLoading && adminUsers.length === 0">
                    <td :colspan="superAdminColspan" class="text-center py-4 text-muted">
                      조건에 맞는 관리자가 없습니다.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 페이징 + 정보 -->
            <div
              v-if="totalPages > 1"
              class="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2"
            >
              <p class="small text-muted mb-0">
                총 <strong>{{ pagination.totalItems }}</strong>명 중
                <strong v-if="pagination.totalItems > 0">{{ pageStartIndex + 1 }}</strong>
                <strong v-else>0</strong>
                –
                <strong>{{ pageEndIndex }}</strong> 표시 중
              </p>

              <nav aria-label="Admin users pagination">
                <ul class="pagination pagination-sm mb-0">
                  <li
                    class="page-item"
                    :class="{ disabled: pagination.page === 1 }"
                  >
                    <button
                      class="page-link"
                      type="button"
                      @click="goToPage(pagination.page - 1)"
                      :disabled="pagination.page === 1"
                    >
                      ‹
                    </button>
                  </li>

                  <li
                    v-for="page in visiblePages"
                    :key="page"
                    class="page-item"
                    :class="{ active: page === pagination.page, disabled: page === '...'}"
                  >
                    <button
                      v-if="page !== '...'"
                      class="page-link"
                      type="button"
                      @click="goToPage(page)"
                    >
                      {{ page }}
                    </button>
                    <span v-else class="page-link">
                      ...
                    </span>
                  </li>

                  <li
                    class="page-item"
                    :class="{ disabled: pagination.page === totalPages }"
                  >
                    <button
                      class="page-link"
                      type="button"
                      @click="goToPage(pagination.page + 1)"
                      :disabled="pagination.page === totalPages"
                    >
                      ›
                    </button>
                  </li>
                </ul>
              </nav>
            </div>

            <!-- 상세 모달 -->
            <UserDetailModal
              :show="isDetailOpen"
              :user="selectedUser"
              :memos="memoList"
              :current-user="currentUser"
              :parent-admins="parentAdmins"
              @close="handleCloseModal"
              @add-memo="handleAddMemo"
              @adjust-points="handleAdjustPoints"
              @update-affinity="handleUpdateAffinity"
              @update-status="handleUpdateStatus"
              @reset-password="handleResetPassword"
              @delete-user="handleDeleteUser"
              @update-affiliation="handleUpdateAffiliation"
              @delete-memo="handleDeleteMemo"
            />
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import UserDetailModal from './UserDetailModal.vue'
import api from '@/lib/api'
import { updateAdminAffiliation } from '@/services/adminAuth.js'

const router = useRouter()

// 현재 로그인한 관리자 정보
const currentUser = ref({ id: 0, role: '', name: '', pointsBalance: 0 })
const isSuperAdmin = computed(() => currentUser.value.role === 'SUPER_ADMIN')

// 리스트 데이터 (현재 페이지 데이터만)
const adminUsers = ref([])
const totalUserPoints = ref(0)

// 필터 상태
const filters = reactive({
  keyword: '',
  role: '',
  status: '',
  onlyMine: false,
  tenantId: '',
})

// 정렬 상태
const sortState = reactive({
  field: 'id',
  order: 'desc',
})

// 페이지네이션 상태
const pagination = reactive({
  page: 1,
  pageSize: 10,
  totalItems: 0,
})

const isLoading = ref(false)

// 모달 관련 상태
const tenants = ref([])
const parentAdmins = ref([])
const isDetailOpen = ref(false)
const selectedUser = ref(null)
const memoList = ref([])

// 총 페이지 수
const totalPages = computed(() =>
  pagination.totalItems > 0
    ? Math.ceil(pagination.totalItems / pagination.pageSize)
    : 1,
)

const pageStartIndex = computed(() =>
  pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize,
)

const pageEndIndex = computed(() => {
  if (pagination.totalItems === 0) return 0
  const end = pageStartIndex.value + adminUsers.value.length
  return end > pagination.totalItems ? pagination.totalItems : end
})

const superAdminColspan = computed(() => {
  return isSuperAdmin.value ? 9 : 7
})

// 페이지 버튼 계산
const visiblePages = computed(() => {
  const pages = []
  const maxToShow = 5
  const current = pagination.page
  const last = totalPages.value

  if (last <= maxToShow) {
    for (let i = 1; i <= last; i++) pages.push(i)
    return pages
  }

  pages.push(1)

  let start = Math.max(2, current - 1)
  let end = Math.min(last - 1, current + 1)

  if (start > 2) {
    pages.push('...')
  }

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }

  if (end < last - 1) {
    pages.push('...')
  }

  pages.push(last)
  return pages
})

// 실제로는 서버에서 /admin/users?page=&pageSize=&keyword=&role=&status= .. 이렇게 받게 될 곳
const fetchAdminUsers = async () => {
  try {
    isLoading.value = true

    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword || undefined,
      role: filters.role || undefined,
      status: filters.status || undefined,
      onlyMine: filters.onlyMine || undefined,
      sortField: sortState.field || undefined,
      sortOrder: sortState.order || undefined,
      tenant: filters.tenantId || undefined,
    }

    const { data } = await api.get('/admin/users', { params })
    
    adminUsers.value = data.items
    pagination.totalItems = data.total

  } catch (err) {
    console.error('Failed to fetch admin users', err)
    // TODO: 사용자에게 에러 알림 표시
  } finally {
    isLoading.value = false
  }
}

// 내 정보(포인트 등) 최신화
const fetchMyInfo = async () => {
  if (!currentUser.value.id) return
  try {
    const { data } = await api.get(`/admin/users/${currentUser.value.id}`)
    currentUser.value = { ...currentUser.value, ...data }
    // 로컬스토리지 업데이트
    localStorage.setItem('admin_profile', JSON.stringify(currentUser.value))
  } catch (error) {
    console.error('Failed to fetch my info', error)
  }
}

const fetchTotalPoints = async () => {
  if (!isSuperAdmin.value) return
  try {
    const { data } = await api.get('/admin/stats/total-points')
    totalUserPoints.value = data.total
  } catch (error) {
    console.error('Failed to fetch total points', error)
  }
}

// 테넌트 목록 조회 (슈퍼 관리자용)
const fetchTenants = async () => {
  try {
    const { data } = await api.get('/admin/users/tenants')
    // 백엔드 응답 구조에 따라 조정 (배열 혹은 { data: [] })
    tenants.value = Array.isArray(data) ? data : (data.data || [])
  } catch (error) {
    console.error('Failed to fetch tenants', error)
  }
}

const fetchParentAdmins = async () => {
  if (!isSuperAdmin.value) return
  try {
    const { data } = await api.get('/admin/users', {
      params: { role: 'ADMIN', pageSize: 1000 }
    })
    parentAdmins.value = data.items || []
  } catch (error) {
    console.error(
      'Failed to fetch parent admins for affiliation change',
      error.response?.status,
      error.response?.data || error.message
    )
    parentAdmins.value = []
  }
}

// 검색 버튼
const handleSearch = () => {
  pagination.page = 1
  fetchAdminUsers()
}

// 초기화 버튼
const handleResetFilters = () => {
  filters.keyword = ''
  filters.role = ''
  filters.status = ''
  filters.tenantId = ''
  // 권한에 따라 필터 재설정 (슈퍼관리자는 전체, 그 외는 내 친구만 강제)
  filters.onlyMine = !isSuperAdmin.value
  pagination.page = 1
  fetchAdminUsers()
}

// 정렬 핸들러
const handleSort = (field) => {
  if (sortState.field === field) {
    sortState.order = sortState.order === 'asc' ? 'desc' : 'asc'
  } else {
    sortState.field = field
    sortState.order = 'asc'
  }
  pagination.page = 1
  fetchAdminUsers()
}

// 페이지 이동
const goToPage = page => {
  if (typeof page !== 'number') return
  if (page < 1 || page > totalPages.value) return
  if (page === pagination.page) return

  pagination.page = page
  fetchAdminUsers()
}

// 네비게이션
const goBack = () => {
  router.push({ name: 'login' })
}

const goToLogs = () => {
  router.push({ name: 'admin-users-logs' })
}

const goToCreate = () => {
  router.push({ name: 'admin-users-create' })
}

const goToPointsHistory = () => {
  router.push({ name: 'admin-points-history' })
}

const openMyDetail = () => {
  if (!currentUser.value || !currentUser.value.id) return
  openDetail(currentUser.value)
}

// 행 클릭 → 디테일 모달
const openDetail = async (user) => {
  console.log('클릭된 사용자 정보(openDetail):', user)
  selectedUser.value = { ...user }
  isDetailOpen.value = true

  try {
    // 상세 정보(생성자 이름 포함) 다시 조회
    const { data: userDetail } = await api.get(`/admin/users/${user.id}`)
    selectedUser.value = { ...selectedUser.value, ...userDetail }

    const { data: memos } = await api.get(`/admin/users/${user.id}/memos`)
    memoList.value = memos
  } catch (error) {
    console.error('Failed to fetch user details or memos', error)
    memoList.value = []
  }
}

const handleCloseModal = () => {
  isDetailOpen.value = false
  selectedUser.value = null
  memoList.value = []
}

// 메모 추가
const handleAddMemo = async (content) => {
  if (!selectedUser.value) return

  try {
    const { data: newMemo } = await api.post(`/admin/users/${selectedUser.value.id}/memos`, { content })
    memoList.value.unshift(newMemo)
  } catch (error) {
    console.error('Failed to add memo', error)
    // TODO: 사용자에게 에러 알림 표시
  }
}

// 포인트 조정
const handleAdjustPoints = async ({ type, amount }) => {
  if (!selectedUser.value) return

  const admin = selectedUser.value
  
  try {
    const { data: updatedAdmin } = await api.post(`/admin/users/${admin.id}/points`, { type, amount })

    // 모달 데이터 업데이트
    selectedUser.value.pointsBalance = updatedAdmin.pointsBalance

    // 테이블 데이터 업데이트
    const idx = adminUsers.value.findIndex(u => u.id === admin.id)
    if (idx !== -1) {
      adminUsers.value[idx].pointsBalance = updatedAdmin.pointsBalance
    }

    // 내 포인트 정보도 갱신 (지급/수거 시 변동 가능성)
    await fetchMyInfo()
  } catch (error) {
    console.error('Failed to adjust points', error)
    // TODO: 사용자에게 에러 알림 표시
  }
}

// 커미션(%) 수정 (대장 전용)
const handleUpdateAffinity = async (newPercent) => {
  if (!selectedUser.value) return
  try {
    // API 호출 예시: PATCH /admin/users/:id/affinity
    const { data: updatedUser } = await api.patch(`/admin/users/${selectedUser.value.id}/affinity`, { affinityPercent: newPercent })
    
    selectedUser.value.affinityPercent = updatedUser.affinityPercent
    const idx = adminUsers.value.findIndex(u => u.id === selectedUser.value.id)
    if (idx !== -1) adminUsers.value[idx].affinityPercent = updatedUser.affinityPercent
  } catch (error) {
    console.error('Failed to update affinity', error)
  }
}

// 상태 수정 (대장 또는 생성자)
const handleUpdateStatus = async (newStatus) => {
  if (!selectedUser.value) return
  try {
    // API 호출 예시: PATCH /admin/users/:id/status
    const { data: updatedUser } = await api.patch(`/admin/users/${selectedUser.value.id}/status`, { isActive: newStatus })
    
    selectedUser.value.isActive = updatedUser.isActive
    const idx = adminUsers.value.findIndex(u => u.id === selectedUser.value.id)
    if (idx !== -1) adminUsers.value[idx].isActive = updatedUser.isActive
  } catch (error) {
    console.error('Failed to update status', error)
  }
}

// 비밀번호 변경 (대장 전용)
const handleResetPassword = async (newPassword) => {
  if (!selectedUser.value) return
  if (!confirm('정말 비밀번호를 변경하시겠습니까?')) return

  try {
    await api.patch(`/admin/users/${selectedUser.value.id}/password`, { password: newPassword })
    alert('비밀번호가 성공적으로 변경되었습니다.')
  } catch (error) {
    console.error('Failed to reset password', error)
    alert('비밀번호 변경에 실패했습니다.')
  }
}

// 계정 삭제 (대장 전용)
const handleDeleteUser = async () => {
  if (!selectedUser.value) return
  
  if (!confirm(`정말 '${selectedUser.value.username}' 계정을 삭제하시겠습니까?\n삭제된 계정은 복구할 수 없습니다.`)) return

  try {
    await api.delete(`/admin/users/${selectedUser.value.id}`)
    alert('계정이 삭제되었습니다.')
    handleCloseModal()
    fetchAdminUsers()
  } catch (error) {
    console.error('Failed to delete user', error)
    alert('계정 삭제에 실패했습니다. (권한이 없거나 서버 오류)')
  }
}

const handleDeleteMemo = async (memoId) => {
  if (!selectedUser.value) return;

  try {
    const userId = selectedUser.value.id;
    await api.delete(`/admin/users/${userId}/memos/${memoId}`);

    // Update UI by removing the memo from the list
    const memoIndex = memoList.value.findIndex(m => m.id === memoId);
    if (memoIndex > -1) {
      memoList.value.splice(memoIndex, 1);
    }
    
    alert('메모가 삭제되었습니다.');

  } catch (error) {
    console.error('Failed to delete memo', error);
    alert('메모 삭제에 실패했습니다. (권한이 없거나 서버 오류)');
  }
};

const handleUpdateAffiliation = async (newAffiliatedAdminId) => {
  if (!selectedUser.value) return
  try {
    const updatedUser = await updateAdminAffiliation(selectedUser.value.id, newAffiliatedAdminId)
    
    // 모달 데이터 업데이트
    selectedUser.value.affiliatedAdminId = updatedUser.affiliatedAdminId
    selectedUser.value.affiliatedAdminUsername = updatedUser.affiliatedAdminUsername

    // 테이블 데이터 업데이트
    const idx = adminUsers.value.findIndex(u => u.id === selectedUser.value.id)
    if (idx !== -1) {
      adminUsers.value[idx].affiliatedAdminId = updatedUser.affiliatedAdminId
      adminUsers.value[idx].affiliatedAdminUsername = updatedUser.affiliatedAdminUsername
    }

    alert('소속 부본사가 성공적으로 변경되었습니다.')
  } catch (error) {
    console.error('Failed to update affiliation', error.response?.data || error.message)
    alert(`소속 변경에 실패했습니다: ${error.response?.data?.message || error.message}`)
  }
}

// 역할 표기/뱃지
const displayRole = role => {
  switch (role) {
    case 'SUPER_ADMIN':
      return '본사'
    case 'ADMIN':
      return '부본사'
    case 'VIEWER':
      return '총판'
    default:
      return role
  }
}

const roleBadgeClass = role => {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'badge-role-super'
    case 'ADMIN':
      return 'badge-role-operator'
    case 'VIEWER':
      return 'badge-role-viewer'
    default:
      return 'badge-role-default'
  }
}

onMounted(() => {
  // 로그인 시 저장된 정보 로드
  const storedProfile = localStorage.getItem('admin_profile')
  if (storedProfile) {
    currentUser.value = JSON.parse(storedProfile)
  }
  
  // 슈퍼관리자가 아니면 '내 친구만 보기' 강제 활성화
  if (!isSuperAdmin.value) {
    filters.onlyMine = true
  }

  fetchMyInfo().then(() => {
    if (isSuperAdmin.value) {
      fetchTotalPoints()
      fetchTenants()
      fetchParentAdmins()
    }
  })
  fetchAdminUsers()
  
  // ✅ 테넌트별 테마 적용
  const host = window.location.hostname.split('.')[0].toLowerCase()
  const root = document.documentElement

  if (host === 'b') { // Orange (Cute)
    root.style.setProperty('--admin-bg-grad', 'radial-gradient(circle at top left, #fff7ed 0%, #ffedd5 40%, #fed7aa 100%)')
    root.style.setProperty('--admin-header-bg', 'linear-gradient(90deg, #fff7ed 0%, #ffedd5 60%, #fed7aa 100%)')
    root.style.setProperty('--admin-table-head-bg', 'linear-gradient(90deg, #fff7ed 0%, #ffedd5 100%)')
  } else if (host === 'c') { // Low Saturation Green (Muted)
    root.style.setProperty('--admin-bg-grad', 'radial-gradient(circle at top left, #e6ebe6 0%, #d1dad1 40%, #bccbc0 100%)')
    root.style.setProperty('--admin-header-bg', 'linear-gradient(90deg, #e6ebe6 0%, #d1dad1 60%, #bccbc0 100%)')
    root.style.setProperty('--admin-table-head-bg', 'linear-gradient(90deg, #e6ebe6 0%, #d1dad1 100%)')
  } else if (host === 'd') { // Blue
    root.style.setProperty('--admin-bg-grad', 'radial-gradient(circle at top left, #eff6ff 0%, #f0f9ff 40%, #dbeafe 100%)')
    root.style.setProperty('--admin-header-bg', 'linear-gradient(90deg, #eff6ff 0%, #f0f9ff 60%, #dbeafe 100%)')
    root.style.setProperty('--admin-table-head-bg', 'linear-gradient(90deg, #eff6ff 0%, #f0f9ff 100%)')
  }
  // A (Default)는 CSS 기본값 사용
})
</script>

<style scoped>
.admin-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--admin-bg-grad, radial-gradient(circle at top left, #f5f3ff 0%, #f9fbff 40%, #e7ecff 100%));
}

.admin-header {
  padding: 0.9rem 1.5rem;
  background: var(--admin-header-bg, linear-gradient(90deg, #f4f3ff 0%, #f8fbff 60%, #eff2ff 100%));
  border-bottom: 1px solid rgba(148, 163, 184, 0.3);
  backdrop-filter: blur(12px);
}

.admin-container {
  max-width: 1024px;
  width: 100%;
}

.admin-card {
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(10px);
}

/* 필터 바 */
.filter-bar {
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #f9fafb;
  border: 1px solid rgba(209, 213, 219, 0.8);
}

.filter-field {
  min-width: 180px;
}

.admin-table thead tr {
  background: var(--admin-table-head-bg, linear-gradient(90deg, #f4f3ff 0%, #f7f9ff 100%));
}

.admin-table thead th {
  border-bottom-color: rgba(148, 163, 184, 0.35);
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.admin-table tbody tr:hover {
  background-color: #e0e7ff;
}

/* 역할 배지 */
.badge-role-super {
  background: #7c3aed;
  color: #ffffff;
}
.badge-role-operator {
  background: #0ea5e9;
  color: #ffffff;
}
.badge-role-viewer {
  background: #a855f7;
  color: #ffffff;
}
.badge-role-default {
  background: #e5e7eb;
  color: #111827;
}

/* 상태 배지 */
.badge-status-active {
  background: #22c55e;
  color: #ffffff;
}
.badge-status-inactive {
  background: #ef4444;
  color: #ffffff;
}

.cursor-pointer {
  cursor: pointer;
}
</style>
