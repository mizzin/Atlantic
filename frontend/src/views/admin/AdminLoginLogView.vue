<template>
  <div class="admin-page">
    <!-- 헤더 -->
    <header class="admin-header d-flex justify-content-between align-items-center">
      <h5 class="mb-0 fw-semibold">Admin Login Logs</h5>

      <button
        type="button"
        class="btn btn-outline-secondary btn-sm"
        @click="goBack"
      >
        ← Back to Users
      </button>
    </header>

    <!-- 메인 -->
    <main class="flex-grow-1 py-4">
      <div class="admin-container mx-auto">
        <div class="card admin-card shadow-sm">
          <div class="card-body">
            <h6 class="card-title mb-2">관리자 로그인 로그</h6>
            <p class="text-muted small mb-3">
              하위 관리자들의 로그인 시도 기록을 확인할 수 있습니다. (IP, 성공/실패, 접속 시각)
            </p>

            <!-- 필터 바 -->
            <div class="filter-bar d-flex flex-wrap align-items-end gap-3 mb-3">
              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  검색어
                </label>
                <input
                  v-model.trim="filters.keyword"
                  type="text"
                  class="form-control form-control-sm"
                  placeholder="ID, 이름 검색"
                />
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  성공 여부
                </label>
                <select
                  v-model="filters.isSuccess"
                  class="form-select form-select-sm"
                >
                  <option value="">전체</option>
                  <option value="success">성공</option>
                  <option value="fail">실패</option>
                </select>
              </div>

              <div class="filter-field">
                <label class="form-label small fw-semibold mb-1">
                  기간 (로그인 일시)
                </label>
                <select
                  v-model="filters.range"
                  class="form-select form-select-sm"
                >
                  <option value="7d">최근 7일</option>
                  <option value="30d">최근 30일</option>
                  <option value="90d">최근 90일</option>
                  <option value="all">전체</option>
                </select>
              </div>

              <div class="ms-auto d-flex gap-2">
                <button
                  type="button"
                  class="btn btn-sm btn-outline-secondary"
                  @click="resetFilters"
                >
                  초기화
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-primary"
                  @click="search"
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
                    <th scope="col">로그인 시각</th>
                    <th scope="col">Admin ID</th>
                    <th scope="col">이름</th>
                    <th scope="col">IP 주소</th>
                    <th scope="col">성공 여부</th>
                    <th scope="col">실패 사유</th>
                    <th scope="col">User Agent</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="isLoading">
                    <td colspan="7" class="text-center py-4">
                      Loading...
                    </td>
                  </tr>

                  <tr
                    v-for="log in logs"
                    :key="log.id"
                    v-else
                  >
                    <td>{{ formatDateTime(log.loginAt) }}</td>
                    <td>{{ log.username || '-' }}</td>
                    <td>{{ log.name || '-' }}</td>
                    <td>{{ log.ipAddress }}</td>
                    <td>
                      <span
                        class="badge rounded-pill"
                        :class="log.isSuccess ? 'badge-status-success' : 'badge-status-fail'"
                      >
                        {{ log.isSuccess ? '성공' : '실패' }}
                      </span>
                    </td>
                    <td>
                      <span v-if="!log.isSuccess">
                        {{ log.failureReason || '-' }}
                      </span>
                      <span v-else>-</span>
                    </td>
                    <td>
                      <span
                        class="text-truncate d-inline-block ua-cell"
                        :title="log.userAgent"
                      >
                        {{ log.userAgent || '-' }}
                      </span>
                    </td>
                  </tr>

                  <tr v-if="!isLoading && logs.length === 0">
                    <td colspan="7" class="text-center py-4 text-muted">
                      조건에 맞는 로그인 로그가 없습니다.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 페이징 -->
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

              <nav aria-label="Login logs pagination">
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
                    :class="{ active: page === pagination.page, disabled: page === '...' }"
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
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/lib/api'

const router = useRouter()

const logs = ref([])

const isLoading = ref(false)

const filters = reactive({
  keyword: '',
  isSuccess: '', // '', 'success', 'fail'
  range: '7d',   // '7d' | '30d' | '90d' | 'all'
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  totalItems: 0,
})

// 페이지/범위 표시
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
  const end = pageStartIndex.value + logs.value.length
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

// 날짜/시간 포맷 (간단 버전)
const formatDateTime = iso => {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  const s = String(d.getSeconds()).padStart(2, '0')
  return `${y}-${m}-${day} ${h}:${min}:${s}`
}

// 실제 데이터 가져오는 함수
const fetchLogs = async () => {
  try {
    isLoading.value = true

    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword || undefined,
      isSuccess: filters.isSuccess || undefined,
      range: filters.range || undefined,
    }

    const { data } = await api.get('/admin/logs', { params })
    logs.value = data.items
    pagination.totalItems = data.total
  } catch (err) {
    console.error('Failed to fetch login logs', err)
    // TODO: 사용자에게 에러 알림 표시
  } finally {
    isLoading.value = false
  }
}

// 핸들러
const search = () => {
  pagination.page = 1
  fetchLogs()
}

const resetFilters = () => {
  filters.keyword = ''
  filters.isSuccess = ''
  filters.range = '7d'
  pagination.page = 1
  fetchLogs()
}

const goToPage = page => {
  if (typeof page !== 'number') return
  if (page < 1 || page > totalPages.value) return
  if (page === pagination.page) return

  pagination.page = page
  fetchLogs()
}

const goBack = () => {
  router.push({ name: 'admin-users' })
}

onMounted(() => {
  fetchLogs()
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

/* 테이블 */
.admin-table thead tr {
  background: linear-gradient(90deg, #f4f3ff 0%, #f7f9ff 100%);
}

.admin-table thead th {
  border-bottom-color: rgba(148, 163, 184, 0.35);
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.admin-table tbody tr:hover {
  background-color: #f4f3ff;
}

/* 상태 뱃지 */
.badge-status-success {
  background: #22c55e;
  color: #ffffff;
}
.badge-status-fail {
  background: #ef4444;
  color: #ffffff;
}

/* UA 셀 */
.ua-cell {
  max-width: 180px;
}

/* 공통 */
.cursor-pointer {
  cursor: pointer;
}
</style>
