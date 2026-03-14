<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ReaderCatalogPanel from '../../components/reader/ReaderCatalogPanel.vue'
import { useReader } from '../../composables/useReader'

const reader = useReader()
const catalogVisible = ref(false)
const menuVisible = ref(false)
const scrollTop = ref(0)

const themeClass = computed(() => `theme-${reader.preferences.value.theme}`)
const chapterText = computed(() => reader.activeChapter.value?.content ?? '当前没有内容。')
const chapterBadge = computed(() => {
  const idx = reader.activeChapterIndex.value
  const total = reader.chapterCount.value
  return total > 0 ? `${idx + 1} / ${total}` : ''
})

watch(
  () => reader.activeChapterIndex.value,
  () => {
    scrollTop.value = 0
    menuVisible.value = false
  },
)

function selectChapter(chapterIndex: number) {
  reader.selectChapter(chapterIndex)
  catalogVisible.value = false
}

function prevChapter() {
  const idx = reader.activeChapterIndex.value
  if (idx > 0) reader.selectChapter(idx - 1)
  menuVisible.value = false
}

function nextChapter() {
  const idx = reader.activeChapterIndex.value
  if (idx < reader.chapterCount.value - 1) reader.selectChapter(idx + 1)
  menuVisible.value = false
}
</script>

<template>
  <view :class="['reader-page', themeClass]" @tap="menuVisible = !menuVisible">
    <!-- 章节徽章（右上角） -->
    <view class="chapter-badge">
      <text class="badge-text">{{ chapterBadge }}</text>
    </view>

    <!-- 滚动阅读区 -->
    <scroll-view scroll-y :scroll-top="scrollTop" class="reader-scroll" @tap.stop>
      <view :class="['chapter-inner', themeClass]">
        <text class="chapter-title">{{ reader.activeChapter.value?.title ?? '请选择书籍' }}</text>
        <text class="chapter-text">{{ chapterText }}</text>
      </view>
    </scroll-view>

    <!-- 浮层菜单 -->
    <view v-if="menuVisible" class="menu-overlay" @tap.stop="menuVisible = false">
      <view :class="['menu-panel', themeClass]" @tap.stop>
        <text class="menu-chapter-label">{{ reader.activeChapter.value?.title ?? '' }}</text>
        <view class="menu-actions">
          <button class="menu-btn" @tap="prevChapter">
            <text class="menu-icon">‹</text>
            <text class="menu-label">上一章</text>
          </button>
          <button class="menu-btn" @tap="nextChapter">
            <text class="menu-icon">›</text>
            <text class="menu-label">下一章</text>
          </button>
          <button class="menu-btn" @tap="() => { catalogVisible = true; menuVisible = false }">
            <text class="menu-icon">≡</text>
            <text class="menu-label">目录</text>
          </button>
          <button class="menu-btn" @tap="() => { reader.toggleTheme(); menuVisible = false }">
            <text class="menu-icon">{{ reader.preferences.value.theme === 'paper' ? '🌙' : '☀️' }}</text>
            <text class="menu-label">{{ reader.preferences.value.theme === 'paper' ? '夜间' : '白天' }}</text>
          </button>
          <button class="menu-btn" @tap="uni.navigateBack()">
            <text class="menu-icon">←</text>
            <text class="menu-label">返回</text>
          </button>
        </view>
      </view>
    </view>

    <ReaderCatalogPanel
      :visible="catalogVisible"
      :chapters="reader.activeBook.value?.chapters ?? []"
      :active-chapter-index="reader.activeChapterIndex.value"
      @close="catalogVisible = false"
      @select="selectChapter"
    />
  </view>
</template>

<style scoped lang="scss">
.reader-page {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  transition: background-color 180ms ease;
}

.theme-paper {
  background: linear-gradient(180deg, #f6e8c2 0%, #ecd6aa 100%);
  color: #2b2218;
}

.theme-night {
  background: linear-gradient(180deg, #1a1d23 0%, #111317 100%);
  color: #d7d8db;
}

/* 章节角标 */
.chapter-badge {
  position: absolute;
  top: 48rpx;
  right: 28rpx;
  z-index: 10;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: rgba(0, 0, 0, 0.1);
  pointer-events: none;
}

.badge-text {
  font-size: 22rpx;
  opacity: 0.7;
}

/* 滚动视图 - height: 0 是 flex 子项可滚动的关键 */
.reader-scroll {
  flex: 1;
  height: 0;
}

/* 白底 bug 修复：chapter-inner 继承主题背景色 */
.chapter-inner {
  min-height: 100%;
  padding: 80rpx 48rpx 160rpx;
}

.theme-paper.chapter-inner {
  background: linear-gradient(180deg, #f6e8c2 0%, #ecd6aa 100%);
}

.theme-night.chapter-inner {
  background: linear-gradient(180deg, #1a1d23 0%, #111317 100%);
}

.chapter-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  margin-bottom: 48rpx;
  padding-bottom: 28rpx;
  border-bottom: 2rpx solid rgba(80, 50, 20, 0.18);
}

.theme-night .chapter-title {
  border-bottom-color: rgba(255, 255, 255, 0.1);
}

.chapter-text {
  font-size: 31rpx;
  line-height: 2;
  white-space: pre-wrap;
}

/* 浮层菜单 */
.menu-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.28);
  display: flex;
  align-items: flex-end;
}

.menu-panel {
  width: 100%;
  padding: 28rpx 28rpx 60rpx;
  border-radius: 40rpx 40rpx 0 0;
  animation: slide-up 200ms ease;
}

.theme-paper.menu-panel {
  background: rgba(255, 250, 240, 0.98);
}

.theme-night.menu-panel {
  background: rgba(26, 29, 35, 0.98);
}

.menu-chapter-label {
  display: block;
  font-size: 26rpx;
  opacity: 0.55;
  margin-bottom: 28rpx;
}

.menu-actions {
  display: flex;
  gap: 12rpx;
}

.menu-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 22rpx 8rpx;
  border-radius: 20rpx;
  background: rgba(0, 0, 0, 0.05);
}

.theme-night .menu-btn {
  background: rgba(255, 255, 255, 0.07);
}

.menu-icon {
  font-size: 38rpx;
  line-height: 1;
  font-weight: 300;
}

.menu-label {
  font-size: 22rpx;
  font-weight: 600;
}

@keyframes slide-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>