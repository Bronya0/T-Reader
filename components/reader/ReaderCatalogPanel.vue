<script setup lang="ts">
import { getCurrentInstance, nextTick, ref, watch } from 'vue'
import type { Chapter } from '../../types/reader'
import type { ReaderTheme } from '../../types/reader'

const props = defineProps<{
  visible: boolean
  chapters: Chapter[]
  activeChapterIndex: number
  theme: ReaderTheme
}>()

const emit = defineEmits<{
  close: []
  select: [chapterIndex: number]
  delete: [chapterIndex: number]
}>()

const scrollIntoViewId = ref('')
const knobPercent = ref(0)
const isDragging = ref(false)
const dragIndex = ref(0)
const instance = getCurrentInstance()

let barClientTop = 0
let barClientHeight = 0

watch(
  () => props.visible,
  (v) => {
    if (!v) return
    nextTick(() => {
      scrollIntoViewId.value = `cat-ch-${props.activeChapterIndex}`
      measureBar()
    })
  },
)

function measureBar() {
  if (!instance?.proxy) return
  uni.createSelectorQuery()
    .in(instance.proxy)
    .select('.scroll-bar')
    .boundingClientRect()
    .exec(([rect]) => {
      if (rect) {
        barClientTop = (rect as { top: number; height: number }).top
        barClientHeight = (rect as { top: number; height: number }).height
      }
    })
}

function applyDrag(clientY: number) {
  if (barClientHeight === 0) return
  const ratio = Math.min(1, Math.max(0, (clientY - barClientTop) / barClientHeight))
  const targetIndex = Math.min(props.chapters.length - 1, Math.floor(ratio * props.chapters.length))
  dragIndex.value = targetIndex
  knobPercent.value = ratio * 100
  scrollIntoViewId.value = `cat-ch-${targetIndex}`
}

function onBarTouchStart(e: any) {
  isDragging.value = true
  // Re-measure in case panel height changed (e.g. keyboard opened)
  if (barClientHeight === 0) {
    measureBar()
  }
  applyDrag(e.touches[0].clientY)
}

function onBarTouchMove(e: any) {
  if (!isDragging.value) return
  applyDrag(e.touches[0].clientY)
}

function onBarTouchEnd() {
  isDragging.value = false
}

function onListScroll(e: any) {
  if (isDragging.value) return
  const detail = e.detail ?? {}
  const { scrollTop = 0, scrollHeight = 1, scrollViewHeight = 1 } = detail
  if (scrollHeight > scrollViewHeight) {
    knobPercent.value = Math.min(100, Math.max(0, (scrollTop / (scrollHeight - scrollViewHeight)) * 100))
  }
}

function onLongPressChapter(index: number) {
  uni.showModal({
    title: '删除章节',
    content: `确定要从书中删除「${props.chapters[index]?.title ?? ''}」吗？此操作不可撤销。`,
    confirmText: '删除',
    confirmColor: '#e55055',
    success(res) {
      if (res.confirm) {
        emit('delete', index)
      }
    },
  })
}
</script>

<template>
  <view v-if="visible" class="overlay" @tap="emit('close')">
    <view :class="['panel', theme === 'night' ? 'panel-night' : '']" @tap.stop>
      <view class="panel-header">
        <text class="panel-title">小说目录</text>
        <button class="close-button" @tap="emit('close')">收起</button>
      </view>

      <view class="list-container">
        <scroll-view
          scroll-y
          :scroll-into-view="scrollIntoViewId"
          :scroll-with-animation="false"
          class="list"
          @scroll="onListScroll"
        >
          <view
            v-for="(chapter, index) in chapters"
            :id="`cat-ch-${index}`"
            :key="chapter.id"
            :class="['chapter-item', activeChapterIndex === index ? 'chapter-item-active' : '']"
            @tap="emit('select', index)"
            @longpress="onLongPressChapter(index)"
          >
            <text class="chapter-text">{{ index + 1 }}. {{ chapter.title }}</text>
          </view>
        </scroll-view>

        <!-- Fast scroll bar -->
        <view
          class="scroll-bar"
          @touchstart.stop.prevent="onBarTouchStart"
          @touchmove.stop.prevent="onBarTouchMove"
          @touchend.stop="onBarTouchEnd"
        >
          <view class="scroll-knob" :style="{ top: knobPercent + '%' }" />
        </view>

        <!-- Drag tooltip -->
        <view v-if="isDragging" class="drag-tooltip" :style="{ top: Math.min(knobPercent, 85) + '%' }">
          <text class="drag-tooltip-text">{{ chapters[dragIndex]?.title ?? '' }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.overlay {
  position: fixed;
  inset: 0;
  display: flex;
  justify-content: flex-end;
  background: rgba(12, 12, 14, 0.28);
  z-index: 20;
}

.panel {
  width: 72%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 30rpx 0 calc(30rpx + env(safe-area-inset-bottom));
  background: rgba(255, 249, 237, 0.97);
  color: #2a1f0a;
}

.panel-night {
  background: #1e2029;
  color: #cfd1db;
}

.panel-night .close-button {
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.6);
}

.panel-night .chapter-item-active {
  background: rgba(207, 139, 53, 0.18);
}

.panel-night .chapter-text {
  color: #cfd1db;
}

.panel-night .scroll-knob {
  background: rgba(207, 139, 53, 0.55);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 24rpx 20rpx;
}

.panel-title {
  font-size: 30rpx;
  font-weight: 700;
}

.close-button {
  padding: 0 24rpx;
  height: 56rpx;
  border-radius: 999rpx;
  background: rgba(187, 122, 42, 0.14);
  font-size: 22rpx;
}

.list-container {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.list {
  height: 100%;
  padding: 0 0 0 24rpx;
  /* leave 40rpx for the scroll bar on right */
  padding-right: 40rpx;
  box-sizing: border-box;
}

.chapter-item {
  padding: 20rpx 16rpx;
  border-radius: 16rpx;
}

.chapter-item-active {
  background: rgba(187, 122, 42, 0.12);
}

.chapter-text {
  font-size: 26rpx;
  line-height: 1.5;
}

/* Fast scroll bar */
.scroll-bar {
  position: absolute;
  top: 0;
  right: 0;
  width: 36rpx;
  height: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.scroll-knob {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 8rpx;
  height: 56rpx;
  border-radius: 999rpx;
  background: rgba(187, 122, 42, 0.45);
}

/* Drag tooltip */
.drag-tooltip {
  position: absolute;
  right: 48rpx;
  transform: translateY(-50%);
  max-width: 300rpx;
  padding: 10rpx 20rpx;
  border-radius: 12rpx;
  background: rgba(30, 20, 5, 0.82);
  pointer-events: none;
}

.drag-tooltip-text {
  font-size: 22rpx;
  color: #fff9f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>