<script setup lang="ts">
import { computed, ref } from 'vue'
import BookShelfCard from '../../components/bookshelf/BookShelfCard.vue'
import ImportPanel from '../../components/bookshelf/ImportPanel.vue'
import { useLibrary } from '../../composables/useLibrary'
import { useReader } from '../../composables/useReader'

const library = useLibrary()
const reader = useReader()
const showImport = ref(false)
const visibleBooks = computed(() => library.books.value)

function handleImportText(title: string, content: string) {
  const result = library.importBookFromText(title, content)
  uni.showToast({ title: result.ok ? '已导入书架' : result.message, icon: result.ok ? 'success' : 'none' })
  if (result.ok) showImport.value = false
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

function updatePattern(pattern: string) {
  library.updateChapterPattern(pattern)
  uni.showToast({ title: '规则已更新', icon: 'none' })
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
      <view v-else class="shelf-grid">
        <BookShelfCard
          v-for="book in visibleBooks"
          :key="book.id"
          :book="book"
          @open="openBook"
          @archive="archiveBook"
        />
      </view>
    </scroll-view>
  </view>
</template>

<style scoped lang="scss">
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: linear-gradient(180deg, #f8f0de 0%, #f1dfb7 100%);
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
  color: #3a2810;
  letter-spacing: 2rpx;
}

.topbar-actions {
  display: flex;
  gap: 16rpx;
  align-items: center;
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
  background: rgba(0, 0, 0, 0.06);
  color: #3a2810;
}

/* 导入面板 */
.import-wrap {
  padding: 0 24rpx 8rpx;
  flex-shrink: 0;
}

/* 书架 */
.shelf-scroll {
  flex: 1;
  padding: 8rpx 24rpx 40rpx;
}

.shelf-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20rpx;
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
  color: rgba(58, 40, 16, 0.5);
  text-align: center;
  line-height: 1.6;
}
</style>

