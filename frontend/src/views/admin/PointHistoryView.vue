<template>
  <div class="admin-page">
    <!-- 헤더 -->
    <header
      class="admin-header d-flex justify-content-between align-items-center"
    >
      <div class="d-flex align-items-center gap-3">
        <h5 class="mb-0 fw-semibold">포인트 지급/수거 내역</h5>
        <div class="d-flex align-items-center bg-white px-3 py-1 rounded-pill border shadow-sm" style="font-size: 0.9rem;">
          <span class="fw-bold me-2">{{ currentUser.username }}</span>
          <span class="text-muted me-2">|</span>
          <span class="me-1">💎</span>
          <span class="fw-bold">{{ currentUser.pointsBalance?.toLocaleString() || 0 }}</span>
          <span class="ms-1 text-muted" style="font-size: 0.8em;">테더</span>
          <template v-if="currentUser.role === 'SUPER_ADMIN'">
            <span class="mx-2 text-muted">|</span>
            <span class="me-1" title="전체 하위 유저 보유 총합">∑</span>
            <span class="fw-bold text-primary">{{ totalUserPoints?.toLocaleString() || 0 }}</span>
          </template>
        </div>
      </div>

      <div class="d-flex align-items-center gap-2">
        <button
          type="button"
          class="btn btn-outline-secondary btn-sm"
          @click="goBack"
        >
          ← 관리자 목록으로
        </button>
      </div>
    </header>

    <!-- 메인 -->
    <main class="flex-grow-1 py-4">
      <div class="admin-container mx-auto">
        <div class="card admin-card shadow-sm">
          <div class="card-body">
            <p class="text-muted small mb-3">
              모든 관리자의 포인트 지급 및 수거 활동 기록입니다.
            </p>

            <!-- 필터 바 -->
            <div class="filter-bar d-flex flex-wrap align-items-end gap-3 mb-3">
              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">검색어</label>
                <input
                  v-model.trim="filters.keyword"
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="처리자/대상자 이름, ID"
                />
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">유형</label>
                <select v-model="filters.type" class="form-select form-select-sm">
                  <option value="">전체</option>
                  <option value="GIVE">지급</option>
                  <option value="TAKE">수거</option>
                </select>
              </div>

              <div class="ms-auto d-flex gap-2">
                <button type="button" class="btn btn-sm btn-outline-secondary" @click="resetFilters">
                  초기화
                </button>
                <button type="button" class="btn btn-sm btn-primary" @click="handleSearch">
                  검색
                </button>
              </div>
            </div>

            <!-- 테이블 -->
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-1 admin-table">
                <thead>
                  <tr>
                    <th scope="col">일시</th>
                    <th scope="col">처리자</th>
                    <th scope="col">대상자</th>
                    <th scope="col">유형</th>
                    <th scope="col" class="text-end">변동 포인트</th>
                    <th scope="col" class="text-end">잔여 포인트</th>
                  </tr>
                </thead>

                <tbody>
                  <tr v-if="isLoading">
                    <td colspan="6" class="text-center py-4">
                      Loading...
                    </td>
                  </tr>

                  <tr
                    v-for="log in pointLogs"
                    :key="log.id"
                    v-else
                  >
                    <td>{{ formatDateTime(log.createdAt) }}</td>
                    <td>{{ log.actorName }} ({{ log.actorUsername }})</td>
                    <td>{{ log.targetName }} ({{ log.targetUsername }})</td>
                    <td>
                      <span
                        class="badge"
                        :class="log.type === 'GIVE' ? 'badge-give' : 'badge-take'"
                      >
                        {{ log.type === 'GIVE' ? '지급' : '수거' }}
                      </span>
                    </td>
                    <td
                      class="text-end fw-semibold"
                      :class="log.type === 'GIVE' ? 'text-success' : 'text-danger'"
                    >
                      {{ log.type === 'GIVE' ? '+' : '-' }}{{ log.amount.toLocaleString() }}
                    </td>
                    <td class="text-end text-muted">
                      {{ log.targetBalance?.toLocaleString() || '-' }}
                    </td>
                  </tr>

                  <tr v-if="!isLoading && pointLogs.length === 0">
                    <td colspan="6" class="text-center py-4 text-muted">
                      포인트 내역이 없습니다.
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
                총 <strong>{{ pagination.totalItems }}</strong>건 중
                <strong v-if="pagination.totalItems > 0">{{ pageStartIndex + 1 }}</strong>
                <strong v-else>0</strong>
                –
                <strong>{{ pageEndIndex }}</strong> 표시 중
              </p>

              <nav aria-label="Point history pagination">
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
                    <button v-if="page !== '...'" class="page-link" type="button" @click="goToPage(page)">
                      {{ page }}
                    </button>
                    <span v-else class="page-link">...</span>
                  </li>
                  <li
                    class="page-item"
                    :class="{ disabled: pagination.page === totalPages }"
                  >
                    <button class="page-link" type="button" @click="goToPage(pagination.page + 1)" :disabled="pagination.page === totalPages">
                      ›
                    </button>
                  </li>
                </ul>
              </nav>
            </div>

          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/lib/api'

const router = useRouter()

const pointLogs = ref([])
const isLoading = ref(false)
const currentUser = ref({ pointsBalance: 0 })
const totalUserPoints = ref(0)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  totalItems: 0,
})

const filters = reactive({
  keyword: '',
  type: '',
})

const fetchPointLogs = async () => {
  isLoading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword || undefined,
      type: filters.type || undefined,
    }
    
    const { data } = await api.get('/admin/points/history', { params })
    pointLogs.value = data.items
    pagination.totalItems = data.total
  } catch (err) {
    console.error('Failed to fetch point logs', err)
    pointLogs.value = []
    pagination.totalItems = 0
    alert('포인트 내역을 불러오는데 실패했습니다.')
  } finally {
    isLoading.value = false
  }
}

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
  const end = pageStartIndex.value + pointLogs.value.length
  return end > pagination.totalItems ? pagination.totalItems : end
})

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
  if (start > 2) pages.push('...')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < last - 1) pages.push('...')
  pages.push(last)
  return pages
})

const handleSearch = () => {
  pagination.page = 1
  fetchPointLogs()
}

const resetFilters = () => {
  filters.keyword = ''
  filters.type = ''
  pagination.page = 1
  fetchPointLogs()
}

const goBack = () => {
  router.push({ name: 'admin-users' })
}

const goToPage = page => {
  if (typeof page !== 'number' || page < 1 || page > totalPages.value || page === pagination.page) return
  pagination.page = page
  fetchPointLogs()
}

const formatDateTime = isoString => {
  if (!isoString) return ''
  const date = new Date(isoString)
  return new Intl.DateTimeFormat('ko-KR', {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const fetchMyInfo = async () => {
  if (!currentUser.value.id) return
  try {
    const { data } = await api.get(`/admin/users/${currentUser.value.id}`)
    currentUser.value = { ...currentUser.value, ...data }
    localStorage.setItem('admin_profile', JSON.stringify(currentUser.value))
  } catch (error) {
    console.error('Failed to fetch my info', error)
  }
}

const fetchTotalPoints = async () => {
  if (currentUser.value.role !== 'SUPER_ADMIN') return
  try {
    const { data } = await api.get('/admin/stats/total-points')
    totalUserPoints.value = data.total
  } catch (error) {
    console.error('Failed to fetch total points', error)
  }
}

onMounted(() => {
  const stored = localStorage.getItem('admin_profile')
  if (stored) {
    currentUser.value = JSON.parse(stored)
  }

  // 대장(SUPER_ADMIN)이 아니면 접근 차단
  if (currentUser.value.role !== 'SUPER_ADMIN') {
    alert('접근 권한이 없습니다.')
    router.replace({ name: 'admin-users' })
    return
  }
  
  fetchMyInfo().then(() => {
    fetchTotalPoints()
  })
  fetchPointLogs()
})
</script>

<style scoped>
.admin-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at top left, #f5f3ff 0%, #f9fbff 40%, #e7ecff 100%);
}

.admin-header {
  padding: 0.9rem 1.5rem;
  background: linear-gradient(90deg, #f4f3ff 0%, #f8fbff 60%, #eff2ff 100%);
  border-bottom: 1px solid rgba(148, 163, 184, 0.3);
}

.admin-container {
  max-width: 1024px;
  width: 100%;
}

.admin-card {
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(255, 255, 255, 0.96);
}

/* 필터 바 */
.filter-bar {
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  background: #f9fafb;
  border: 1px solid rgba(209, 213, 219, 0.8);
}

.badge-give {
  background-color: #22c55e; /* green */
  color: white;
}
.badge-take {
  background-color: #ef4444; /* red */
  color: white;
}
</style>