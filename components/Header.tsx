import useTranslation from 'next-translate/useTranslation'
import { useRouter } from 'next/router'
import React, { ReactNode } from 'react'
import Container from '~/components/Container'
import Heading from '~/components/Heading'
import Select from '~/components/Select'
import i18n from '~/i18n.json'
import { getLanguageChangedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { englishPaths, localizedPath } from '~/utils/localizedPaths'

const allLanguages = i18n.locales

export default function Header({ selectIcon }: { selectIcon?: ReactNode }) {
  const { t, lang } = useTranslation()
  const router = useRouter()

  const languages = allLanguages.map(l => ({
    id: l,
    name: t(`common:language-${l}`),
  }))

  const onLanguageChange = async (nextLanguage: string) => {
    if (nextLanguage === lang) return

    const address = englishPaths[router.pathname]
      ? // Keeps any query or fragment.
        router.asPath.replace(
          /^[^?#]*/,
          localizedPath(router.pathname, nextLanguage),
        )
      : router.asPath
    const didNavigate = await router.replace(
      { pathname: router.pathname, query: router.query },
      address,
      { locale: nextLanguage },
    )

    if (!didNavigate) return

    log(
      'language_changed',
      getLanguageChangedEventParams({
        fromLanguage: lang,
        pathname: router.pathname,
        toLanguage: nextLanguage,
      }),
    )
  }

  const href = lang === i18n.defaultLocale ? '/' : `/${lang}`

  return (
    <header className="cb-header bg-white px-4 py-2 shadow">
      <Container size="large">
        <div className="flex items-center justify-between">
          <Heading type="h1">
            <a
              href={href}
              className="cb-brand duration-150 ease-in-out focus:outline-none focus:shadow-outline outline-none transition"
            >
              Coronabingo
            </a>
          </Heading>
          <div className="cb-language-select">
            <Select
              icon={selectIcon}
              id="language"
              aria-label={t('common:language')}
              onChange={onLanguageChange}
              options={languages}
              value={lang}
            />
          </div>
        </div>
      </Container>
    </header>
  )
}
