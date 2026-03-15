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
  let resolver: any
  let inputStream: any
  let scanner: any

  try {
    resolver = android.invoke(main, 'getContentResolver')
    if (!resolver) throw new Error('Failed to get ContentResolver')
    
    inputStream = android.invoke(resolver, 'openInputStream', uri)
    if (!inputStream) throw new Error('Failed to open input stream')
    
    scanner = android.newObject('java.util.Scanner', inputStream, 'UTF-8')
    if (!scanner) throw new Error('Failed to create Scanner')

    android.invoke(scanner, 'useDelimiter', '\\A')
    const hasNext: boolean = android.invoke(scanner, 'hasNext')
    const content = hasNext ? android.invoke(scanner, 'next') : ''
    
    return content || ''
  } catch (error: any) {
    throw new Error(`读取文件内容失败: ${error?.message ?? '未知错误'}`)
  } finally {
    try {
      if (scanner) android.invoke(scanner, 'close')
    } catch (_) {}
    try {
      if (inputStream) android.invoke(inputStream, 'close')
    } catch (_) {}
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
    const android = plus.android as any

    handlers.set(requestCode, (resultCode, data) => {
      try {
        if (resultCode !== ACTIVITY_RESULT_OK || !data) {
          reject(new AndroidFilePickerError('cancelled', '已取消选择文件'))
          return
        }

        const uri = android.invoke(data, 'getData')
        if (!uri) {
          reject(new AndroidFilePickerError('cancelled', '未选择文件'))
          return
        }

        resolve({
          title: readDisplayName(main, uri),
          content: readTextContent(main, uri),
        })
      } catch (error: any) {
        reject(new Error(`处理文件选择结果失败: ${error?.message ?? '未知错误'}`))
      }
    })

    try {
      const intent = android.newObject('android.content.Intent', 'android.intent.action.GET_CONTENT')
      android.invoke(intent, 'setType', 'text/plain')
      android.invoke(intent, 'addCategory', 'android.intent.category.OPENABLE')
      main.startActivityForResult(intent, requestCode)
    } catch (error: any) {
      handlers.delete(requestCode)
      reject(new Error(`启动文件选择器失败: ${error?.message ?? '未知错误'}`))
    }
  })
  // #endif
}