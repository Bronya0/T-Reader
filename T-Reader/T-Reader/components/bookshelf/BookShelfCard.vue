<script setup lang="ts">
import type { Book } from '../../types/reader'

defineProps<{
  book: Book
  archived?: boolean
}>()

const emit = defineEmits<{
  open: [bookId: string]
  archive: [bookId: string]
  restore: [bookId: string]
}>()
</script>

<template>
  <view :class="['card', archived ? 'card-archived' : '']">
    <view class="spine"></view>
    <view class="body">
      <view class="head-row">
        <text class="badge">{{ archived ? '已下架' : '书架藏书' }}</text>
        <text class="progress-pill">第 {{ book.progress.chapterIndex + 1 }} 章</text>
      </view>
      <text class="title">{{ book.title }}</text>
      <text class="meta">{{ book.chapters.length }} 章 · {{ book.wordCount }} 字</text>
      <text class="meta">最近阅读：{{ new Date(book.lastReadAt).toLocaleDateString() }}</text>
      <view class="action-row">
        <button v-if="!archived" class="action-button action-open" @tap="emit('open', book.id)">继续阅读</button>
        <button v-if="!archived" class="action-button action-secondary" @tap="emit('archive', book.id)">下架</button>
        <button v-else class="action-button action-open" @tap="emit('restore', book.id)">重新上架</button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.card {
  display: flex;
  width: 100%;
  min-height: 184rpx;
  padding: 0;
  border-radius: 30rpx;
  overflow: hidden;
  background: linear-gradient(145deg, #fff7e6, #efd3a1);
  box-shadow: 0 18rpx 42rpx rgba(70, 47, 21, 0.12);
  text-align: left;
}

.card-archived {
  opacity: 0.8;
  background: linear-gradient(145deg, #f2eadc, #dfd1b5);
}

.spine {
  width: 24rpx;
  background: linear-gradient(180deg, #9a5b1e, #6f3f12);
}

.body {
  flex: 1;
  padding: 26rpx 28rpx;
}

.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.badge,
.progress-pill {
  display: inline-flex;
  align-items: center;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
}

.badge {
  background: rgba(111, 63, 18, 0.09);
  color: rgba(79, 48, 15, 0.8);
}

.progress-pill {
  background: rgba(255, 255, 255, 0.56);
  color: rgba(79, 48, 15, 0.76);
}

.title {
  display: block;
  margin-top: 16rpx;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.4;
}

.meta {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: rgba(43, 34, 24, 0.66);
}

.action-row {
  display: flex;
  gap: 12rpx;
  margin-top: 18rpx;
}

.action-button {
  flex: 1;
  height: 60rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 600;
}

.action-open {
  background: linear-gradient(135deg, #cf8b35, #96581a);
  color: #fff9f0;
}

.action-secondary {
  background: rgba(43, 34, 24, 0.08);
  color: #3a2810;
}
</style>