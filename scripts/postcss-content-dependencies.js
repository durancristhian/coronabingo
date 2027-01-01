const { resolve } = require('path')

/**
 * Tells webpack which files decide the published classes. PurgeCSS 2 reads them
 * without reporting them, so a cached build would keep the CSS of an earlier
 * one. A folder also covers the files added to it or removed from it.
 */
module.exports = ({ content }) => ({
  postcssPlugin: 'content-dependencies',
  Once(root, { result }) {
    for (const pattern of content) {
      const [folder, ...rest] = pattern.split(/\/[^/]*\*/)
      const path = resolve(folder)
      result.messages.push(
        rest.length
          ? { type: 'dir-dependency', dir: path }
          : { type: 'dependency', file: path },
      )
    }
  },
})
