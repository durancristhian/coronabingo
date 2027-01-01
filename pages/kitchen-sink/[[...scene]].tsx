import { GetStaticPaths, GetStaticProps } from 'next'
import dynamic from 'next/dynamic'
import { loadPageTranslations } from '~/utils/pageTranslations'

// Only for development: in production every address answers 404. Keep the
// condition inside the expression, so that the build leaves the code out, and
// the markup in `kitchen-sink/`, because every class named under `pages/` and
// `components/` is published.
const KitchenSink =
  process.env.NODE_ENV === 'production'
    ? () => null
    : dynamic(() => import('~/kitchen-sink'))

export const getStaticPaths: GetStaticPaths = async () => ({
  fallback: 'blocking',
  paths: [],
})

export const getStaticProps: GetStaticProps = async context => {
  if (process.env.NODE_ENV === 'production') return { notFound: true }

  const pages = await Promise.all(
    ['index', 'printableKit'].map(file => loadPageTranslations(file)(context)),
  )

  return {
    props: {
      namespaces: Object.assign({}, ...pages.map(p => p.props.namespaces)),
      scene: context.params?.scene?.[0] || null,
    },
  }
}

export default KitchenSink
