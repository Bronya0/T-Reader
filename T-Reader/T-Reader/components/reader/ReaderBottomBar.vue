<script setup lang="ts">
defineProps<{
  chapterLabel: string
  chapterProgress: number
  overallProgress: number
}>()
</script>

<template>
  <view class="bottom-bar">
    <view class="meta-row">
      <text class="meta">{{ chapterLabel }}</text>
      <text class="meta">本章 {{ chapterProgress.toFixed(1) }}%</text>
      <text class="meta">全书 {{ overallProgress.toFixed(1) }}%</text>
    </view>
    <view class="rail-group">
      <view class="rail">
        <view class="rail-fill" :style="{ width: `${chapterProgress}%` }"></view>
      </view>
      <view class="rail rail-light">
        <view class="rail-fill rail-fill-dark" :style="{ width: `${overallProgress}%` }"></view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.bottom-bar {
  display: grid;
  gap: 12rpx;
  padding: 14rpx 22rpx calc(14rpx + env(safe-area-inset-bottom));
  font-size: 20rpx;
  opacity: 0.88;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}

.meta {
  white-space: nowrap;
}

.rail-group {
  display: grid;
  gap: 8rpx;
}

.rail {
  height: 8rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.rail-light {
  background: rgba(255, 255, 255, 0.1);
}

.rail-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, rgba(255, 237, 204, 0.92), rgba(255, 255, 255, 0.72));
}

.rail-fill-dark {
  background: linear-gradient(90deg, rgba(207, 139, 53, 0.95), rgba(255, 214, 154, 0.9));
}
</style>