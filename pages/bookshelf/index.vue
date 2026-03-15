<script setup lang="ts">
import { computed, ref } from 'vue'
import BookAppendPanel from '../../components/bookshelf/BookAppendPanel.vue'
import BookShelfCard from '../../components/bookshelf/BookShelfCard.vue'
import ImportPanel from '../../components/bookshelf/ImportPanel.vue'
import { useLibrary } from '../../composables/useLibrary'
import { useReader } from '../../composables/useReader'
import { AndroidFilePickerError, pickAndroidTextFile } from '../../utils/androidFile'

const library = useLibrary()
const reader = useReader()
const showImport = ref(false)
const errorMessage = ref<string>('')
const visibleBooks = computed(() => library.books.value)

function handleImportText(title: string, content: string) {
  try {
    const result = library.importBookFromText(title, content)
    if (result.ok) {
      uni.showToast({ title: '已导入书架', icon: 'success' })
      showImport.value = false
      errorMessage.value = ''
    } else {
      errorMessage.value = result.message
    }
  } catch (error: any) {
    errorMessage.value = `导入失败: ${error?.message ?? '未知错误'}`
  }
}

function handleImportSample() {
  const n = library.books.value.length + 1
  handleImportText(
    `示例${n}`,
    `第一章 旅程开始\n\n山风轻拂书页，一段崭新的故事就此展开。\n\n第二章 旧梦重来\n\n阅读器记住了上一章停下的位置，也记住了那个夜里的句子。`,
  )
}

function openBook(bookId: string) {
  library.openBook(bookId)
  reader.openBookReader()
}

function archiveBook(bookId: string) {
  library.archiveBook(bookId)
  uni.showToast({ title: '已从书架下架', icon: 'none' })
}

const pendingUpdateBookId = ref<string | null>(null)
const appendingBook = ref<{ id: string; title: string } | null>(null)

function handleAddChapter(bookId: string) {
  const book = library.books.value.find((b) => b.id === bookId)
  if (!book) return
  appendingBook.value = { id: bookId, title: book.title }
}

function handleAppendContent(content: string) {
  if (!appendingBook.value) return
  library.appendBookContent(appendingBook.value.id, content)
  appendingBook.value = null
  uni.showToast({ title: '章节已追加', icon: 'success' })
}

async function handleUpdateBook(bookId: string) {
  // #ifdef APP-PLUS
  pendingUpdateBookId.value = bookId
  errorMessage.value = ''

  uni.showToast({ title: '读取中...', icon: 'loading', duration: 30000, mask: true })

  try {
    const result = await pickAndroidTextFile(9528)
    uni.hideToast()

    if (!result.content || !result.content.trim()) {
      throw new Error('文件内容为空')
    }

    if (pendingUpdateBookId.value) {
      library.updateBookContent(pendingUpdateBookId.value, result.content)
      uni.showToast({ title: '书籍内容已更新', icon: 'success' })
      errorMessage.value = ''
    }
  } catch (error: any) {
    uni.hideToast()

    if (error instanceof AndroidFilePickerError && error.code === 'cancelled') {
      pendingUpdateBookId.value = null
      return
    }

    errorMessage.value = `更新失败: ${error?.message ?? '未知错误'}`
  } finally {
    pendingUpdateBookId.value = null
  }
  // #endif
  // #ifndef APP-PLUS
  uni.showToast({ title: '仅支持 Android App', icon: 'none' })
  // #endif
}

function updatePattern(pattern: string) {
  const result = library.updateChapterPattern(pattern)
  if (result.ok) {
    uni.showToast({ title: result.message, icon: 'success' })
    errorMessage.value = ''
  } else {
    errorMessage.value = result.message
  }
}
</script>

<template>
  <view class="page">
    <!-- 顶栏 -->
    <view class="topbar">
      <text class="app-name">T-Reader</text>
      <view class="topbar-actions">
        <button class="btn-ghost" @tap="handleImportSample">示例</button>
        <button class="btn-primary" @tap="showImport = !showImport">+ 导入</button>
      </view>
    </view>

    <!-- 错误提示 -->
    <view v-if="errorMessage" class="error-banner">
      <view class="error-content">
        <text class="error-icon">⚠️</text>
        <view class="error-text-wrap">
          <text class="error-title">出错了</text>
          <text class="error-message">{{ errorMessage }}</text>
        </view>
      </view>
      <button class="error-close" @tap="errorMessage = ''">✕</button>
    </view>

    <!-- 导入面板 -->
    <view v-if="showImport" class="import-wrap">
      <ImportPanel
        :chapter-pattern="library.preferences.value.chapterPattern"
        @import-text="handleImportText"
        @import-sample="handleImportSample"
        @update-pattern="updatePattern"
      />
    </view>

    <!-- 书架网格 -->
    <scroll-view scroll-y class="shelf-scroll">
      <view v-if="visibleBooks.length === 0" class="empty-hint">
        <text class="empty-icon">📚</text>
        <text class="empty-text">书架是空的，点击"+ 导入"添加第一本书</text>
      </view>
      <view v-else class="shelf-list">
        <BookShelfCard
          v-for="book in visibleBooks"
          :key="book.id"
          :book="book"
          @open="openBook"
          @archive="archiveBook"
          @update="handleUpdateBook"
          @add-chapter="handleAddChapter"
        />
      </view>
    </scroll-view>

    <BookAppendPanel
      :visible="appendingBook !== null"
      :book-title="appendingBook?.title ?? ''"
      @close="appendingBook = null"
      @append="handleAppendContent"
    />
  </view>
</template>

<style scoped lang="scss">
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #1a1c22;
}

/* 顶栏 */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 60rpx 32rpx 20rpx;
  flex-shrink: 0;
}

.app-name {
  font-size: 48rpx;
  font-weight: 800;
  color: #e8eaf0;
  letter-spacing: 2rpx;
}

.topbar-actions {
  display: flex;
  gap: 16rpx;
  align-items: center;
}

/* 错误提示 */
.error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 20rpx;
  margin: 8rpx 16rpx 0;
  border-radius: 16rpx;
  background: linear-gradient(135deg, rgba(229, 80, 85, 0.15), rgba(229, 80, 85, 0.04));
  border-left: 4rpx solid #e55055;
  flex-shrink: 0;
}

.error-content {
  display: flex;
  gap: 12rpx;
  align-items: flex-start;
  flex: 1;
}

.error-icon {
  font-size: 28rpx;
  flex-shrink: 0;
  line-height: 1.4;
}

.error-text-wrap {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  flex: 1;
}

.error-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #e55055;
}

.error-message {
  font-size: 24rpx;
  color: rgba(229, 80, 85, 0.85);
  line-height: 1.5;
  word-break: break-word;
}

.error-close {
  background: none;
  border: none;
  padding: 8rpx;
  color: rgba(229, 80, 85, 0.6);
  font-size: 28rpx;
  flex-shrink: 0;
  margin-left: 8rpx;
}

.btn-primary,
.btn-ghost {
  height: 64rpx;
  padding: 0 28rpx;
  border-radius: 999rpx;
  font-size: 26rpx;
  font-weight: 600;
}

.btn-primary {
  background: linear-gradient(135deg, #cf8b35, #96581a);
  color: #fff9f0;
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.09);
  color: rgba(240, 240, 248, 0.75);
}

/* 导入面板 */
.import-wrap {
  padding: 0 24rpx 8rpx;
  flex-shrink: 0;
}

/* 书架 */
.shelf-scroll {
  flex: 1;
  height: 0;
}

.shelf-list {
  display: flex;
  flex-direction: column;
}

/* 空状态 */
.empty-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 120rpx;
  gap: 20rpx;
}

.empty-icon {
  font-size: 80rpx;
}

.empty-text {
  font-size: 28rpx;
  color: rgba(255, 255, 255, 0.35);
  text-align: center;
  line-height: 1.6;
}
</style>

