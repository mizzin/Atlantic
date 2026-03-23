<template>
  <div class="admin-page">
    <!-- 헤더 -->
    <header
      class="admin-header d-flex justify-content-between align-items-center"
    >
      <div class="d-flex align-items-center gap-3">
        <h5 class="mb-0 fw-semibold">Create Admin User</h5>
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
          ← 목록으로
        </button>
      </div>
    </header>

    <!-- 메인 -->
    <main class="flex-grow-1 py-4">
      <div class="admin-container mx-auto">
        <div class="card admin-card shadow-sm">
          <div class="card-body">
            <h6 class="card-title mb-3">새 관리자 계정 생성</h6>


            <form @submit.prevent="handleSubmit">
              <!-- 0. 테넌트 선택 (SUPER_ADMIN Only) -->
              <section class="mb-4" v-if="currentUser.role === 'SUPER_ADMIN'">
                <h6 class="section-title">0. 대상 테넌트 (본사 전용)</h6>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">
                      테넌트 선택
                      <span class="text-danger">*</span>
                    </label>
                    <select v-model="form.tenantId" class="form-select" required>
                      <option :value="null" disabled>선택해주세요</option>
                      <option v-for="t in tenants" :key="t.id" :value="t.id">
                        {{ t.domain }}
                      </option>
                    </select>
                  </div>
                </div>
              </section>

              <!-- 1. 계정 정보 -->
              <section class="mb-4">
                <h6 class="section-title">1. 계정 정보</h6>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">
                       아이디
                      <span class="text-danger">*</span>
                    </label>
                    <input
                      v-model.trim="form.username"
                      type="text"
                      class="form-control"
                      placeholder="adminID"
                      required
                    />
                  </div>

                  <div class="col-md-3">
                    <label class="form-label small fw-semibold">
                      비밀번호
                      <span class="text-danger">*</span>
                    </label>
                    <input
                      v-model="form.password"
                      type="password"
                      class="form-control"
                      placeholder="영문, 숫자 포함 8자 이상"
                      required
                    />
                  </div>

                  <div class="col-md-3">
                    <label class="form-label small fw-semibold">
                      비밀번호 확인
                      <span class="text-danger">*</span>
                    </label>
                    <input
                      v-model="form.passwordConfirm"
                      type="password"
                      class="form-control"
                      placeholder="다시 입력"
                      required
                    />
                  </div>
                </div>
              </section>

              <!-- 2. 표시 정보 -->
              <section class="mb-4">
                <h6 class="section-title">2. 표시 정보</h6>
                <div class="row g-3">
                  <div class="col-md-4">
                    <label class="form-label small fw-semibold">
                      이름
                      <span class="text-danger">*</span>
                    </label>
                    <input
                      v-model.trim="form.name"
                      type="text"
                      class="form-control"
                      placeholder="예: 홍길동"
                      required
                    />
                  </div>

                  <div class="col-md-4">
                    <label class="form-label small fw-semibold">
                      별명
                    </label>
                    <input
                      v-model.trim="form.nickname"
                      type="text"
                      class="form-control"
                      placeholder="예: 길동매니저"
                    />
                  </div>
                </div>
              </section>

              <!-- 3. 권한 & 상태 -->
              <section class="mb-4">
                <h6 class="section-title">3. 권한 & 상태</h6>
                <div class="row g-3">
                  <div class="col-md-4">
                    <label class="form-label small fw-semibold">
                      권한
                      <span class="text-danger">*</span>
                    </label>
                    <select
                      v-model="form.role"
                      class="form-select"
                      required
                    >
                      <option disabled value="">권한 선택</option>
                      <option v-for="roleOpt in availableRoles" :key="roleOpt.value" :value="roleOpt.value">
                        {{ roleOpt.label }}
                      </option>
                    </select>
                    <div class="form-text small">
                      Super Admin은 시스템 전체 권한을 가지므로 신중하게 부여하세요.
                    </div>
                  </div>

                  <div class="col-md-4">
                    <label class="form-label small fw-semibold">
                      상태
                    </label>
                    <div class="form-check form-switch mt-1">
                      <input
                        class="form-check-input"
                        type="checkbox"
                        id="isActiveSwitch"
                        v-model="form.isActive"
                      />
                      <label class="form-check-label small" for="isActiveSwitch">
                        활성화 (체크 해제 시 생성만 해두고 비활성 상태로 유지)
                      </label>
                    </div>
                  </div>
                </div>
              </section>

              <!-- 3-1. 소속 부본사 선택 (총판 생성 시) -->
              <section class="mb-4" v-if="form.role === 'VIEWER'">
                <h6 class="section-title">3-1. 소속 부본사 지정</h6>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">
                      부본사 선택
                      <span class="text-danger" v-if="currentUser.role !== 'VIEWER'">*</span>
                    </label>
                    <select 
                      v-model="form.affiliatedAdminId" 
                      class="form-select"
                      :disabled="currentUser.role === 'VIEWER'"
                      :required="currentUser.role !== 'VIEWER'"
                    >
                      <option :value="null" disabled>부본사를 선택해주세요</option>
                      <option v-for="admin in parentAdmins" :key="admin.id" :value="admin.id">
                        {{ admin.username }} ({{ admin.name }})
                      </option>
                    </select>
                    <div v-if="currentUser.role === 'VIEWER'" class="form-text small">
                      총판이 생성하는 총판은 자동으로 동일한 부본사 소속이 됩니다.
                    </div>
                  </div>
                </div>
              </section>

              <!-- 4. 커미션 & 초기 포인트 -->
              <section class="mb-4">
                <h6 class="section-title">4. 커미션 & 초기 테더</h6>
                <div class="row g-3">
                  <div class="col-md-3">
                    <label class="form-label small fw-semibold">
                      커미션 %
                    </label>
                    <input
                      v-model.number="form.affinityPercent"
                      type="number"
                      class="form-control"
                      min="0"
                      max="100"
                    />
                    <div class="form-text small">
                      0 ~ 100 사이 값. 추후 수정은 본사에게 문의                               
                    </div>
                  </div>

                  <div class="col-md-3">
                    <label class="form-label small fw-semibold">
                      초기 테더
                    </label>
                    <input
                      v-model.number="form.initialPoints"
                      type="number"
                      class="form-control"
                      min="0"
                    />
                    <div class="form-text small">
                      0으로 두어도 가능.
                    </div>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">
                      생성 메모 (옵션)
                    </label>
                    <textarea
                      v-model.trim="form.initialMemo"
                      rows="2"
                      class="form-control"
                      placeholder="예) 2025-01-01: 최초 등록, 커미션 10%, 테더 10 지급."
                    ></textarea>
                  </div>
                </div>
              </section>

              <!-- 에러 메시지 -->
              <p v-if="errorMessage" class="text-danger small mb-3">
                {{ errorMessage }}
              </p>

              <!-- 버튼 영역 -->
              <div class="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  class="btn btn-light"
                  @click="goBack"
                >
                  취소
                </button>
                <button
                  type="submit"
                  class="btn btn-primary"
                >
                  관리자 생성
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/lib/api'

const router = useRouter()

const form = reactive({
  username: '',
  password: '',
  passwordConfirm: '',
  name: '',
  nickname: '',
  role: '',
  isActive: true,
  affinityPercent: 100,
  initialPoints: 0,
  initialMemo: '',
  tenantId: null,
  affiliatedAdminId: null, // 소속 부본사 ID
})

const errorMessage = ref('')
const isSubmitting = ref(false)
const parentAdmins = ref([]) // 부본사 목록

// 아이디 중복 체크 상태
const usernameCheck = reactive({
  status: 'idle', // idle, checking, available, taken, error
  message: '',
})

// 현재 로그인한 사용자 정보
const currentUser = ref({ id: null, role: '', pointsBalance: 0 })
const totalUserPoints = ref(0)
const tenants = ref([])

// 권한 선택 옵션 (계층 구조 반영)
const availableRoles = computed(() => {
  const myRole = currentUser.value.role
  const roles = []

  
  if (myRole === 'SUPER_ADMIN') {
    roles.push({ value: 'ADMIN', label: '부본사' })
    roles.push({ value: 'VIEWER', label: '총판' })
  }
  
  else if (myRole === 'ADMIN') {
    roles.push({ value: 'VIEWER', label: '총판' })
  }
  
  else if (myRole === 'VIEWER') {
    roles.push({ value: 'VIEWER', label: '총판' })
  }
  return roles
})

const usernameCheckClass = computed(() => {
  switch (usernameCheck.status) {
    case 'available':
      return 'text-success'
    case 'taken':
    case 'error':
      return 'text-danger'
    case 'checking':
      return 'text-muted'
    default:
      return ''
  }
})

const goBack = () => {
  router.push({ name: 'admin-users' })
}

const validate = () => {
  if (currentUser.value.role === 'SUPER_ADMIN' && !form.tenantId) {
    errorMessage.value = '대상 테넌트를 선택해주세요.'
    return false
  }
  if (!form.username || !form.password || !form.passwordConfirm || !form.name || !form.role) {
    errorMessage.value = '필수 항목을 모두 입력해주세요.'
    return false
  }
  if (form.role === 'VIEWER' && currentUser.value.role !== 'VIEWER' && !form.affiliatedAdminId) {
    errorMessage.value = '총판 생성 시 소속될 부본사를 선택해야 합니다.'
    return false
  }
  if (form.password !== form.passwordConfirm) {
    errorMessage.value = '비밀번호와 비밀번호 확인이 일치하지 않습니다.'
    return false
  }
  if (form.password.length < 8) {
    errorMessage.value = '비밀번호는 8자 이상이어야 합니다.'
    return false
  }
  if (usernameCheck.status === 'taken') {
    errorMessage.value = '이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.'
    return false
  }
  errorMessage.value = ''
  return true
}

const checkUsername = async () => {
  if (!form.username) {
    usernameCheck.status = 'idle'
    usernameCheck.message = ''
    return
  }

  usernameCheck.status = 'checking'
  usernameCheck.message = '아이디 중복을 확인 중입니다...'

  try {
    const { data } = await api.post('/admin/users/check-username', { username: form.username })
    if (data.isAvailable) {
      usernameCheck.status = 'available'
      usernameCheck.message = data.message
    } else {
      usernameCheck.status = 'taken'
      usernameCheck.message = data.message
    }
  } catch (error) {
    console.error('Username check failed:', error.response?.data || error.message)
    usernameCheck.status = 'error'
    usernameCheck.message = '아이디 확인 중 오류가 발생했습니다.'
  }
}

const handleSubmit = async () => {
  if (!validate()) return
  if (isSubmitting.value) return

  isSubmitting.value = true
  errorMessage.value = ''

  try {
    const payload = {
      username: form.username,
      password: form.password,
      name: form.name,
      nickname: form.nickname || null,
      role: form.role,
      isActive: form.isActive,
      affinityPercent: form.affinityPercent ?? 100,
      initialPoints: form.initialPoints ?? 0,
      initialMemo: form.initialMemo || null,
      tenantId: currentUser.value.role === 'SUPER_ADMIN' ? form.tenantId : undefined,
    }

    if (form.role === 'VIEWER') {
      payload.affiliatedAdminId = form.affiliatedAdminId
    }

    await api.post('/admin/users', payload)

    alert('관리자가 성공적으로 생성되었습니다.')

    // 성공 시 목록으로 이동
    router.push({ name: 'admin-users' })
  } catch (error) {
    console.error('Failed to create admin:', error.response?.data || error.message)
    const message = error.response?.data?.message || '관리자 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'
    errorMessage.value = message
    alert(`생성 실패: ${message}`)
  } finally {
    isSubmitting.value = false
  }
}

const fetchMyInfo = async () => {
  if (!currentUser.value.id) return
  try {
    const { data } = await api.get(`/admin/users/${currentUser.value.id}`)
    currentUser.value = { ...currentUser.value, ...data }
    localStorage.setItem('admin_profile', JSON.stringify(currentUser.value))
  } catch (error) {
    console.error('Failed to fetch my info', error.response?.data || error.message)
  }
}

const fetchTotalPoints = async () => {
  if (currentUser.value.role !== 'SUPER_ADMIN') return
  try {
    const { data } = await api.get('/admin/stats/total-points')
    totalUserPoints.value = data.total
  } catch (error) {
    console.error('Failed to fetch total points', error.response?.data || error.message)
  }
}

const fetchTenants = async () => {
  try {
    const res = await api.get('/admin/users/tenants')
    console.log('[tenants status]', res.status)
    console.log('[tenants data raw]', res.data)

    // 백엔드가 [ ... ] 또는 { data: [ ... ] } 둘 다 대응
    const list = Array.isArray(res.data) ? res.data : (res.data?.data ?? [])
    tenants.value = list

    console.log('[tenants parsed length]', tenants.value.length)
  } catch (error) {
    console.error(
      'Failed to fetch tenants',
      error.response?.status,
      error.response?.data || error.message
    )
    tenants.value = []
  }
}

const fetchParentAdmins = async () => {
  try {
    const { data } = await api.get('/admin/users', {
      params: { role: 'ADMIN', pageSize: 1000 }
    })
    parentAdmins.value = data.items || []
  } catch (error) {
    console.error(
      'Failed to fetch parent admins',
      error.response?.status,
      error.response?.data || error.message
    )
    parentAdmins.value = []
  }
}

watch(() => form.username, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    usernameCheck.status = 'idle'
  }
})

onMounted(() => {
  const stored = localStorage.getItem('admin_profile')
  if (stored) {
    currentUser.value = JSON.parse(stored)
  }
  
  fetchMyInfo().then(() => {
    if (currentUser.value.role === 'SUPER_ADMIN') {
      fetchTotalPoints()
      fetchTenants()
    }
    // 부본사 목록은 ADMIN 또는 SUPER_ADMIN이 총판을 생성할 때 필요
    if (currentUser.value.role === 'SUPER_ADMIN' || currentUser.value.role === 'ADMIN') {
      fetchParentAdmins()
    }
    // 현재 유저가 총판이면, 생성할 총판의 소속을 자신의 소속으로 고정
    if (currentUser.value.role === 'VIEWER') {
      form.affiliatedAdminId = currentUser.value.affiliatedAdminId
    }
  })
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
  max-width: 960px;
  width: 100%;
}

.admin-card {
  border-radius: 18px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(10px);
}

.section-title {
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #6b7280;
  margin-bottom: 0.75rem;
}
</style>
