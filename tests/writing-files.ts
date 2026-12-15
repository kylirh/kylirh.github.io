import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

const writingDir = 'src/content/writing'

// Derive expectations from source files independently of the generated site.
export function writingFiles() {
  return globSync('**/*.md', { cwd: writingDir }).map((file) => {
    const source = readFileSync(join(writingDir, file), 'utf8')
    const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source)
    if (!header) throw new Error(`Missing frontmatter in ${file}`)
    const data = parse(header[1])
    return { file, draft: data.draft === true }
  })
}
