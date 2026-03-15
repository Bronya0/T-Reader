const ACTIVITY_RESULT_OK = -1

type AndroidResultHandler = (resultCode: number, data: any) => void
type MainActivity = {
  onActivityResult?: (requestCode: number, resultCode: number, data: any) => void
  startActivityForResult: (intent: any, requestCode: number) => void
}

export interface PickedTextFile {
  title: string
  content: string
}

export class AndroidFilePickerError extends Error {
  code: 'busy' | 'cancelled' | 'unsupported'

  constructor(code: 'busy' | 'cancelled' | 'unsupported', message: string) {
    super(message)
    this.name = 'AndroidFilePickerError'
    this.code = code
  }
}

const handlers = new Map<number, AndroidResultHandler>()
let dispatcherInstalled = false
let previousOnActivityResult: ((requestCode: number, resultCode: number, data: any) => void) | null = null

function getMainActivity() {
  const android = plus.android as any
  return android.runtimeMainActivity() as MainActivity
}

function ensureDispatcher() {
  const main = getMainActivity()

  if (dispatcherInstalled) {
    return main
  }

  previousOnActivityResult = typeof main.onActivityResult === 'function' ? main.onActivityResult.bind(main) : null
  main.onActivityResult = (requestCode: number, resultCode: number, data: any) => {
    const handler = handlers.get(requestCode)

    if (handler) {
      handlers.delete(requestCode)
      handler(resultCode, data)
      return
    }

    previousOnActivityResult?.(requestCode, resultCode, data)
  }

  dispatcherInstalled = true
  return main
}

function readDisplayName(main: any, uri: any) {
  const android = plus.android as any
  let bookTitle = 'novel'

  try {
    const resolver = android.invoke(main, 'getContentResolver')
    const cursor = android.invoke(resolver, 'query', uri, null, null, null, null)

    if (cursor) {
      android.invoke(cursor, 'moveToFirst')
      let columnIndex: number = android.invoke(cursor, 'getColumnIndex', '_display_name')

      if (columnIndex < 0) {
        columnIndex = android.invoke(cursor, 'getColumnIndex', 'display_name')
      }

      if (columnIndex >= 0) {
        const displayName: string = android.invoke(cursor, 'getString', columnIndex)
        if (displayName) {
          bookTitle = displayName.replace(/\.[^.]+$/, '')
        }
      }

      android.invoke(cursor, 'close')
    }

    if (bookTitle === 'novel') {
      const lastSegment: string | null = android.invoke(uri, 'getLastPathSegment')
      if (lastSegment) {
        const namePart = lastSegment.split('/').pop() ?? lastSegment
        const cleaned = namePart.replace(/\.[^.]+$/, '').trim()
        if (cleaned) {
          bookTitle = cleaned
        }
      }
    }
  } catch (_) {
    return bookTitle
  }

  return bookTitle
}

function readTextContent(main: any, uri: any) {
  const android = plus.android as any
  const resolver = android.invoke(main, 'getContentResolver')
  const inputStream = android.invoke(resolver, 'openInputStream', uri)
  const scanner = android.newObject('java.util.Scanner', inputStream, 'UTF-8')

  try {
    android.invoke(scanner, 'useDelimiter', '\\A')
    const hasNext: boolean = android.invoke(scanner, 'hasNext')
    return hasNext ? android.invoke(scanner, 'next') : ''
  } finally {
    android.invoke(scanner, 'close')
    android.invoke(inputStream, 'close')
  }
}

export function pickAndroidTextFile(requestCode: number): Promise<PickedTextFile> {
  // #ifndef APP-PLUS
  return Promise.reject(new AndroidFilePickerError('unsupported', '仅支持 Android App'))
  // #endif

  // #ifdef APP-PLUS
  const main = ensureDispatcher()

  if (handlers.size > 0) {
    return Promise.reject(new AndroidFilePickerError('busy', '已有文件选择正在进行中'))
  }

  return new Promise((resolve, reject) => {
    handlers.set(requestCode, (resultCode, data) => {
      if (resultCode !== ACTIVITY_RESULT_OK || !data) {
        reject(new AndroidFilePickerError('cancelled', '已取消选择文件'))
        return
      }

      const uri = data.getData()
      if (!uri) {
        reject(new AndroidFilePickerError('cancelled', '未选择文件'))
        return
      }

      try {
        resolve({
          title: readDisplayName(main, uri),
          content: readTextContent(main, uri),
        })
      } catch (error) {
        reject(error)
      }
    })

    const android = plus.android as any
    const intent = android.newObject('android.content.Intent', 'android.intent.action.GET_CONTENT')
    android.invoke(intent, 'setType', 'text/plain')
    android.invoke(intent, 'addCategory', 'android.intent.category.OPENABLE')
    main.startActivityForResult(intent, requestCode)
  })
  // #endif
}