import assert from 'assert'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { defaultLocale, locales } from '../i18n.json'

const keysOf = (texts: object, path: string): string[] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object'
      ? keysOf(value, `${path}.${key}`)
      : `${path}.${key}`,
  )

const readKeys = (locale: string) => {
  const directory = join(__dirname, '../locales', locale)
  return readdirSync(directory)
    .flatMap(file =>
      keysOf(JSON.parse(readFileSync(join(directory, file), 'utf8')), file),
    )
    .sort()
}

for (const locale of locales.filter(name => name !== defaultLocale)) {
  console.log(`Comparing the keys of ${locale} with ${defaultLocale}`)
  assert.deepStrictEqual(readKeys(locale), readKeys(defaultLocale))
}
