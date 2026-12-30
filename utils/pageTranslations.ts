import { GetStaticPropsContext } from 'next'

/** Puts texts that `_app` does not carry in the built HTML of a page. */
export const loadPageTranslations = (file: string) => async ({
  locale,
}: GetStaticPropsContext) => {
  const { default: texts } = await import(`~/locales/${locale}/${file}.json`)

  return { props: { namespaces: { [file]: texts } } }
}
