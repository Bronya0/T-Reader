import { computed } from 'vue'
import { useLibrary } from './useLibrary'
import { calcChapterProgress, calcOverallProgress, paginateChapter } from '../utils/chapter'

export function useReader() {
  const library = useLibrary()

  const activeBook = computed(() => library.activeBook.value)
  const activeChapterIndex = computed(() => activeBook.value?.progress.chapterIndex ?? 0)
  const activePageIndex = computed(() => activeBook.value?.progress.pageIndex ?? 0)
  const chapterCount = computed(() => activeBook.value?.chapters.length ?? 0)

  const activeChapter = computed(() => activeBook.value?.chapters[activeChapterIndex.value] ?? null)
  const currentPages = computed(() => {
    if (!activeChapter.value) {
      return ['']
    }

    return paginateChapter(activeChapter.value.content, library.preferences.value.pageSize)
  })
  const pageCount = computed(() => currentPages.value.length)
  const currentPageText = computed(() => currentPages.value[activePageIndex.value] ?? '')
  const chapterProgress = computed(() => calcChapterProgress(activePageIndex.value, pageCount.value))
  const overallProgress = computed(() => {
    if (!activeBook.value) {
      return 0
    }

    return calcOverallProgress(
      activeBook.value.chapters,
      activeChapterIndex.value,
      activePageIndex.value,
      pageCount.value,
    )
  })

  function openBookReader() {
    if (!activeBook.value) {
      return
    }

    uni.navigateTo({
      url: '/pages/reader/index',
      animationType: 'slide-in-right',
      animationDuration: 200,
    })
  }

  function selectChapter(chapterIndex: number) {
    const book = activeBook.value
    if (!book) {
      return
    }

    const safeIndex = clamp(chapterIndex, 0, book.chapters.length - 1)
    library.updateReading(book.id, safeIndex, 0)
  }

  function prevPage() {
    const book = activeBook.value
    if (!book) {
      return
    }

    if (activePageIndex.value > 0) {
      library.updateReading(book.id, activeChapterIndex.value, activePageIndex.value - 1)
      return
    }

    if (activeChapterIndex.value > 0) {
      const prevChapterIndex = activeChapterIndex.value - 1
      const prevPages = paginateChapter(book.chapters[prevChapterIndex].content, library.preferences.value.pageSize)
      library.updateReading(book.id, prevChapterIndex, Math.max(prevPages.length - 1, 0))
    }
  }

  function nextPage() {
    const book = activeBook.value
    if (!book) {
      return
    }

    if (activePageIndex.value < pageCount.value - 1) {
      library.updateReading(book.id, activeChapterIndex.value, activePageIndex.value + 1)
      return
    }

    const nextChapterIndex = getNextChapterIndex(book.chapters.length, activeChapterIndex.value, library.preferences.value.randomMode)

    if (!library.preferences.value.randomMode && nextChapterIndex === activeChapterIndex.value) {
      uni.showToast({
        title: '已经是最后一页',
        icon: 'none',
      })
      return
    }

    library.updateReading(book.id, nextChapterIndex, 0)
  }

  function nextChapter() {
    const book = activeBook.value
    if (!book) {
      return false
    }

    const nextChapterIndex = getNextChapterIndex(
      book.chapters.length,
      activeChapterIndex.value,
      library.preferences.value.randomMode,
    )

    if (!library.preferences.value.randomMode && nextChapterIndex === activeChapterIndex.value) {
      uni.showToast({
        title: '已经是最后一章',
        icon: 'none',
      })
      return false
    }

    library.updateReading(book.id, nextChapterIndex, 0)
    return true
  }

  function toggleTheme() {
    const nextTheme = library.preferences.value.theme === 'paper' ? 'night' : 'paper'
    library.setTheme(nextTheme)
  }

  return {
    activeBook,
    activeChapter,
    activeChapterIndex,
    activePageIndex,
    chapterCount,
    pageCount,
    currentPageText,
    chapterProgress,
    overallProgress,
    preferences: library.preferences,
    openBookReader,
    selectChapter,
    prevPage,
    nextPage,
    nextChapter,
    toggleTheme,
    toggleRandomMode: library.toggleRandomMode,
    setFontSize: library.setFontSize,
    deleteChapter: library.deleteChapter,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function getNextChapterIndex(total: number, current: number, randomMode: boolean) {
  if (total <= 1) {
    return 0
  }

  if (!randomMode) {
    return current < total - 1 ? current + 1 : total - 1
  }

  let next = current
  while (next === current) {
    next = Math.floor(Math.random() * total)
  }
  return next
}