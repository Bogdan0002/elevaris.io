export interface CsvParseResult {
  delimiter: string
  headers: string[]
  rows: Record<string, string>[]
  errors: Array<{ row: number; reason: string }>
}

const DELIMITERS = [',', ';', '\t', '|']

export function detectDelimiter(sample: string): string {
  const line = sample.replace(/^\uFEFF/, '').split(/\r?\n/).find((item) => item.trim()) || ''
  let best = ','
  let bestCount = -1
  for (const delimiter of DELIMITERS) {
    const count = splitCsvLine(line, delimiter).length
    if (count > bestCount) {
      best = delimiter
      bestCount = count
    }
  }
  return best
}

export function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i += 1
        } else quoted = false
      } else current += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) {
      cells.push(current)
      current = ''
    } else current += char
  }
  cells.push(current)
  return cells
}

/** Parse a whole CSV, including quoted commas and embedded newlines. */
export function parseCsv(text: string, delimiter?: string): CsvParseResult {
  const source = text.replace(/^\uFEFF/, '')
  const sep = delimiter || detectDelimiter(source)
  const records: string[][] = []
  let row: string[] = []
  let current = ''
  let quoted = false
  const errors: Array<{ row: number; reason: string }> = []

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          current += '"'
          i += 1
        } else quoted = false
      } else current += char
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === sep) {
      row.push(current)
      current = ''
      continue
    }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1
      row.push(current)
      current = ''
      if (row.some((cell) => cell.trim())) records.push(row)
      row = []
      continue
    }
    current += char
  }
  if (quoted) errors.push({ row: records.length + 1, reason: 'A quoted field was not closed' })
  if (current || row.length) {
    row.push(current)
    if (row.some((cell) => cell.trim())) records.push(row)
  }

  const headers = (records.shift() || []).map((header, index) => header.trim() || `column_${index + 1}`)
  const rows: Record<string, string>[] = []
  records.forEach((cells, index) => {
    if (cells.length !== headers.length) {
      errors.push({ row: index + 2, reason: `Expected ${headers.length} columns, found ${cells.length}` })
    }
    const item: Record<string, string> = {}
    headers.forEach((header, cellIndex) => {
      item[header] = (cells[cellIndex] || '').trim()
    })
    rows.push(item)
  })
  return { delimiter: sep, headers, rows, errors }
}

export function parseCsvChunk(text: string, delimiter: string, headers?: string[]): { headers: string[]; rows: Record<string, string>[]; rest: string } {
  const parsed = parseCsv(headers ? `${headers.join(delimiter)}\n${text}` : text, delimiter)
  return { headers: headers || parsed.headers, rows: parsed.rows, rest: '' }
}
