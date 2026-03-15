export type ReaderTheme = 'paper' | 'night'

export interface Chapter {
  id: string
  title: string
  content: string
  startOffset: number
  endOffset: number
}

export interface ReadingProgress {
  chapterIndex: number
  pageIndex: number
}

export interface Book {
  id: string
  title: string
  content: string
  chapters: Chapter[]
  isArchived: boolean
  wordCount: number
  createdAt: number
  updatedAt: number
  lastReadAt: number
  progress: ReadingProgress
}

export interface ReaderPreferences {
  theme: ReaderTheme
  randomMode: boolean
  chapterPattern: string
  pageSize: number
  fontSize: number
}

export interface LibraryState {
  initialized: boolean
  books: Book[]
  activeBookId: string | null
  preferences: ReaderPreferences
}