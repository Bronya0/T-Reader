<script setup lang="ts">
import { ref, watch } from 'vue'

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

function pickAndImport() {
  // #ifdef APP-PLUS
  const main = plus.android.runtimeMainActivity()
  const Intent = plus.android.importClass('android.content.Intent')

  // 注册 Activity 结果回调，接收文件选择结果
  main.onActivityResult = function (requestCode: number, resultCode: number, data: any) {
    if (requestCode !== 9527 || resultCode !== -1 || !data) return // -1 = Activity.RESULT_OK
    const uri = data.getData()
    if (!uri) return

    // 用 ContentResolver.query + OpenableColumns.DISPLAY_NAME 获取真实文件名
    let bookTitle = 'novel'
    try {
      const resolver2 = plus.android.invoke(main, 'getContentResolver')
      const cursor = plus.android.invoke(resolver2, 'query', uri, null, null, null, null)
      if (cursor) {
        plus.android.invoke(cursor, 'moveToFirst')
        const colIdx: number = plus.android.invoke(cursor, 'getColumnIndex', 'display_name')
        if (colIdx >= 0) {
          const displayName: string = plus.android.invoke(cursor, 'getString', colIdx)
          if (displayName) bookTitle = displayName.replace(/\.[^.]+$/, '')
        }
        plus.android.invoke(cursor, 'close')
      }
    } catch (_) {
      // 提取文件名失败，使用默认名
    }

    importing.value = true
    uni.showToast({ title: '读取中...', icon: 'loading', duration: 10000, mask: true })

    try {
      // plus.android bridge 要求用 invoke 显式调用 Java 方法
      const resolver = plus.android.invoke(main, 'getContentResolver')
      const inputStream = plus.android.invoke(resolver, 'openInputStream', uri)
      const Scanner = plus.android.importClass('java.util.Scanner')
      const scanner = new Scanner(inputStream, 'UTF-8')
      plus.android.invoke(scanner, 'useDelimiter', '\\A')
      const hasNext: boolean = plus.android.invoke(scanner, 'hasNext')
      const text: string = hasNext ? plus.android.invoke(scanner, 'next') : ''
      plus.android.invoke(scanner, 'close')
      plus.android.invoke(inputStream, 'close')

      uni.hideToast()
      importing.value = false
      emit('importText', bookTitle, text)
    } catch (e: any) {
      uni.hideToast()
      importing.value = false
      uni.showToast({ title: `读取失败: ${e?.message ?? '未知错误'}`, icon: 'none', duration: 3000 })
    }
  }

  // 启动系统文件选择器（SAF），限定 text/plain 类型
  const intent = new Intent(Intent.ACTION_GET_CONTENT)
  intent.setType('text/plain')
  intent.addCategory('android.intent.category.OPENABLE')
  main.startActivityForResult(intent, 9527)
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