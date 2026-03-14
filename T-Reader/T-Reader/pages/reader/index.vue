<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, ref, watch } from 'vue'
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
const readerViewportHeight = ref(0)
const chapterMetrics = ref<Array<{ chapterIndex: number; title: string; start: number; end: number }>>([])
const currentChapterLabel = ref('')
const chapterProgressValue = ref(0)
const overallProgressValue = ref(0)
const instance = getCurrentInstance()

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
    if (appendingNextChapter.value) {
      displayedChapterIndexes.value = [...displayedChapterIndexes.value, nextIndex]
      appendingNextChapter.value = false
      autoAdvancing.value = false
      return
    }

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
}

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
  reader.nextChapter()
  menuVisible.value = false
}

function handleScrollToLower() {
  if (autoAdvancing.value) {
    return
  }

  autoAdvancing.value = true
  appendingNextChapter.value = true
  const moved = reader.nextChapter()

  if (!moved) {
    autoAdvancing.value = false
    appendingNextChapter.value = false
  }
}

onMounted(async () => {
  await nextTick()
  measureReaderLayout()
})

watch(displayedChapters, async () => {
  await nextTick()
  measureReaderLayout()
})

function measureReaderLayout() {
  const query = uni.createSelectorQuery().in(instance?.proxy)

  query.select('.reader-scroll').boundingClientRect()
  query.selectAll('.chapter-section').boundingClientRect()
  query.exec((result) => {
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
      :lower-threshold="80"
      @tap="toggleMenu"
      @scroll="handleScroll"
      @scrolltolower="handleScrollToLower"
    >
      <view :class="['chapter-inner', themeClass]">
        <view id="chapter-top" class="scroll-anchor"></view>
        <view v-if="displayedChapters.length > 0">
          <view :id="section.anchorId" v-for="section in displayedChapters" :key="section.key" class="chapter-section">
            <text class="chapter-title">{{ section.chapter.title }}</text>
            <text class="chapter-text">{{ section.chapter.content }}</text>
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
  font-size: 31rpx;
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