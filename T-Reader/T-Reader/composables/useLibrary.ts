import { computed, reactive } from 'vue'
import type { Book, Chapter, LibraryState, ReaderPreferences } from '../types/reader'
import { defaultChapterPattern, parseChapters } from '../utils/chapter'

const STORAGE_KEY = 't-reader-library-v1'

const defaultPreferences: ReaderPreferences = {
  theme: 'paper',
  randomMode: false,
  chapterPattern: defaultChapterPattern,
  pageSize: 760,
}

const state = reactive<LibraryState>({
  initialized: false,
  books: [],
  activeBookId: null,
  preferences: defaultPreferences,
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
      state.books = Array.isArray(stored.books) ? stored.books.map(normalizeBook) : []
      state.activeBookId = typeof stored.activeBookId === 'string' ? stored.activeBookId : null
      state.preferences = {
        ...defaultPreferences,
        ...(stored.preferences ?? {}),
      }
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

    book.progress.chapterIndex = chapterIndex
    book.progress.pageIndex = pageIndex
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

  function updateChapterPattern(pattern: string) {
    state.preferences.chapterPattern = pattern.trim() || defaultChapterPattern
    state.books = state.books.map((book) => rebuildBook(book, state.preferences.chapterPattern))
    persistState()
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
    toggleRandomMode,
    updateChapterPattern,
  }
}

function buildBook(title: string, content: string): Book {
  const chapters = parseChapters(content, state.preferences.chapterPattern)
  const timestamp = Date.now()

  return {
    id: `book-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    content,
    chapters,
    isArchived: false,
    wordCount: content.replace(/\s+/g, '').length,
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
  const nextChapterIndex = Math.min(book.progress.chapterIndex, chapters.length - 1)

  return {
    ...book,
    chapters,
    isArchived: Boolean(book.isArchived),
    updatedAt: Date.now(),
    progress: {
      chapterIndex: Math.max(nextChapterIndex, 0),
      pageIndex: 0,
    },
  }
}

function normalizeBook(book: Book): Book {
  return {
    ...book,
    isArchived: Boolean(book.isArchived),
  }
}

function persistState() {
  uni.setStorageSync(STORAGE_KEY, {
    books: state.books,
    activeBookId: state.activeBookId,
    preferences: state.preferences,
  })
}