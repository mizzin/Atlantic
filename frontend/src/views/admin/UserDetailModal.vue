<template>
  <teleport to="body">
    <div
      v-if="show && user"
      class="udm-overlay"
      @click.self="emitClose"
    >
      <div class="udm-modal card shadow-lg">
        <!-- 헤더 -->
        <div class="udm-header d-flex justify-content-between align-items-start">
          <div>
            <h5 class="mb-1">
              {{ user.name }}
              <span class="text-muted small">(#{{ user.id }})</span>
            </h5>
            <p class="mb-0 text-muted small">
              {{ user.username }} · {{ displayRoleInKorean(user.role) }}
            </p>
          </div>
          <button
            type="button"
            class="btn-close"
            aria-label="Close"
            @click="emitClose"
          ></button>
        </div>

        <!-- 바디 -->
        <div class="udm-body">
          <!-- 상단: 사용자 정보 & 포인트 관리 -->
          <div class="row g-3 mb-3">
            <div class="col-12">
              <div class="udm-card-inner h-100">
                <div class="d-flex justify-content-between align-items-center mb-3">
                  <h6 class="mb-0">기본 정보</h6>
                  <button
                    v-if="canResetPassword"
                    class="btn btn-sm btn-outline-secondary py-0 px-2"
                    style="font-size: 0.75rem;"
                    @click="showPasswordReset = !showPasswordReset"
                  >
                    PW 변경
                  </button>
                </div>

                <div class="small">
                  <div class="row g-3">
                    <!-- 1행: 생성자 ID / 사용자 ID -->
                    <div class="col-6">
                      <div class="d-flex justify-content-between border-bottom pb-1">
                        <span class="udm-info-label">생성자 ID</span>
                        <span class="udm-info-value">{{ user.createdByUsername || '-' }}</span>
                      </div>
                    </div>
                    <div class="col-6">
                      <div class="d-flex justify-content-between border-bottom pb-1">
                        <span class="udm-info-label">사용자 ID</span>
                        <span class="udm-info-value">{{ user.username }}</span>
                      </div>
                    </div>

                    <!-- 2행: 이름(닉네임) / 권한 -->
                    <div class="col-6">
                      <div class="d-flex justify-content-between border-bottom pb-1">
                        <span class="udm-info-label">이름/닉네임</span>
                        <span class="udm-info-value text-truncate" style="max-width: 120px;">
                          {{ user.name }}
                          <span v-if="user.nickname" class="text-muted small">({{ user.nickname }})</span>
                        </span>
                      </div>
                    </div>
                    <div class="col-6">
                      <div class="d-flex justify-content-between border-bottom pb-1">
                        <span class="udm-info-label">권한</span>
                        <span class="udm-info-value">
                          {{ displayRoleInKorean(user.role) }}
                        </span>
                      </div>
                    </div>

                    <!-- 신규: 소속 부본사 -->
                    <div class="col-6" v-if="user.role === 'VIEWER'">
                      <div class="d-flex justify-content-between align-items-center border-bottom pb-1" style="min-height: 31px;">
                        <span class="udm-info-label">소속 부본사</span>
                        <div class="d-flex align-items-center gap-2">
                          <span class="udm-info-value">{{ user.affiliatedAdminUsername || '미지정' }}</span>
                          <button 
                            v-if="canChangeAffiliation" 
                            class="btn btn-sm btn-outline-primary py-0 px-2" 
                            style="font-size: 0.7rem;"
                            @click="showAffiliationModal = true"
                          >
                            소속 변경
                          </button>
                        </div>
                      </div>
                    </div>

                    <!-- 3행: 상태(수정) / 커미션(수정) -->
                    <div class="col-6">
                      <div class="d-flex justify-content-between align-items-center border-bottom pb-1" style="min-height: 31px;">
                        <span class="udm-info-label">상태</span>
                        <div class="d-flex align-items-center gap-2">
                          <span
                            class="badge rounded-pill"
                            :class="user.isActive ? 'udm-badge-active' : 'udm-badge-inactive'"
                          >
                            {{ user.isActive ? 'Active' : 'Inactive' }}
                          </span>
                          <div v-if="canEditStatus" class="form-check form-switch mb-0 min-h-0" style="min-height: auto;">
                            <input
                              class="form-check-input"
                              type="checkbox"
                              role="button"
                              :checked="user.isActive"
                              @change="onUpdateStatus"
                              style="cursor: pointer;"
                            >
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="col-6">
                      <div class="d-flex justify-content-between align-items-center border-bottom pb-1" style="min-height: 31px;">
                        <span class="udm-info-label">커미션 %</span>
                        <span class="udm-info-value">
                          <div v-if="canEditAffinity" class="d-flex align-items-center gap-1 justify-content-end">
                            <input
                              type="number"
                              v-model.number="editAffinityVal"
                              class="form-control udm-input py-0 px-1 text-center"
                              style="width: 65px; height: 22px; font-size: 0.8rem;"
                            />
                            <button class="btn btn-sm btn-light py-0 px-1 border" style="font-size: 0.7rem;" @click="onUpdateAffinity">수정</button>
                          </div>
                          <span v-else>
                            {{ user.affinityPercent }}%
                          </span>
                        </span>
                      </div>
                    </div>

                    <!-- 4행: 현재 포인트 / 포인트 수정 -->
                    <div class="col-6">
                      <div class="d-flex justify-content-between align-items-center pt-1" style="min-height: 34px;">
                        <span class="udm-info-label">현재 테더</span>
                        <span class="udm-info-value fs-6">{{ user.pointsBalance.toLocaleString() }}</span>
                      </div>
                    </div>
                    <div class="col-6" v-if="showPointAdjustmentSection">
                      <div class="d-flex justify-content-between align-items-center pt-1" style="min-height: 34px;">
                        <span class="udm-info-label">테더 조정</span>
                        <div class="d-flex align-items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            v-model.number="pointAdjust"
                            class="form-control udm-input py-0 px-1 text-end"
                            style="width: 80px; height: 26px; font-size: 0.85rem;"
                            placeholder="0"
                            @keydown.enter.prevent="onAdjustPoints('GIVE')"
                          />
                          <button
                            type="button"
                            class="btn btn-sm udm-btn-green text-nowrap py-0 px-2"
                            style="height: 26px; font-size: 0.75rem;"
                            @click="onAdjustPoints('GIVE')"
                            :disabled="!canAdjustPoints"
                          >
                            지급
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm udm-btn-red text-nowrap py-0 px-2"
                            style="height: 26px; font-size: 0.75rem;"
                            @click="onAdjustPoints('TAKE')"
                            :disabled="!canAdjustPoints"
                          >
                            제거
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm udm-btn-primary text-nowrap py-0 px-2"
                            style="height: 26px; font-size: 0.75rem;"
                            @click="onAdjustPoints('ADVANCE_PAYMENT')"
                            :disabled="!canAdvancePayment"
                          >
                            선지급
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- 비밀번호 변경 폼 (토글) -->
                  <div v-if="showPasswordReset" class="mt-3 pt-2 border-top">
                    <div class="d-flex gap-2 align-items-center">
                      <input
                        type="password"
                        v-model="resetPasswordVal"
                        class="form-control udm-input py-1 px-2"
                        placeholder="새 비밀번호 입력"
                        style="font-size: 0.85rem;"
                      />
                      <button
                        type="button"
                        class="btn btn-sm btn-dark text-nowrap"
                        @click="onResetPassword"
                        :disabled="!resetPasswordVal"
                      >
                        변경
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 하단: 메모 -->
          <div class="row g-3">
            <div class="col-12">
              <div class="udm-card-inner">
                <h6 class="mb-3">메모 일지</h6>

                <!-- 새 메모 -->
                <div class="mb-4">
                  <label class="form-label small text-muted mb-1">
                    새 메모 작성
                  </label>
                  <div class="d-flex gap-2">
                    <textarea
                      v-model="newMemo"
                      rows="1"
                      class="form-control udm-input"
                      placeholder="예) 1월 1일: 커미션 +4 증가함."
                      style="resize: none;"
                    ></textarea>
                    <button
                      type="button"
                      class="btn btn-sm udm-btn-primary text-nowrap"
                      @click="onAddMemo"
                      :disabled="!canAddMemo"
                    >
                      메모 추가
                    </button>
                  </div>
                </div>
<!-- ✅ 정산 메모 폼 (추가) -->
<div class="mb-3 p-3 rounded-3" style="background: #f8fafc; border: 1px solid rgba(148, 163, 184, 0.35);">
  <div class="d-flex justify-content-between align-items-center mb-2">
    <label class="form-label small text-muted mb-0">정산 메모</label>
    <button
      type="button"
      class="btn btn-sm udm-btn-primary text-nowrap"
      @click="onAddSettlementMemo"
      :disabled="!canAddSettlementMemo"
      style="height: 28px; font-size: 0.75rem;"
    >
      저장
    </button>
  </div>

  <div class="row g-2">
    <div class="col-12 col-md-4">
      <input
        v-model="settlementName"
        type="text"
        class="form-control udm-input"
        placeholder="이름"
      />
    </div>

    <div class="col-6 col-md-2">
      <input
        v-model.number="settlementDeposit"
        type="number"
        class="form-control udm-input"
        placeholder="입금"
        min="0"
      />
    </div>

    <div class="col-6 col-md-2">
      <input
        v-model.number="settlementWithdraw"
        type="number"
        class="form-control udm-input"
        placeholder="출금"
        min="0"
      />
    </div>

    <div class="col-6 col-md-2">
      <input
        :value="settlementAmountDisplay"
        type="text"
        class="form-control udm-input"
        placeholder="금액(자동)"
        readonly
      />
    </div>

    <div class="col-6 col-md-2">
      <input
        v-model.number="settlementTetherPrice"
        type="number"
        class="form-control udm-input"
        placeholder="테더단가"
        min="0"
      />
    </div>

    <div class="col-6 col-md-2">
      <input
        :value="settlementTotalAmount"
        type="text"
        class="form-control udm-input"
        placeholder="합계(자동)"
        readonly
      />
    </div>
  </div>

  <div class="small text-muted mt-2">
    저장 형식: 이름=... / 입금=... / 출금=... / 금액=... / 테더단가=...
  </div>
</div>

                <!-- 메모 리스트 -->
                <div>
                  <label class="form-label small text-muted mb-1">
                    메모 일지
                  </label>

                  <div class="udm-memo-list">
                    <p
                      v-if="!memos || memos.length === 0"
                      class="text-muted mb-0"
                    >
                      아직 등록된 메모가 없습니다.
                    </p>

                    <ul v-else class="list-unstyled mb-0">
                      <li
                        v-for="memo in memos"
                        :key="memo.id"
                        class="mb-2 pb-2 border-bottom udm-last-border-0"
                      >
                        <div class="d-flex justify-content-between align-items-start">
                          <span class="text-break me-2" style="white-space: pre-wrap;">{{ memo.content }}</span>
                          <div class="d-flex align-items-center">
                            <span class="text-muted small text-nowrap me-2">
                              {{ formatDateTime(memo.createdAt) }}
                            </span>
                            <button 
                              v-if="currentUser.role === 'SUPER_ADMIN'" 
                              @click="onDeleteMemo(memo.id)" 
                              class="btn btn-sm btn-outline-danger py-0 px-1" 
                              style="font-size: 0.6rem; line-height: 1;"
                              title="Delete memo"
                            >
                              &times;
                            </button>
                          </div>
                        </div>
                        <div v-if="currentUser.role === 'SUPER_ADMIN'" class="text-muted mt-1">
                          <small>by {{ memo.createdByName || 'Unknown' }}</small>
                        </div>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 푸터 -->
        <div class="udm-footer d-flex justify-content-between align-items-center">
          <div>
            <button
              v-if="canDeleteUser"
              type="button"
              class="btn btn-outline-danger"
              @click="onDeleteUser"
            >
              계정 삭제
            </button>
          </div>
          <button type="button" class="btn btn-light" @click="emitClose">닫기</button>
        </div>
      </div>
    </div>

    <!-- 소속 변경 모달 -->
    <div
      v-if="showAffiliationModal"
      class="udm-overlay"
      @click.self="showAffiliationModal = false"
    >
      <div class="card shadow" style="width: 400px;">
        <div class="card-body">
          <h6 class="card-title">소속 부본사 변경</h6>
          <p class="small text-muted">
            총판 '{{ user.username }}'의 소속을 변경합니다.
          </p>
          <div class="mb-3">
            <label class="form-label small">새 부본사</label>
            <select v-model="selectedAffiliationId" class="form-select">
              <option :value="null" disabled>부본사 선택</option>
              <option v-for="admin in parentAdmins" :key="admin.id" :value="admin.id">
                {{ admin.username }} ({{ admin.name }})
              </option>
            </select>
          </div>
          <div class="d-flex justify-content-end gap-2">
            <button type="button" class="btn btn-light" @click="showAffiliationModal = false">취소</button>
            <button type="button" class="btn btn-primary" @click="onUpdateAffiliation">저장</button>
          </div>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup>
import { computed, ref, watch, onMounted } from 'vue'
// ✅ 정산 메모 폼 상태 (추가)
const settlementName = ref('')
const settlementDeposit = ref(0)
const settlementWithdraw = ref(0)
const settlementTetherPrice = ref(0)

// ✅ 금액(자동 계산): 입금 - 출금
const settlementAmount = computed(() => {
  const d = Number(settlementDeposit.value) || 0
  const w = Number(settlementWithdraw.value) || 0
  return d - w
})

// 화면 표시용(그대로 숫자 보여주기)
const settlementAmountDisplay = computed(() => formatNumberWithCommas(settlementAmount.value))

// ✅ 합계(테더단가 기준)
// ✅ (1) 기존 합계(숫자): (입금-출금) / 테더단가
const settlementTotalAmountNumber = computed(() => {
  const amount = Number(settlementAmount.value) || 0
  const tetherPrice = Number(settlementTetherPrice.value) || 0
  if (!tetherPrice) return 0
  return amount / tetherPrice
})

// (2) 호감도 적용 합계(숫자)
const settlementTotalAmountWithAffinityNumber = computed(() => {
  const base = Number(settlementTotalAmountNumber.value) || 0

  // ✅ 대상 계정(user)의 호감도%로 변경
const affinityPercent = Number(props.user?.affinityPercent) || 0

  return base * (affinityPercent / 100)
})

// ✅ 표시용(문자열, 콤마 + 소수점 2자리)
const settlementTotalAmount = computed(() => {
  return formatNumberWithCommas(Number(settlementTotalAmountWithAffinityNumber.value).toFixed(2))
})


const formatNumberWithCommas = (num) => {
  if (num === null || num === undefined || num === '') return ''
  const n = Number(num)
  if (Number.isNaN(n)) return String(num)
  return n.toLocaleString('ko-KR')
}

// ✅ 폼 저장 가능 여부 (기존 canAddMemo와 동일 권한 + 폼 유효성)
const canAddSettlementMemo = computed(() => {
  if (!props.user || !props.currentUser) return false

  // 권한은 기존 canAddMemo 로직과 동일하게 맞춤
  const role = props.currentUser.role
  const isSelf = props.currentUser.id === props.user.id
  const isAffiliated = (role === 'ADMIN' && props.user.role === 'VIEWER' && props.user.affiliatedAdminId === props.currentUser.id)
  const canByRole = (role === 'SUPER_ADMIN') || isSelf || isAffiliated
  if (!canByRole) return false

  // 최소 입력 규칙: 이름 필수 + (입금/출금 중 하나라도 입력되었거나 단가 입력)
  const nameOk = settlementName.value.trim().length > 0
  const hasMoneyInput =
    (Number(settlementDeposit.value) || 0) !== 0 ||
    (Number(settlementWithdraw.value) || 0) !== 0 ||
    (Number(settlementTetherPrice.value) || 0) !== 0

  return nameOk && hasMoneyInput
})

const onAddSettlementMemo = () => {
  console.log('target user affinity', props.user?.username, props.user?.affinityPercent)
console.log('currentUser affinity', props.currentUser?.username, props.currentUser?.affinityPercent)

  if (!canAddSettlementMemo.value) return
const affinityPercent = Number(props.currentUser?.affinityPercent) || 0

  const name = settlementName.value.trim()
  const deposit = Number(settlementDeposit.value) || 0
  const withdraw = Number(settlementWithdraw.value) || 0
  const amount = settlementAmount.value
  const tetherPrice = Number(settlementTetherPrice.value) || 0
const totalAmount = settlementTotalAmount.value // (호감도 적용 합계: 표시용)
const baseTotal = formatNumberWithCommas(settlementTotalAmountNumber.value.toFixed(2)) // 기존합계 표시용

  // ✅ 저장 텍스트 포맷 (DB 컬럼 추가 없이 memo.content로 저장됨)
  const text =
  `이름=${name} / 입금=${formatNumberWithCommas(deposit)} / 출금=${formatNumberWithCommas(withdraw)} / 금액=${formatNumberWithCommas(amount)} / 테더단가=${formatNumberWithCommas(tetherPrice)} / 기존합계=${baseTotal} /  합계=${totalAmount}`
  // 기존 메모 저장 파이프라인 재사용
  emit('add-memo', text)

  // 초기화
  settlementName.value = ''
  settlementDeposit.value = 0
  settlementWithdraw.value = 0
  settlementTetherPrice.value = 0
}

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  user: {
    type: Object,
    default: null,
  },
  memos: {
    type: Array,
    default: () => [],
  },
  currentUser: {
    type: Object,
    default: () => ({ id: 0, role: 'VIEWER', name: 'Guest' }),
  },
  parentAdmins: {
    type: Array,
    default: () => [],
  }
})

onMounted(() => {
    console.log('UserDetailModal currentUser on mount:', props.currentUser)
})

watch(() => props.currentUser, (newVal) => {
    console.log('UserDetailModal currentUser updated:', newVal)
}, { deep: true })

const emit = defineEmits(['close', 'add-memo', 'adjust-points', 'update-affinity', 'update-status', 'reset-password', 'delete-user', 'update-affiliation', 'delete-memo'])

const newMemo = ref('')
const pointAdjust = ref(0)
const editAffinityVal = ref(0)

// 비밀번호 변경 관련
const showPasswordReset = ref(false)
const resetPasswordVal = ref('')

// 소속 변경 관련
const showAffiliationModal = ref(false)
const selectedAffiliationId = ref(null)


watch(() => props.user, (newUser) => {
  if (newUser) {
    editAffinityVal.value = newUser.affinityPercent
    // 모달이 열릴 때 현재 소속 ID로 기본값 설정
    selectedAffiliationId.value = newUser.affiliatedAdminId
  }
})

const emitClose = () => {
  emit('close')
  newMemo.value = ''
  pointAdjust.value = 0
  showPasswordReset.value = false
  resetPasswordVal.value = ''
  showAffiliationModal.value = false // 모달 닫기
    settlementName.value = ''
  settlementDeposit.value = 0
  settlementWithdraw.value = 0
  settlementTetherPrice.value = 0
}

const canAddMemo = computed(() => {
  if (!props.user || !props.currentUser || newMemo.value.trim().length === 0) return false;

  // SUPER_ADMIN은 항상 메모 추가 가능
  if (props.currentUser.role === 'SUPER_ADMIN') return true;

  // 일반 관리자 (ADMIN/VIEWER): 본인이거나, 자신에게 소속된 총판인 경우에만 메모 추가 가능 (created_by 조건 제거)
  const isSelf = props.currentUser.id === props.user.id;
  const isAffiliated = (props.currentUser.role === 'ADMIN' && props.user.role === 'VIEWER' && props.user.affiliatedAdminId === props.currentUser.id);

  return isSelf || isAffiliated;
})

const onAddMemo = () => {
  if (!canAddMemo.value) return
  emit('add-memo', newMemo.value.trim())
  newMemo.value = ''
}

const canAdjustPoints = computed(() => {
  if (!props.user || !props.currentUser) return false;
  if (Number(pointAdjust.value) <= 0) return false;

  // Case 1: Current user is SUPER_ADMIN
  if (props.currentUser.role === 'SUPER_ADMIN') {
    // SUPER_ADMIN can adjust their own points.
    // SUPER_ADMIN can adjust points for ADMIN/VIEWER users.
    // SUPER_ADMIN cannot adjust points for *other* SUPER_ADMIN users.
    if (props.user.role === 'SUPER_ADMIN' && props.user.id !== props.currentUser.id) {
      return false; // Cannot adjust other SUPER_ADMINs
    }
    return true; // Can adjust own points or non-SUPER_ADMINs
  }

  // Case 2: Current user is not SUPER_ADMIN (ADMIN or VIEWER)
  // Non-SUPER_ADMIN cannot adjust their own points.
  if (props.currentUser.id === props.user.id) {
    return false;
  }

  // ADMIN can adjust points for affiliated VIEWERs.
  const isAffiliated = (
    props.currentUser.role === 'ADMIN' &&
    props.user.role === 'VIEWER' &&
    props.user.affiliatedAdminId === props.currentUser.id
  );
  return isAffiliated;
});

const canAdvancePayment = computed(() => {
  if (!props.user || !props.currentUser) return false;
  // SUPER_ADMIN만 선지급 가능
  if (props.currentUser.role !== 'SUPER_ADMIN') return false;
  // 자기 자신은 선지급 불가
  if (props.currentUser.id === props.user.id) return false;
  // 금액은 0보다 커야 함 (UI에서 양수 입력 후 내부적으로 음수 처리)
  if (Number(pointAdjust.value) <= 0) return false;
  // 다른 SUPER_ADMIN 계정에는 선지급 불가
  if (props.user.role === 'SUPER_ADMIN' && props.user.id !== props.currentUser.id) return false;

  return true;
});

const showPointAdjustmentSection = computed(() => {
  if (!props.user || !props.currentUser) return false;

  // SUPER_ADMIN은 항상 이 섹션을 볼 수 있습니다.
  if (props.currentUser.role === 'SUPER_ADMIN') {
    return true;
  }

  // SUPER_ADMIN이 아닌 경우, 본인 계정을 보고 있을 때는 섹션을 숨깁니다.
  // 다른 계정을 보고 있을 때는 섹션을 보여줍니다.
  return props.currentUser.id !== props.user.id;
});
const canEditStatus = computed(() => {
  if (!props.user || !props.currentUser) return false
  // 다른 대장(SUPER_ADMIN) 계정은 수정 불가
  if (props.user.role === 'SUPER_ADMIN' && props.user.id !== props.currentUser.id) return false
  // 대장(SUPER_ADMIN)은 모든 계정 수정 가능
  if (props.currentUser.role === 'SUPER_ADMIN') return true
  // 본인이 생성한 계정만 수정 가능
  return props.user.createdById === props.currentUser.id
})

const canChangeAffiliation = computed(() => {
  if (!props.user || !props.currentUser) return false
  // SUPER_ADMIN만, 총판(VIEWER) 계정에 한해 변경 가능
  return props.currentUser.role === 'SUPER_ADMIN' && props.user.role === 'VIEWER'
})

const canEditAffinity = computed(() => {
  // 다른 대장(SUPER_ADMIN) 계정은 수정 불가
  if (props.user && props.user.role === 'SUPER_ADMIN' && props.user.id !== props.currentUser.id) return false
  // 대장만 커미션(%) 수정 가능
  return props.currentUser && props.currentUser.role === 'SUPER_ADMIN'
})

const canResetPassword = computed(() => {
  // 다른 대장(SUPER_ADMIN) 계정은 수정 불가
  if (props.user && props.user.role === 'SUPER_ADMIN' && props.user.id !== props.currentUser.id) return false
  // 대장만 비밀번호 변경 가능
  return props.currentUser && props.currentUser.role === 'SUPER_ADMIN'
})

const canDeleteUser = computed(() => {
  // 대장만 삭제 가능
  if (!props.currentUser || props.currentUser.role !== 'SUPER_ADMIN') return false
  // 자기 자신은 삭제 불가
  if (props.user && props.user.id === props.currentUser.id) return false
  // 다른 대장(SUPER_ADMIN) 삭제 불가
  if (props.user && props.user.role === 'SUPER_ADMIN') return false
  
  return true
})

const onAdjustPoints = type => {
  let canProceed = false;
  if (type === 'GIVE' || type === 'TAKE') {
    canProceed = canAdjustPoints.value;
  } else if (type === 'ADVANCE_PAYMENT') {
    canProceed = canAdvancePayment.value;
  }

  if (!canProceed) return;

  emit('adjust-points', { type, amount: Number(pointAdjust.value) });
  pointAdjust.value = 0;
}

const onUpdateStatus = () => {
  // 현재 상태 반전하여 emit
  emit('update-status', !props.user.isActive)
}

const onUpdateAffiliation = () => {
  if (!selectedAffiliationId.value) {
    alert('새로운 부본사를 선택해주세요.')
    return
  }
  if (selectedAffiliationId.value === props.user.affiliatedAdminId) {
    alert('현재 소속과 동일한 부본사입니다.')
    return
  }
  emit('update-affiliation', selectedAffiliationId.value)
  showAffiliationModal.value = false
}

const onUpdateAffinity = () => {
  emit('update-affinity', Number(editAffinityVal.value))
}

const onResetPassword = () => {
  if (!resetPasswordVal.value) return
  emit('reset-password', resetPasswordVal.value)
  resetPasswordVal.value = ''
  showPasswordReset.value = false
}

const onDeleteUser = () => {
  emit('delete-user')
}

const onDeleteMemo = (memoId) => {
  if (confirm('이 메모를 정말로 삭제하시겠습니까?')) {
    emit('delete-memo', memoId)
  }
}

const displayRoleInKorean = (role) => {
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

</script>

<style scoped>
/* 전체 오버레이 */
.udm-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.5rem 1rem;
}

/* 모달 카드 */
.udm-modal {
  max-width: 960px;
  width: 100%;
  max-height: 100%;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: radial-gradient(circle at top left, #ffffff 0%, #f7f5ff 40%, #f9fbff 100%);
}

/* 섹션 패딩 */
.udm-header {
  padding: 1rem 1.5rem 0.5rem;
  border-bottom: 1px solid rgba(226, 232, 240, 0.8);
}

.udm-body {
  padding: 1rem 1.5rem;
  overflow-y: auto;
}

.udm-footer {
  padding: 0.75rem 1.5rem 1rem;
  border-top: 1px solid rgba(226, 232, 240, 0.8);
}

/* 내부 카드 */
.udm-card-inner {
  border-radius: 14px;
  padding: 0.9rem 1rem;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(226, 232, 240, 0.9);
}

.udm-info-label {
  color: #9ca3af;
}

.udm-info-value {
  color: #111827;
  font-weight: 500;
}

/* ===== 게임 느낌 인풋 & 버튼 ===== */.udm-input {
  background: #ffffff;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.5);
  color: #111827;
  font-size: 0.85rem;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.08s ease;
}

.udm-input::placeholder {
  color: #9ca3af;
}

.udm-input:focus {
  outline: none;
  border-color: #8b5cf6; /* 보라 포인트 */
  box-shadow:
    0 0 0 1px rgba(139, 92, 246, 0.35),
    0 10px 24px rgba(55, 65, 81, 0.18);
  transform: translateY(-1px);
}

/* 메인 액션 버튼 (메모 추가) */
.udm-btn-primary {
  border-radius: 999px;
  border: none;
  padding-inline: 1.2rem;
  background-image: linear-gradient(135deg, #4f46e5, #a855f7);
  color: #ffffff;
  font-weight: 500;
  box-shadow: 0 10px 30px rgba(59, 130, 246, 0.45);
}

.udm-btn-primary:disabled {
  opacity: 0.5;
  box-shadow: none;
}

.udm-btn-primary:not(:disabled):hover {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

/* 포인트 버튼 – 게임 HUD 느낌 */
.udm-btn-green {
  border-radius: 999px;
  padding-inline: 1rem;
  border: none;
  background-image: linear-gradient(135deg, #22c55e, #4ade80);
  color: #022c22;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(34, 197, 94, 0.45);
}

.udm-btn-red {
  border-radius: 999px;
  padding-inline: 1rem;
  border: none;
  background-image: linear-gradient(135deg, #fb7185, #f97316);
  color: #7f1d1d;
  font-weight: 600;
  box-shadow: 0 8px 20px rgba(248, 113, 113, 0.45);
}

.udm-btn-green:disabled,
.udm-btn-red:disabled {
  opacity: 0.5;
  box-shadow: none;
}

.udm-btn-green:not(:disabled):hover,
.udm-btn-red:not(:disabled):hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

/* 메모 리스트 박스 */
.udm-memo-list {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #f8fafc;
  max-height: 320px;
  overflow-y: auto;
  padding: 0.65rem 0.75rem;
}

/* 상태 뱃지 */
.udm-badge-active {
  background: #22c55e;
  color: #ffffff;
}
.udm-badge-inactive {
  background: #ef4444;
  color: #ffffff;
}

/* 마지막 border 제거 */
.udm-last-border-0:last-child {
  border-bottom: 0 !important;
}

/* 모바일 대응 */
@media (max-width: 768px) {
  .udm-overlay {
    padding: 1rem;
  }

  .udm-modal {
    max-width: 100%;
    max-height: 100vh;
  }

  .udm-body {
    padding: 0.75rem 1rem;
  }

  .udm-header,
  .udm-footer {
    padding-inline: 1rem;
  }
}
</style>
