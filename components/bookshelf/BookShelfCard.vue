<script setup lang="ts">
import type { Book } from '../../types/reader'

const props = defineProps<{
  book: Book
}>()

const emit = defineEmits<{
  open: [bookId: string]
  archive: [bookId: string]
  update: [bookId: string]
  addChapter: [bookId: string]
}>()

const COVER_PALETTES: [string, string][] = [
  ['#3a7bd5', '#2451a3'],
  ['#8e44ad', '#5e2a82'],
  ['#c0392b', '#8e1a14'],
  ['#27ae60', '#1a7a42'],
  ['#e67e22', '#b05a12'],
  ['#16a085', '#0b6b58'],
  ['#6c3483', '#3d1a52'],
  ['#2c3e50', '#162030'],
]

function getCoverStyle(title: string): Record<string, string> {
  let hash = 0
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash)
  }
  const [a, b] = COVER_PALETTES[Math.abs(hash) % COVER_PALETTES.length]
  return { background: `linear-gradient(160deg, ${a} 0%, ${b} 100%)` }
}

function getCoverLabel(title: string): string {
  return title.slice(0, 4)
}

function formatWordCount(n: number): string {
  return n >= 10000 ? `${(n / 10000).toFixed(1)}万字` : `${n}字`
}

function onLongPress(): void {
  uni.showActionSheet({
    itemList: ['粘贴追加新章节', '重新导入TXT文件', '从书架下架'],
    success(res) {
      if (res.tapIndex === 0) {
        emit('addChapter', props.book.id)
      } else if (res.tapIndex === 1) {
        emit('update', props.book.id)
      } else if (res.tapIndex === 2) {
        emit('archive', props.book.id)
      }
    },
  })
}
</script>

<template>
  <view class="book-item" @tap="emit('open', book.id)" @longpress="onLongPress">
    <view class="cover" :style="getCoverStyle(book.title)">
      <text class="cover-label">{{ getCoverLabel(book.title) }}</text>
    </view>

    <view class="info">
      <view class="info-header">
        <text class="book-title">{{ book.title }}</text>
        <view class="count-badge">
          <text class="count-badge-text">{{ book.chapters.length }}</text>
        </view>
      </view>

      <view class="meta-row">
        <text class="meta-icon">◉</text>
        <text class="meta-text">{{ formatWordCount(book.wordCount) }} · {{ book.chapters.length }}章</text>
      </view>

      <view v-if="book.chapters[book.progress.chapterIndex]" class="meta-row">
        <text class="meta-icon">⊙</text>
        <text class="meta-text meta-chapter">第{{ book.progress.chapterIndex + 1 }}章 {{ book.chapters[book.progress.chapterIndex]?.title }}</text>
      </view>

      <view v-if="book.chapters.length > 0" class="meta-row">
        <text class="meta-icon">◷</text>
        <text class="meta-text meta-chapter">{{ book.chapters[book.chapters.length - 1]?.title }}</text>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.book-item {
  display: flex;
  gap: 24rpx;
  padding: 28rpx 32rpx;
  align-items: flex-start;
  border-bottom: 1rpx solid rgba(255, 255, 255, 0.06);
}

.cover {
  width: 126rpx;
  height: 168rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6rpx 24rpx rgba(0, 0, 0, 0.5);
}

.cover-label {
  color: rgba(255, 255, 255, 0.94);
  font-size: 24rpx;
  font-weight: 800;
  text-align: center;
  padding: 10rpx;
  line-height: 1.5;
  word-break: break-all;
  width: 100%;
}

.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding-top: 4rpx;
}

.info-header {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.book-title {
  flex: 1;
  font-size: 32rpx;
  font-weight: 700;
  color: #f0f0f5;
  line-height: 1.45;
}

.count-badge {
  flex-shrink: 0;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.08);
  margin-top: 4rpx;
}

.count-badge-text {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.4);
  font-weight: 600;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.meta-icon {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.25);
  flex-shrink: 0;
  width: 28rpx;
  text-align: center;
}

.meta-text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.4);
  flex: 1;
}

.meta-chapter {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>