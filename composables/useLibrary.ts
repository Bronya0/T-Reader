import { computed, reactive } from 'vue'
import type { Book, Chapter, LibraryState, ReaderPreferences } from '../types/reader'
import { buildChapterPatternRegExp, defaultChapterPattern, normalizeText, parseChapters } from '../utils/chapter'

const STORAGE_KEY = 't-reader-library-v1'

const defaultPreferences: ReaderPreferences = {
  theme: 'paper',
  randomMode: false,
  chapterPattern: defaultChapterPattern,
  pageSize: 760,
  fontSize: 31,
}

const state = reactive<LibraryState>({
  initialized: false,
  books: [],
  activeBookId: null,
  preferences: { ...defaultPreferences },
})

const sampleText = `第一章 初见夜风

夜风掠过旧城区的天台，霓虹像被风吹皱的湖面，一层层铺向远处。林迟把最后一页纸翻过去，听见楼下夜市收摊时金属碰撞的声音。

他已经很久没有完整地读完一本书了，但今晚不一样。屏幕微亮，页面停在一段描写雨夜追逐的情节，字句之间有一种沉着的力量，让人忍不住继续往下看。

第二章 书架上的光

回到出租屋后，林迟把那本旧小说放在桌边，暖黄的台灯照在纸面上，像一层薄薄的羊皮纸。窗外的车声逐渐稀疏，房间只剩下翻页的声音。

他开始想，要是手机里也能有这样安静的阅读感受就好了。不需要太多花哨功能，只要足够快、足够稳，能让人沉进去。

第三章 随机章节

凌晨一点，他忽然把阅读模式切成随机。下一次翻页时，故事没有顺着时间前进，而是跳到了多年后的雪夜，人物的命运像被掀开的纸牌，一下子露出另一种可能。

意外的是，这种跳跃没有破坏阅读，反而让悬念更深了。林迟笑了笑，决定把这个古怪却有趣的模式保留下来。`

type ImportResult =
  | { ok: true; book: Book }
  | { ok: false; message: string }

type PatternUpdateResult =
  | { ok: true; message: string }
  | { ok: false; message: string }

export function useLibrary() {
  ensureInitialized()

  const books = computed(() => state.books.filter((book) => !book.isArchived))
  const archivedBooks = computed(() => state.books.filter((book) => book.isArchived))
  const activeBook = computed(() => state.books.find((item) => item.id === state.activeBookId) ?? null)
  const preferences = computed(() => state.preferences)

  function ensureInitialized() {
    if (state.initialized) {
      return
    }

    const stored = uni.getStorageSync(STORAGE_KEY) as Partial<LibraryState> | ''

    if (stored && typeof stored === 'object') {
      const storedPreferences = normalizePreferences(stored.preferences)
      state.preferences = storedPreferences
      state.books = Array.isArray(stored.books)
        ? stored.books.map((book) => normalizeBook(book, storedPreferences.chapterPattern))
        : []
      state.activeBookId = typeof stored.activeBookId === 'string' ? stored.activeBookId : null
    }

    if (state.books.length === 0) {
      addSampleBook()
    }

    if (state.activeBookId && !state.books.some((book) => book.id === state.activeBookId)) {
      state.activeBookId = state.books.find((book) => !book.isArchived)?.id ?? null
    }

    state.initialized = true
    persistState()
  }

  function addSampleBook() {
    const sampleBook = buildBook('示例小说：夜风书页', sampleText)
    state.books = [sampleBook]
    state.activeBookId = sampleBook.id
  }

  function importBookFromText(title: string, content: string): ImportResult {
    const cleanTitle = title.trim() || `导入书籍 ${state.books.length + 1}`
    const cleanContent = content.trim()

    if (!cleanContent) {
      return {
        ok: false,
        message: '导入内容为空，至少需要一段正文。',
      }
    }

    const book = buildBook(cleanTitle, cleanContent)
    state.books = [book, ...state.books]
    state.activeBookId = book.id
    persistState()

    return {
      ok: true,
      book,
    }
  }

  function openBook(bookId: string) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book || book.isArchived) {
      return
    }

    state.activeBookId = bookId
    persistState()
  }

  function archiveBook(bookId: string) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book || book.isArchived) {
      return
    }

    book.isArchived = true
    book.updatedAt = Date.now()

    if (state.activeBookId === bookId) {
      state.activeBookId = state.books.find((item) => !item.isArchived && item.id !== bookId)?.id ?? null
    }

    persistState()
  }

  function restoreBook(bookId: string) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book || !book.isArchived) {
      return
    }

    book.isArchived = false
    book.updatedAt = Date.now()

    if (!state.activeBookId) {
      state.activeBookId = book.id
    }

    persistState()
  }

  function updateReading(bookId: string, chapterIndex: number, pageIndex: number) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book) {
      return
    }

    book.progress.chapterIndex = clamp(chapterIndex, 0, Math.max(book.chapters.length - 1, 0))
    book.progress.pageIndex = Math.max(0, pageIndex)
    book.lastReadAt = Date.now()
    persistState()
  }

  function setTheme(theme: ReaderPreferences['theme']) {
    state.preferences.theme = theme
    persistState()
  }

  function toggleRandomMode() {
    state.preferences.randomMode = !state.preferences.randomMode
    persistState()
  }

  function setFontSize(size: number) {
    state.preferences.fontSize = Math.min(44, Math.max(24, size))
    persistState()
  }

  function updateBookContent(bookId: string, newContent: string) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book) {
      return
    }

    const cleanContent = newContent.trim()
    if (!cleanContent) {
      uni.showToast({ title: '文件内容为空', icon: 'none' })
      return
    }

    const newChapters = parseChapters(cleanContent, state.preferences.chapterPattern)
    const safeChapterIndex = Math.min(book.progress.chapterIndex, Math.max(0, newChapters.length - 1))

    book.content = cleanContent
    book.chapters = newChapters
    book.wordCount = cleanContent.replace(/\s+/g, '').length
    book.updatedAt = Date.now()
    book.progress = { chapterIndex: safeChapterIndex, pageIndex: 0 }

    persistState()
  }

  function appendBookContent(bookId: string, additionalContent: string) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book) {
      return
    }

    const separator = book.content.endsWith('\n') ? '\n' : '\n\n'
    const merged = book.content + separator + additionalContent.trim()
    const newChapters = parseChapters(merged, state.preferences.chapterPattern)

    book.content = merged
    book.chapters = newChapters
    book.wordCount = merged.replace(/\s+/g, '').length
    book.updatedAt = Date.now()

    persistState()
  }

  function deleteChapter(bookId: string, chapterIndex: number) {
    const book = state.books.find((item) => item.id === bookId)
    if (!book) {
      return
    }
    if (book.chapters.length <= 1) {
      uni.showToast({ title: '至少保留一章', icon: 'none' })
      return
    }

    const chapterPattern = buildChapterPatternRegExp(state.preferences.chapterPattern)
    const remaining = book.chapters.filter((_, i) => i !== chapterIndex)
    const newContent = remaining
      .map((ch) => {
        // If the chapter title matches the pattern it was a proper heading; prepend it back.
        // The preamble chapter (title=="开始" or similar non-matching title) is included as-is.
        const titleLine = chapterPattern.test(ch.title) ? ch.title + '\n' : ''
        return titleLine + ch.content
      })
      .join('\n\n')

    const newChapters = parseChapters(newContent, state.preferences.chapterPattern)

    let newChapterIndex = book.progress.chapterIndex
    if (chapterIndex < book.progress.chapterIndex) {
      newChapterIndex = Math.max(0, book.progress.chapterIndex - 1)
    } else if (chapterIndex === book.progress.chapterIndex) {
      newChapterIndex = Math.min(chapterIndex, Math.max(0, newChapters.length - 1))
    }
    newChapterIndex = clamp(newChapterIndex, 0, Math.max(newChapters.length - 1, 0))

    book.content = newContent
    book.chapters = newChapters
    book.wordCount = newContent.replace(/\s+/g, '').length
    book.updatedAt = Date.now()
    book.progress = { chapterIndex: newChapterIndex, pageIndex: 0 }

    persistState()
  }

  function updateChapterPattern(pattern: string): PatternUpdateResult {
    const normalizedPattern = pattern.trim() || defaultChapterPattern

    try {
      buildChapterPatternRegExp(normalizedPattern)
    } catch (_) {
      return {
        ok: false,
        message: '目录规则无效，请检查正则表达式',
      }
    }

    state.preferences.chapterPattern = normalizedPattern
    state.books = state.books.map((book) => rebuildBook(book, state.preferences.chapterPattern))
    persistState()

    return {
      ok: true,
      message: '规则已更新',
    }
  }

  return {
    books,
    archivedBooks,
    activeBook,
    preferences,
    importBookFromText,
    openBook,
    archiveBook,
    restoreBook,
    updateReading,
    setTheme,
    setFontSize,
    updateBookContent,
    appendBookContent,
    deleteChapter,
    toggleRandomMode,
    updateChapterPattern,
  }
}

function buildBook(title: string, content: string): Book {
  const normalizedContent = normalizeText(content)
  const chapters = parseChapters(normalizedContent, state.preferences.chapterPattern)
  const timestamp = Date.now()

  return {
    id: `book-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    content: normalizedContent,
    chapters,
    isArchived: false,
    wordCount: normalizedContent.replace(/\s+/g, '').length,
    createdAt: timestamp,
    updatedAt: timestamp,
    lastReadAt: timestamp,
    progress: {
      chapterIndex: 0,
      pageIndex: 0,
    },
  }
}

function rebuildBook(book: Book, pattern: string): Book {
  const chapters: Chapter[] = parseChapters(book.content, pattern)
  const progress = normalizeProgress(book.progress, chapters.length)

  return {
    ...book,
    chapters,
    isArchived: Boolean(book.isArchived),
    updatedAt: Date.now(),
    progress: {
      chapterIndex: progress.chapterIndex,
      pageIndex: 0,
    },
  }
}

function normalizeBook(book: Book, pattern: string): Book {
  const normalizedContent = normalizeText(book.content)
  const sourceChapters = Array.isArray(book.chapters) && book.chapters.length > 0
    ? book.chapters
    : parseChapters(normalizedContent, pattern)
  const chapters = sourceChapters.map((ch) => {
    const existing = (ch as Chapter & { content?: string }).content
    return {
      ...ch,
      content:
        existing != null
          ? existing
          : normalizedContent.slice(ch.startOffset, ch.endOffset).trim() || ch.title,
    }
  })
  return {
    ...book,
    content: normalizedContent,
    chapters,
    isArchived: Boolean(book.isArchived),
    progress: normalizeProgress(book.progress, chapters.length),
  }
}

function normalizePreferences(preferences?: Partial<ReaderPreferences>) {
  const nextPattern = preferences?.chapterPattern?.trim() || defaultChapterPattern
  const normalizedPreferences = {
    ...defaultPreferences,
    ...(preferences ?? {}),
  }

  try {
    buildChapterPatternRegExp(nextPattern)
  } catch (_) {
    return {
      ...normalizedPreferences,
      chapterPattern: defaultChapterPattern,
    }
  }

  return {
    ...normalizedPreferences,
    chapterPattern: nextPattern,
  }
}

function normalizeProgress(progress: Book['progress'] | undefined, chapterCount: number) {
  const safeChapterCount = Math.max(chapterCount, 1)
  const rawChapterIndex = typeof progress?.chapterIndex === 'number' ? progress.chapterIndex : 0
  const rawPageIndex = typeof progress?.pageIndex === 'number' ? progress.pageIndex : 0

  return {
    chapterIndex: clamp(rawChapterIndex, 0, safeChapterCount - 1),
    pageIndex: Math.max(0, rawPageIndex),
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function persistState() {
  // Strip chapter.content from stored data to halve the storage footprint.
  // Content is derived from book.content + startOffset/endOffset on next load (in normalizeBook).
  const booksToStore = state.books.map((book) => ({
    ...book,
    chapters: book.chapters.map(({ content: _c, ...rest }) => rest),
  }))
  
  try {
    uni.setStorageSync(STORAGE_KEY, {
      books: booksToStore,
      activeBookId: state.activeBookId,
      preferences: state.preferences,
    })
  } catch (error: any) {
    console.error('[T-Reader] Storage persist failed:', error?.message ?? error)
    throw new Error(`存储失败: ${error?.message ?? '未知错误'}`)
  }
}