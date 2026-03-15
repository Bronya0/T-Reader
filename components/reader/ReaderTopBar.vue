<script setup lang="ts">
defineProps<{
  title: string
  themeLabel: string
  randomMode: boolean
}>()

const emit = defineEmits<{
  back: []
  catalog: []
  theme: []
  random: []
}>()
</script>

<template>
  <view class="topbar">
    <button class="ghost-button" @tap="emit('back')">返回</button>
    <text class="title">{{ title }}</text>
    <view class="actions">
      <button class="ghost-button" @tap="emit('catalog')">目录</button>
      <button class="ghost-button" @tap="emit('theme')">{{ themeLabel }}</button>
      <button :class="['ghost-button', randomMode ? 'active' : '']" @tap="emit('random')">随机</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 24rpx 24rpx 12rpx;
}

.title {
  flex: 1;
  text-align: center;
  font-size: 26rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  gap: 12rpx;
}

.ghost-button {
  min-width: 84rpx;
  height: 56rpx;
  padding: 0 20rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.14);
  color: inherit;
  font-size: 22rpx;
  backdrop-filter: blur(10px);
}

.active {
  background: rgba(187, 122, 42, 0.24);
}
</style>