<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import ReaderBottomBar from '../../components/reader/ReaderBottomBar.vue'
import ReaderCatalogPanel from '../../components/reader/ReaderCatalogPanel.vue'
import { useReader } from '../../composables/useReader'

const reader = useReader()
const catalogVisible = ref(false)
const menuVisible = ref(false)
const scrollTop = ref(0)
const scrollIntoViewTarget = ref('')
const autoAdvancing = ref(false)
const appendingNextChapter = ref(false)
const displayedChapterIndexes = ref<number[]>([])
const preloadedNextChapterIndex = ref<number | null>(null)
const progressOnlyUpdate = ref(false)
const readerViewportHeight = ref(0)
const chapterMetrics = ref<Array<{ chapterIndex: number; title: string; start: number; end: number }>>([])
const currentChapterLabel = ref('')
const chapterProgressValue = ref(0)
const overallProgressValue = ref(0)
const instance = getCurrentInstance()
let _active = true
onUnmounted(() => {
  _active = false
})

const themeClass = computed(() => `theme-${reader.preferences.value.theme}`)
const chapterBadge = computed(() => {
  const idx = reader.activeChapterIndex.value
  const total = reader.chapterCount.value
  return total > 0 ? `${idx + 1} / ${total}` : ''
})
const displayedChapters = computed(() => {
  const chapters = reader.activeBook.value?.chapters ?? []

  return displayedChapterIndexes.value
    .map((chapterIndex, order) => {
      const chapter = chapters[chapterIndex]
      if (!chapter) {
        return null
      }

      return {
        chapter,
        key: `${chapter.id}-${order}`,
        anchorId: `chapter-section-${order}`,
        chapterIndex,
      }
    })
    .filter(
      (item): item is { chapter: NonNullable<typeof reader.activeChapter.value>; key: string; anchorId: string; chapterIndex: number } => Boolean(item),
    )
})

watch(
  () => reader.activeChapterIndex.value,
  async (nextIndex) => {
    if (progressOnlyUpdate.value) {
      progressOnlyUpdate.value = false
      autoAdvancing.value = false
      return
    }

    if (appendingNextChapter.value) {
      trimOldChaptersIfNeeded()
      displayedChapterIndexes.value = [...displayedChapterIndexes.value, nextIndex]
      appendingNextChapter.value = false
      autoAdvancing.value = false
      return
    }

    preloadedNextChapterIndex.value = null
    displayedChapterIndexes.value = [nextIndex]
    scrollTop.value = 0
    scrollIntoViewTarget.value = 'chapter-top'
    menuVisible.value = false
    autoAdvancing.value = false
    await nextTick()
    scrollIntoViewTarget.value = ''
  },
  { immediate: true },
)

function toggleMenu() {
  menuVisible.value = !menuVisible.value
}

function handleScroll(event: { detail?: { scrollTop?: number } }) {
  scrollTop.value = event.detail?.scrollTop ?? 0
  updateProgress(scrollTop.value)
  maybePreloadNext(scrollTop.value)
}

function selectChapter(chapterIndex: number) {
  reader.selectChapter(chapterIndex)
  catalogVisible.value = false
}

function handleDeleteChapter(chapterIndex: number) {
  const bookId = reader.activeBook.value?.id
  if (!bookId) return
  reader.deleteChapter(bookId, chapterIndex)
}

function prevChapter() {
  const idx = reader.activeChapterIndex.value
  if (idx > 0) reader.selectChapter(idx - 1)
  menuVisible.value = false
}

function nextChapter() {
  reader.nextChapter()
  menuVisible.value = false
}

function goBack() {
  menuVisible.value = false
  uni.navigateBack()
}

function handleScrollToLower() {
  if (autoAdvancing.value) {
    return
  }

  autoAdvancing.value = true

  if (preloadedNextChapterIndex.value !== null) {
    progressOnlyUpdate.value = true
    reader.selectChapter(preloadedNextChapterIndex.value)
    preloadedNextChapterIndex.value = null
    return
  }

  appendingNextChapter.value = true
  const moved = reader.nextChapter()

  if (!moved) {
    autoAdvancing.value = false
    appendingNextChapter.value = false
  }
}

function maybePreloadNext(currentScrollTop: number): void {
  if (autoAdvancing.value || preloadedNextChapterIndex.value !== null) {
    return
  }

  const metrics = chapterMetrics.value
  if (metrics.length === 0 || readerViewportHeight.value === 0) {
    return
  }

  const lastMetric = metrics[metrics.length - 1]
  const lastChapterHeight = Math.max(lastMetric.end - lastMetric.start, 1)
  const scrolledIntoLast = Math.max(0, currentScrollTop + readerViewportHeight.value - lastMetric.start)
  const lastFraction = scrolledIntoLast / lastChapterHeight

  if (lastFraction < 0.65) {
    return
  }

  const book = reader.activeBook.value
  if (!book) {
    return
  }

  const total = book.chapters.length
  const lastDisplayedIdx =
    displayedChapterIndexes.value[displayedChapterIndexes.value.length - 1] ?? reader.activeChapterIndex.value

  let nextIdx: number
  if (reader.preferences.value.randomMode) {
    let r = lastDisplayedIdx
    let attempts = 0
    while (r === lastDisplayedIdx && total > 1 && attempts < 20) {
      r = Math.floor(Math.random() * total)
      attempts++
    }
    nextIdx = r
  } else {
    nextIdx = lastDisplayedIdx + 1
    if (nextIdx >= total) {
      return
    }
  }

  // If we still ended up with the same index (1-chapter book, or exhausted random attempts), bail out
  if (nextIdx === lastDisplayedIdx) {
    return
  }

  trimOldChaptersIfNeeded()
  preloadedNextChapterIndex.value = nextIdx
  displayedChapterIndexes.value = [...displayedChapterIndexes.value, nextIdx]
}

onMounted(async () => {
  await nextTick()
  measureReaderLayout()
})

watch(displayedChapters, async () => {
  await nextTick()
  measureReaderLayout()
})

// Reset reader when chapters are structurally changed (delete / append)
watch(
  () => reader.activeBook.value?.chapters.length,
  (newLen, oldLen) => {
    if (newLen === undefined || newLen === oldLen) return
    progressOnlyUpdate.value = false
    appendingNextChapter.value = false
    preloadedNextChapterIndex.value = null
    const currentIdx = reader.activeChapterIndex.value
    // activeChapterIndex watcher may have already reset the display; skip if already correct
    if (displayedChapterIndexes.value.length === 1 && displayedChapterIndexes.value[0] === currentIdx) return
    displayedChapterIndexes.value = [currentIdx]
    scrollTop.value = 0
    autoAdvancing.value = false
  },
)

function measureReaderLayout() {
  const query = uni.createSelectorQuery().in(instance?.proxy)

  query.select('.reader-scroll').boundingClientRect()
  query.selectAll('.chapter-section').boundingClientRect()
  query.exec((result) => {
    if (!_active) {
      return
    }
    const container = result?.[0] as { top?: number; height?: number } | undefined
    const sections = (result?.[1] as Array<{ top?: number; height?: number }> | undefined) ?? []

    readerViewportHeight.value = container?.height ?? 0
    chapterMetrics.value = sections.map((section, index) => {
      const displayedChapter = displayedChapters.value[index]
      const start = (section.top ?? 0) - (container?.top ?? 0) + scrollTop.value
      const height = section.height ?? 0

      return {
        chapterIndex: displayedChapter?.chapterIndex ?? 0,
        title: displayedChapter?.chapter.title ?? '',
        start,
        end: start + height,
      }
    })

    updateProgress(scrollTop.value)
  })
}

function updateProgress(currentScrollTop: number) {
  const metrics = chapterMetrics.value
  const totalChapters = Math.max(reader.chapterCount.value, 1)

  if (metrics.length === 0) {
    currentChapterLabel.value = reader.activeChapter.value?.title ?? ''
    chapterProgressValue.value = 0
    overallProgressValue.value = 0
    return
  }

  const focusOffset = currentScrollTop + Math.max(readerViewportHeight.value * 0.35, 1)
  const metric = metrics.find((item) => focusOffset < item.end) ?? metrics[metrics.length - 1]
  const chapterHeight = Math.max(metric.end - metric.start, 1)
  const chapterPercent = clamp(((focusOffset - metric.start) / chapterHeight) * 100, 0, 100)

  currentChapterLabel.value = metric.title
  chapterProgressValue.value = Number(chapterPercent.toFixed(1))
  overallProgressValue.value = Number((((metric.chapterIndex + chapterPercent / 100) / totalChapters) * 100).toFixed(1))
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

// Sliding window: keep at most this many chapters rendered simultaneously
const MAX_DISPLAYED_CHAPTERS = 5

/**
 * When the displayed chapter count reaches the cap, remove the oldest chapter from the top
 * and adjust scrollTop to compensate, so the viewport stays visually stable.
 */
function trimOldChaptersIfNeeded() {
  if (displayedChapterIndexes.value.length < MAX_DISPLAYED_CHAPTERS) {
    return
  }
  const metrics = chapterMetrics.value
  if (metrics.length < 2) {
    return
  }
  // Distance from start of chapter[0] to start of chapter[1] = height of chapter[0] + separator spacing
  const trimOffset = metrics[1].start - metrics[0].start
  displayedChapterIndexes.value = displayedChapterIndexes.value.slice(1)
  scrollTop.value = Math.max(0, scrollTop.value - trimOffset)
}
</script>

<template>
  <view :class="['reader-page', themeClass]">
    <!-- 章节徽章（右上角） -->
    <view class="chapter-badge">
      <text class="badge-text">{{ chapterBadge }}</text>
    </view>

    <!-- 滚动阅读区 -->
    <scroll-view
      scroll-y
      :scroll-top="scrollTop"
      :scroll-into-view="scrollIntoViewTarget"
      class="reader-scroll"
      :lower-threshold="400"
      @tap="toggleMenu"
      @scroll="handleScroll"
      @scrolltolower="handleScrollToLower"
    >
      <view :class="['chapter-inner', themeClass]">
        <view id="chapter-top" class="scroll-anchor"></view>
        <view v-if="displayedChapters.length > 0">
          <view :id="section.anchorId" v-for="section in displayedChapters" :key="section.key" class="chapter-section">
            <text class="chapter-title">{{ section.chapter.title }}</text>
            <text class="chapter-text" :style="{ fontSize: reader.preferences.value.fontSize + 'rpx' }">{{ section.chapter.content }}</text>
          </view>
        </view>
        <view v-else class="chapter-empty">
          <text class="chapter-title">请选择书籍</text>
          <text class="chapter-text">当前没有内容。</text>
        </view>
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
          <button class="menu-btn" @tap="reader.toggleRandomMode()">
            <text class="menu-icon">R</text>
            <text class="menu-label">{{ reader.preferences.value.randomMode ? '随机开' : '随机关' }}</text>
          </button>
          <button class="menu-btn" @tap="goBack">
            <text class="menu-icon">←</text>
            <text class="menu-label">返回</text>
          </button>
        </view>

        <view class="font-row">
          <text class="font-row-label">字号</text>
          <view class="font-controls">
            <button
              class="font-ctrl-btn"
              :disabled="reader.preferences.value.fontSize <= 24"
              @tap="reader.setFontSize(reader.preferences.value.fontSize - 2)"
            >
              <text class="font-a font-a-small">A</text>
            </button>
            <text class="font-current">{{ reader.preferences.value.fontSize }}</text>
            <button
              class="font-ctrl-btn"
              :disabled="reader.preferences.value.fontSize >= 44"
              @tap="reader.setFontSize(reader.preferences.value.fontSize + 2)"
            >
              <text class="font-a font-a-large">A</text>
            </button>
          </view>
        </view>
      </view>
    </view>

    <ReaderCatalogPanel
      :visible="catalogVisible"
      :chapters="reader.activeBook.value?.chapters ?? []"
      :active-chapter-index="reader.activeChapterIndex.value"
      :theme="reader.preferences.value.theme"
      @close="catalogVisible = false"
      @select="selectChapter"
      @delete="handleDeleteChapter"
    />

    <ReaderBottomBar
      :chapter-label="currentChapterLabel || (reader.activeChapter.value?.title ?? '')"
      :chapter-progress="chapterProgressValue"
      :overall-progress="overallProgressValue"
      class="reader-bottom-bar"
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

.reader-bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 15;
  padding-bottom: 0;
  background: rgba(255, 248, 238, 0.78);
  backdrop-filter: blur(16px);
}

.theme-night .reader-bottom-bar {
  background: rgba(17, 19, 23, 0.82);
}

/* 白底 bug 修复：chapter-inner 继承主题背景色 */
.chapter-inner {
  min-height: 100%;
  padding: 80rpx 48rpx 160rpx;
}

.scroll-anchor {
  height: 0;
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
  line-height: 2;
  white-space: pre-wrap;
}

.chapter-section + .chapter-section {
  margin-top: 72rpx;
  padding-top: 48rpx;
  border-top: 2rpx solid rgba(80, 50, 20, 0.12);
}

.theme-night .chapter-section + .chapter-section {
  border-top-color: rgba(255, 255, 255, 0.08);
}

.chapter-empty {
  min-height: 100%;
}

/* 字号控制行 */
.font-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 24rpx;
  margin-top: 16rpx;
  border-top: 1rpx solid rgba(0, 0, 0, 0.06);
}

.theme-night .font-row {
  border-top-color: rgba(255, 255, 255, 0.07);
}

.font-row-label {
  font-size: 26rpx;
  opacity: 0.55;
  letter-spacing: 8rpx;
}

.font-controls {
  display: flex;
  align-items: center;
  gap: 28rpx;
}

.font-ctrl-btn {
  width: 72rpx;
  height: 72rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.06);
}

.theme-night .font-ctrl-btn {
  background: rgba(255, 255, 255, 0.1);
}

.font-ctrl-btn[disabled] {
  opacity: 0.3;
}

.font-a {
  font-weight: 800;
  line-height: 1;
}

.font-a-small {
  font-size: 22rpx;
}

.font-a-large {
  font-size: 36rpx;
}

.font-current {
  font-size: 28rpx;
  font-weight: 700;
  min-width: 64rpx;
  text-align: center;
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
  flex-wrap: wrap;
  gap: 12rpx;
}

.menu-btn {
  flex: 1 1 calc(33.333% - 8rpx);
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