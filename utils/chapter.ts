import type { Chapter } from '../types/reader'

const DEFAULT_PATTERN = String.raw`^(?:第[0-9零一二三四五六七八九十百千两〇]+[章节回卷篇幕集部].*|章\s*.+)$`

export const defaultChapterPattern = DEFAULT_PATTERN

export function buildChapterPatternRegExp(pattern: string) {
  return new RegExp(pattern)
}

export function parseChapters(content: string, pattern: string = DEFAULT_PATTERN): Chapter[] {
  const normalized = normalizeText(content)
  const lineRegex = buildChapterPatternRegExp(pattern)
  const lines = normalized.split('\n')
  const lineOffsets = buildLineOffsets(lines)
  const headingIndexes: Array<{ index: number; title: string }> = []

  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) {
      return
    }
    if (lineRegex.test(trimmed)) {
      headingIndexes.push({ index, title: trimmed })
    }
  })

  if (headingIndexes.length === 0) {
    return [
      {
        id: 'chapter-1',
        title: '正文',
        content: normalized,
        startOffset: 0,
        endOffset: normalized.length,
      },
    ]
  }

  const chapters: Chapter[] = []

  if (hasTextBefore(lines, 0, headingIndexes[0].index)) {
    chapters.push(createChapter('开始', 0, headingIndexes[0].index, lineOffsets, lines, false, chapters.length + 1))
  }

  headingIndexes.forEach((heading, chapterIndex) => {
    const nextHeading = headingIndexes[chapterIndex + 1]
    chapters.push(
      createChapter(
        heading.title,
        heading.index,
        nextHeading?.index ?? lines.length,
        lineOffsets,
        lines,
        true,
        chapters.length + 1,
      ),
    )
  })

  return chapters
}

export function paginateChapter(content: string, pageSize: number): string[] {
  const normalized = normalizeText(content)
  const paragraphs = normalized.split('\n').filter(Boolean)

  if (paragraphs.length === 0) {
    return ['']
  }

  const pages: string[] = []
  let currentPage = ''

  paragraphs.forEach((paragraph) => {
    const prefixed = `　　${paragraph.trim()}\n`

    if (prefixed.length > pageSize) {
      flushPage()
      for (let start = 0; start < prefixed.length; start += pageSize) {
        pages.push(prefixed.slice(start, start + pageSize).trimEnd())
      }
      return
    }

    if ((currentPage + prefixed).length > pageSize) {
      flushPage()
    }

    currentPage += prefixed
  })

  flushPage()

  return pages.length > 0 ? pages : ['']

  function flushPage() {
    if (!currentPage.trim()) {
      currentPage = ''
      return
    }

    pages.push(currentPage.trimEnd())
    currentPage = ''
  }
}

export function calcOverallProgress(chapters: Chapter[], chapterIndex: number, pageIndex: number, pageCount: number) {
  if (chapters.length === 0) {
    return 0
  }

  const safeChapterIndex = clamp(chapterIndex, 0, chapters.length - 1)
  const chapterBase = safeChapterIndex / chapters.length
  const chapterWeight = 1 / chapters.length
  const pageProgress = pageCount <= 1 ? 0 : clamp(pageIndex / Math.max(pageCount - 1, 1), 0, 1)

  return Number(((chapterBase + pageProgress * chapterWeight) * 100).toFixed(1))
}

export function calcChapterProgress(pageIndex: number, pageCount: number) {
  if (pageCount <= 1) {
    return 0
  }

  return Number((clamp(pageIndex / (pageCount - 1), 0, 1) * 100).toFixed(1))
}

export function normalizeText(content: string) {
  return content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
}

function buildLineOffsets(lines: string[]) {
  const offsets: number[] = []
  let cursor = 0

  lines.forEach((line) => {
    offsets.push(cursor)
    cursor += line.length + 1
  })

  return offsets
}

function hasTextBefore(lines: string[], startLine: number, endLine: number) {
  return lines.slice(startLine, endLine).some((line) => line.trim().length > 0)
}

function createChapter(
  title: string,
  startLine: number,
  endLine: number,
  lineOffsets: number[],
  lines: string[],
  excludeTitleLine: boolean,
  chapterNumber: number,
): Chapter {
  const contentStartLine = excludeTitleLine ? Math.min(startLine + 1, endLine) : startLine
  const segmentLines = lines.slice(contentStartLine, endLine)
  const segment = segmentLines.join('\n').trim()
  const safeContent = segment || title
  const startOffset = lineOffsets[Math.min(contentStartLine, lines.length - 1)] ?? 0
  const endSourceLine = Math.max(endLine - 1, contentStartLine)
  const endOffset = (lineOffsets[endSourceLine] ?? startOffset) + (lines[endSourceLine]?.length ?? safeContent.length)

  return {
    id: `chapter-${chapterNumber}`,
    title,
    content: safeContent,
    startOffset,
    endOffset,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}