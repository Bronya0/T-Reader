<script setup lang="ts">
import { ref } from 'vue'

defineProps<{
  visible: boolean
  bookTitle: string
}>()

const emit = defineEmits<{
  close: []
  append: [content: string]
}>()

const newContent = ref('')

function handleSave() {
  const content = newContent.value.trim()
  if (!content) {
    uni.showToast({ title: '内容不能为空', icon: 'none' })
    return
  }
  emit('append', content)
  newContent.value = ''
}
</script>

<template>
  <view v-if="visible" class="overlay" @tap="emit('close')">
    <view class="panel" @tap.stop>
      <view class="panel-header">
        <text class="panel-title">{{ bookTitle }}</text>
        <button class="close-btn" @tap="emit('close')">✕</button>
      </view>

      <text class="hint">粘贴新章节内容，保存后将追加到书籍末尾并重新解析目录。</text>

      <textarea
        v-model="newContent"
        class="editor"
        placeholder="在此粘贴新章节文字…"
        placeholder-class="editor-placeholder"
        auto-height
      />

      <button class="save-btn" @tap="handleSave">保存并追加</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.52);
  display: flex;
  align-items: flex-end;
}

.panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 32rpx 32rpx calc(48rpx + env(safe-area-inset-bottom));
  border-radius: 40rpx 40rpx 0 0;
  background: #22252e;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.panel-title {
  flex: 1;
  font-size: 30rpx;
  font-weight: 700;
  color: #e8eaf0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.close-btn {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.55);
  font-size: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hint {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.38);
  line-height: 1.55;
}

.editor {
  min-height: 280rpx;
  max-height: 420rpx;
  padding: 24rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.06);
  color: #e8eaf0;
  font-size: 28rpx;
  line-height: 1.8;
}

.editor-placeholder {
  color: rgba(255, 255, 255, 0.2);
}

.save-btn {
  height: 88rpx;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #cf8b35, #96581a);
  color: #fff9f0;
  font-size: 30rpx;
  font-weight: 700;
}
</style>
