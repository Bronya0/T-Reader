<script setup lang="ts">
import type { Chapter } from '../../types/reader'

defineProps<{
  visible: boolean
  chapters: Chapter[]
  activeChapterIndex: number
}>()

const emit = defineEmits<{
  close: []
  select: [chapterIndex: number]
}>()
</script>

<template>
  <view v-if="visible" class="overlay" @tap="emit('close')">
    <view class="panel" @tap.stop>
      <view class="panel-header">
        <text class="panel-title">小说目录</text>
        <button class="close-button" @tap="emit('close')">收起</button>
      </view>
      <scroll-view scroll-y class="list">
        <button
          v-for="(chapter, index) in chapters"
          :key="chapter.id"
          :class="['chapter-item', activeChapterIndex === index ? 'chapter-item-active' : '']"
          @tap="emit('select', index)"
        >
          <text class="chapter-text">{{ index + 1 }}. {{ chapter.title }}</text>
        </button>
      </scroll-view>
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
  padding: 30rpx 24rpx calc(30rpx + env(safe-area-inset-bottom));
  background: rgba(255, 249, 237, 0.96);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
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

.list {
  height: calc(100% - 90rpx);
  margin-top: 24rpx;
}

.chapter-item {
  width: 100%;
  padding: 20rpx;
  text-align: left;
  border-radius: 20rpx;
}

.chapter-item-active {
  background: rgba(187, 122, 42, 0.12);
}

.chapter-text {
  font-size: 26rpx;
  line-height: 1.5;
}
</style>