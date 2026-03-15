<script setup lang="ts">
import { ref, watch } from 'vue'
import { AndroidFilePickerError, pickAndroidTextFile } from '../../utils/androidFile'

const emit = defineEmits<{
  importText: [title: string, content: string]
  importSample: []
  updatePattern: [pattern: string]
}>()

const props = defineProps<{
  chapterPattern: string
}>()

const pattern = ref(props.chapterPattern)
const importing = ref(false)

watch(
  () => props.chapterPattern,
  (nextPattern) => {
    pattern.value = nextPattern
  },
)

function submitPattern() {
  emit('updatePattern', pattern.value)
}

async function pickAndImport() {
  // #ifdef APP-PLUS
  importing.value = true
  uni.showToast({ title: '读取中...', icon: 'loading', duration: 30000, mask: true })

  try {
    const result = await pickAndroidTextFile(9527)
    uni.hideToast()
    
    if (!result.content || !result.content.trim()) {
      throw new Error('文件内容为空')
    }
    
    emit('importText', result.title, result.content)
  } catch (error: any) {
    uni.hideToast()

    if (error instanceof AndroidFilePickerError && error.code === 'cancelled') {
      return
    }

    uni.showToast({ title: `读取失败: ${error?.message ?? '未知错误'}`, icon: 'none', duration: 3000 })
  } finally {
    importing.value = false
  }
  // #endif
  // #ifndef APP-PLUS
  uni.showToast({ title: '仅支持 Android App', icon: 'none' })
  // #endif
}
</script>

<template>
  <view class="panel">
    <view class="panel-header">
      <view>
        <text class="panel-kicker">导入工作台</text>
        <text class="panel-title">导入书籍</text>
        <text class="panel-subtitle">从本地选择 TXT 文件，自动识别章节目录。</text>
      </view>
      <button class="sample-button" @tap="emit('importSample')">载入示例</button>
    </view>

    <!-- Android 本地文件选择 -->
    <button class="file-button" :disabled="importing" @tap="pickAndImport">
      <text class="file-button-icon">📂</text> 选择本地 TXT 文件
    </button>

    <view class="pattern-box">
      <text class="pattern-label">目录识别规则</text>
      <input v-model="pattern" class="field pattern-field" placeholder="正则表达式" placeholder-class="placeholder" />
      <button class="secondary-button" @tap="submitPattern">更新规则</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.panel {
  position: relative;
  padding: 28rpx;
  border-radius: 32rpx;
  background: linear-gradient(155deg, rgba(255, 250, 241, 0.95), rgba(250, 236, 203, 0.88));
  box-shadow: 0 24rpx 56rpx rgba(70, 48, 22, 0.1);
  backdrop-filter: blur(12px);
}

.panel::after {
  content: '';
  position: absolute;
  top: 20rpx;
  right: 20rpx;
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0));
}

.panel-header {
  display: flex;
  justify-content: space-between;
  gap: 24rpx;
  align-items: flex-start;
}

.panel-title {
  display: block;
  margin-top: 6rpx;
  font-size: 34rpx;
  font-weight: 700;
}

.panel-kicker {
  display: block;
  font-size: 22rpx;
  letter-spacing: 6rpx;
  text-transform: uppercase;
  color: rgba(143, 83, 22, 0.65);
}

.panel-subtitle {
  display: block;
  margin-top: 8rpx;
  color: rgba(43, 34, 24, 0.68);
  font-size: 24rpx;
  line-height: 1.5;
}

.field,
.textarea {
  width: 100%;
  margin-top: 20rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.72);
  color: var(--color-ink);
  font-size: 28rpx;
  box-shadow: inset 0 1rpx 0 rgba(255, 255, 255, 0.8);
}

.textarea {
  min-height: 260rpx;
}

.placeholder {
  color: rgba(43, 34, 24, 0.36);
}

.primary-button,
.secondary-button,
.sample-button {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  font-weight: 600;
}

.primary-button {
  height: 88rpx;
  margin-top: 20rpx;
  background: linear-gradient(135deg, #cf8b35, #96581a);
  color: #fff9f0;
  box-shadow: 0 18rpx 30rpx rgba(150, 88, 26, 0.2);
}

.secondary-button,
.sample-button {
  height: 64rpx;
  padding: 0 28rpx;
  background: rgba(187, 122, 42, 0.14);
  color: var(--color-accent-deep);
  font-size: 24rpx;
}

.pattern-box {
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid rgba(72, 53, 30, 0.08);
}

.pattern-label {
  font-size: 24rpx;
  color: rgba(43, 34, 24, 0.68);
}

.pattern-field {
  font-size: 24rpx;
}

.file-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  height: 88rpx;
  margin-top: 16rpx;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #4a7d3f, #2d5c23);
  color: #f0fef0;
  font-weight: 600;
  box-shadow: 0 14rpx 28rpx rgba(45, 92, 35, 0.25);
}

.file-button[disabled] {
  opacity: 0.6;
}

.file-button-icon {
  font-size: 30rpx;
}
</style>