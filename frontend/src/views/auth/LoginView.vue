<template>
  <div class="login-bg d-flex align-items-center justify-content-center min-vh-100">
    <!-- ✨ 배경 효과 레이어 (테넌트별 분기) -->
    <div class="bg-effects">
      <!-- A: Rotating Orbs (기본) -->
      <div v-if="themeType === 'a'" class="effect-orbs">
        <div class="orb orb-1"></div>
        <div class="orb orb-2"></div>
      </div>

      <!-- B: Rising Squares (Tech) -->
      <ul v-if="themeType === 'b'" class="effect-squares">
        <li v-for="n in 10" :key="n"></li>
      </ul>

      <!-- C: Floating Bokeh (Warm) -->
      <div v-if="themeType === 'c'" class="effect-bokeh">
        <span v-for="n in 20" :key="n" :style="randomBokehStyle()"></span>
      </div>

      <!-- D: Retro Grid (Kitsch) -->
      <div v-if="themeType === 'd'" class="effect-retro">
        <div class="retro-grid"></div>
      </div>
    </div>


    <div class="container-sm login-card-wrapper">
      <div class="row justify-content-center">
        <div class="col-12 col-md-8 col-lg-5">
          <div class="glass-card shadow-lg p-4 p-md-5">
            <!-- 로고/타이틀 영역 -->
            <div class="text-center mb-4">
              <div class="brand-icon mx-auto mb-3 d-flex align-items-center justify-content-center">
                <i class="bi bi-lightning-charge-fill"></i>
              </div>
              <h2 class="fw-bold mb-1 text-white">Welcome back</h2>
  
            </div>


            <!-- 로그인 폼 -->
            <form @submit.prevent="onSubmit">
              <div class="mb-3">
                <label class="form-label text-white-50 small">관리자 ID</label>
                <input
                  v-model="username"
                  type="text"
                  class="form-control form-control-lg input-neo"
                  placeholder="admin001"
                  required
                />
              </div>

              <div class="mb-2">
                <label class="form-label text-white-50 small">Password</label>
                <input
                  v-model="password"
                  type="password"
                  class="form-control form-control-lg input-neo"
                  placeholder="••••••••"
                  required
                />
              </div>

          

              <button type="submit" class="btn btn-gradient w-100 btn-lg mb-3">
                Sign in to dashboard
              </button>

              <p class="text-center text-white-50 small mb-0">
                  오늘도 화이팅
                <span class="fw-semibold text-gradient">Admin V1</span>.
                <div v-if="error" class="alert alert-danger py-2 mt-3">
                      {{ error }}
                    </div>
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue"
import { useRouter } from "vue-router"
import { adminLogin } from "@/services/adminAuth"

const router = useRouter()

const username = ref("")
const password = ref("")
const loading = ref(false)
const error = ref("")
const themeType = ref('a') // 'a', 'b', 'c', 'd'

async function onSubmit() {
  error.value = ""
  if (!username.value || !password.value) {
    error.value = "username / password 입력해줘."
    return
  }

  loading.value = true
  try {
    const data = await adminLogin(username.value, password.value)

    // 토큰/관리자정보 저장
    localStorage.setItem("admin_token", data.token)
    localStorage.setItem("admin_profile", JSON.stringify(data.admin))

    // 로그인 후 이동 (원하는 관리자 홈으로)
    router.push("/admin/users") 
  } catch (e) {
    error.value =
      e?.response?.data?.message ||
      "Login failed. username/password 확인해줘."
  } finally {
    loading.value = false
  }
}

// Tenant C 보케 랜덤 스타일 생성
function randomBokehStyle() {
  const size = Math.random() * 20 + 10 + 'px'
  const left = Math.random() * 100 + '%'
  const duration = Math.random() * 15 + 10 + 's'
  const delay = Math.random() * 5 + 's'
  return { width: size, height: size, left: left, animationDuration: duration, animationDelay: delay }
}

// ✅ 테넌트별 테마 색상 적용
onMounted(() => {
  const root = document.documentElement

  const hostname = window.location.hostname.toLowerCase().replace(/^www\./, '')

  const domainToTheme = {
    'oceanmeadowplain.com': 'a',
    'pacificgrasshorizon.com': 'b',
    'vintageapplehue.com': 'c',
    'yellowelephantpocket.com': 'd',
  }

  const t = domainToTheme[hostname] || 'a'
  themeType.value = t

  if (t === 'b') {
    root.style.setProperty('--login-accent-1', 'rgba(3, 199, 90, 0.4)')
    root.style.setProperty('--login-accent-2', 'rgba(255, 255, 255, 0.1)')
    root.style.setProperty('--login-accent-3', 'rgba(3, 199, 90, 0.2)')
    root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #0f1f15 0%, #034f24 100%)')
    root.style.setProperty('--btn-grad-start', '#03C75A')
    root.style.setProperty('--btn-grad-mid', '#03C75A')
    root.style.setProperty('--btn-grad-end', '#029f48')
  } else if (t === 'c') {
    root.style.setProperty('--login-accent-1', 'rgba(254, 229, 0, 0.3)')
    root.style.setProperty('--login-accent-2', 'rgba(60, 30, 30, 0.4)')
    root.style.setProperty('--login-accent-3', 'rgba(254, 229, 0, 0.2)')
    root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #1e1205 0%, #3c1e1e 100%)')
    root.style.setProperty('--btn-grad-start', '#FEE500')
    root.style.setProperty('--btn-grad-mid', '#FEE500')
    root.style.setProperty('--btn-grad-end', '#e8d100')
  } else if (t === 'd') {
    root.style.setProperty('--login-accent-1', 'rgba(255, 0, 204, 0.6)')
    root.style.setProperty('--login-accent-2', 'rgba(0, 255, 255, 0.6)')
    root.style.setProperty('--login-accent-3', 'rgba(255, 255, 0, 0.6)')
    root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #ff00cc 0%, #333399 50%, #00ffff 100%)')
    root.style.setProperty('--btn-grad-start', '#ff00cc')
    root.style.setProperty('--btn-grad-mid', '#ffff00')
    root.style.setProperty('--btn-grad-end', '#00ffff')
  }
})
// ✅ 로컬용 테넌트별 테마 색상 적용 onMounted(() => { const host = window.location.hostname.split('.')[0].toLowerCase() // a, b, c, d const root = document.documentElement // 테마 타입 설정 (배경 효과 분기용) if (['a', 'b', 'c', 'd'].includes(host)) { themeType.value = host } else { themeType.value = 'a' } if (host === 'b') { // Tenant B: Naver Style (Green) root.style.setProperty('--login-accent-1', 'rgba(3, 199, 90, 0.4)') root.style.setProperty('--login-accent-2', 'rgba(255, 255, 255, 0.1)') root.style.setProperty('--login-accent-3', 'rgba(3, 199, 90, 0.2)') root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #0f1f15 0%, #034f24 100%)') // Dark Green Base root.style.setProperty('--btn-grad-start', '#03C75A') root.style.setProperty('--btn-grad-mid', '#03C75A') root.style.setProperty('--btn-grad-end', '#029f48') } else if (host === 'c') { // Tenant C: Kakao Style (Yellow/Brown) root.style.setProperty('--login-accent-1', 'rgba(254, 229, 0, 0.3)') root.style.setProperty('--login-accent-2', 'rgba(60, 30, 30, 0.4)') root.style.setProperty('--login-accent-3', 'rgba(254, 229, 0, 0.2)') root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #1e1205 0%, #3c1e1e 100%)') // Dark Brown Base root.style.setProperty('--btn-grad-start', '#FEE500') root.style.setProperty('--btn-grad-mid', '#FEE500') root.style.setProperty('--btn-grad-end', '#e8d100') } else if (host === 'd') { // Tenant D: Kitsch Style (Neon/Pop) root.style.setProperty('--login-accent-1', 'rgba(255, 0, 204, 0.6)') root.style.setProperty('--login-accent-2', 'rgba(0, 255, 255, 0.6)') root.style.setProperty('--login-accent-3', 'rgba(255, 255, 0, 0.6)') root.style.setProperty('--login-bg-base', 'linear-gradient(135deg, #ff00cc 0%, #333399 50%, #00ffff 100%)') root.style.setProperty('--btn-grad-start', '#ff00cc') root.style.setProperty('--btn-grad-mid', '#ffff00') root.style.setProperty('--btn-grad-end', '#00ffff') } })
</script>
<style scoped>
.login-bg {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 0% 0%, var(--login-accent-1, rgba(255, 0, 153, 0.4)), transparent 55%),
    radial-gradient(circle at 100% 0%, var(--login-accent-2, rgba(0, 255, 255, 0.5)), transparent 55%),
    radial-gradient(circle at 0% 100%, var(--login-accent-3, rgba(255, 255, 0, 0.45)), transparent 60%),
    var(--login-bg-base, linear-gradient(135deg, #1b0a3a 0%, #341673 30%, #1b6adf 65%, #00c6ff 100%));
}

.bg-effects {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.login-card-wrapper {
  position: relative;
  z-index: 1;
}

.glass-card {
  background: rgba(10, 8, 30, 0.88);
  border-radius: 1.5rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.6),
    0 0 0 1px rgba(255, 255, 255, 0.05);
}

.brand-icon {
  width: 56px;
  height: 56px;
  border-radius: 1.1rem;
  background: conic-gradient(from 140deg, #ff6fd8, #ffc05c, #00f2fe, #ff6fd8);
  color: #0b0c1d;
  font-size: 1.6rem;
  box-shadow: 0 0 24px rgba(255, 255, 255, 0.5);
}

/* 탭 버튼 */
.login-tabs {
  background: rgba(255, 255, 255, 0.03);
  border-radius: 999px;
  padding: 3px;
}

.tab-btn {
  border: none;
  border-radius: 999px;
  padding: 0.45rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.6);
  background: transparent;
  transition: all 0.2s ease;
}

.tab-btn.active {
  background: linear-gradient(135deg, #ff6fd8, #ffc05c);
  color: #111;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
}

.tab-btn:disabled {
  opacity: 0.5;
}

/* 인풋 네온 느낌 */
.input-neo {
  background: rgba(10, 8, 30, 0.85);
  border-radius: 0.9rem;
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #fff;
  box-shadow: 0 0 0 0 rgba(0, 255, 255, 0.25);
  transition: all 0.18s ease;
}

.input-neo:focus {
  background: rgba(10, 8, 30, 0.95);
  color: #fff;
  border-color: rgba(0, 255, 255, 0.9);
  box-shadow:
    0 0 0 1px rgba(0, 255, 255, 0.5),
    0 0 18px rgba(0, 255, 255, 0.35);
}

/* 그라데이션 버튼 */
.btn-gradient {
  border: none;
  border-radius: 999px;
  background-image: linear-gradient(135deg, var(--btn-grad-start, #ff6fd8) 0%, var(--btn-grad-mid, #ffc05c) 40%, var(--btn-grad-end, #00f2fe) 100%);
  color: #111;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.6),
    0 0 18px rgba(255, 255, 255, 0.4);
  transition: transform 0.12s ease, box-shadow 0.12s ease, filter 0.12s ease;
}

.btn-gradient:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.75),
    0 0 24px rgba(255, 255, 255, 0.6);
}

.btn-gradient:active {
  transform: translateY(1px) scale(0.99);
  box-shadow:
    0 6px 16px rgba(0, 0, 0, 0.7),
    0 0 16px rgba(255, 255, 255, 0.4);
}

/* 그라데이션 텍스트 */
.text-gradient {
  background: linear-gradient(120deg, #ff9a9e, #fad0c4, #a18cd1);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

/* 작은 화면 대응 */
@media (max-width: 576px) {
  .glass-card {
    padding: 1.75rem !important;
    border-radius: 1.2rem;
  }

  .brand-icon {
    width: 50px;
    height: 50px;
    font-size: 1.4rem;
  }
}

/* =========================================
   ✨ 테넌트별 배경 애니메이션 효과
   ========================================= */

/* --- A: Rotating Orbs (기본) --- */
.effect-orbs .orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.6;
  animation: floatOrb 10s ease-in-out infinite alternate;
}
.effect-orbs .orb-1 {
  width: 300px; height: 300px;
  background: #ff6fd8;
  top: 10%; left: 60%;
}
.effect-orbs .orb-2 {
  width: 350px; height: 350px;
  background: #37ffb2;
  bottom: -10%; left: 5%;
  animation-duration: 14s;
}
@keyframes floatOrb {
  0% { transform: translate(0, 0) rotate(0deg); }
  100% { transform: translate(-30px, 40px) rotate(20deg); }
}

/* --- B: Rising Squares (Tech/Green) --- */
.effect-squares {
  position: absolute;
  top: 0; left: 0; width: 100%; height: 100%;
  overflow: hidden;
  margin: 0; padding: 0;
}
.effect-squares li {
  position: absolute;
  display: block;
  list-style: none;
  width: 20px; height: 20px;
  background: rgba(255, 255, 255, 0.15);
  bottom: -150px;
  animation: riseUp 25s linear infinite;
}
.effect-squares li:nth-child(1) { left: 25%; width: 80px; height: 80px; animation-delay: 0s; }
.effect-squares li:nth-child(2) { left: 10%; width: 20px; height: 20px; animation-delay: 2s; animation-duration: 12s; }
.effect-squares li:nth-child(3) { left: 70%; width: 20px; height: 20px; animation-delay: 4s; }
.effect-squares li:nth-child(4) { left: 40%; width: 60px; height: 60px; animation-delay: 0s; animation-duration: 18s; }
.effect-squares li:nth-child(5) { left: 65%; width: 20px; height: 20px; animation-delay: 0s; }
.effect-squares li:nth-child(6) { left: 75%; width: 110px; height: 110px; animation-delay: 3s; }
.effect-squares li:nth-child(7) { left: 35%; width: 150px; height: 150px; animation-delay: 7s; }
.effect-squares li:nth-child(8) { left: 50%; width: 25px; height: 25px; animation-delay: 15s; animation-duration: 45s; }
.effect-squares li:nth-child(9) { left: 20%; width: 15px; height: 15px; animation-delay: 2s; animation-duration: 35s; }
.effect-squares li:nth-child(10){ left: 85%; width: 150px; height: 150px; animation-delay: 0s; animation-duration: 11s; }

@keyframes riseUp {
  0% { transform: translateY(0) rotate(0deg); opacity: 1; border-radius: 0; }
  100% { transform: translateY(-1000px) rotate(720deg); opacity: 0; border-radius: 50%; }
}

/* --- C: Floating Bokeh (Warm/Yellow) --- */
.effect-bokeh {
  position: absolute;
  width: 100%; height: 100%;
}
.effect-bokeh span {
  position: absolute;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.6) 0%, rgba(255, 229, 0, 0) 70%);
  border-radius: 50%;
  opacity: 0;
  animation: bokehFloat linear infinite;
}
@keyframes bokehFloat {
  0% { transform: translateY(100vh) scale(0.5); opacity: 0; }
  20% { opacity: 0.5; }
  80% { opacity: 0.5; }
  100% { transform: translateY(-10vh) scale(1.2); opacity: 0; }
}

/* --- D: Retro Grid (Kitsch/Neon) --- */
.effect-retro {
  position: absolute;
  width: 100%; height: 100%;
  perspective: 600px;
  overflow: hidden;
}
.retro-grid {
  position: absolute;
  width: 200%; height: 200%;
  left: -50%; top: -50%;
  background-image:
    linear-gradient(rgba(255, 0, 204, 0.3) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 255, 255, 0.3) 1px, transparent 1px);
  background-size: 60px 60px;
  transform: rotateX(45deg);
  animation: gridMove 4s linear infinite;
}
@keyframes gridMove {
  0% { transform: rotateX(45deg) translateY(0); }
  100% { transform: rotateX(45deg) translateY(60px); }
}
</style>
