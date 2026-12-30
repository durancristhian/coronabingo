import useTranslation from 'next-translate/useTranslation'
import { useRouter } from 'next/router'
import React, { ReactNode } from 'react'
import Container from '~/components/Container'
import Heading from '~/components/Heading'
import Select from '~/components/Select'
import i18n from '~/i18n.json'
import { getLanguageChangedEventParams } from '~/utils/analyticsEvents'
import { logEvent as log } from '~/utils/gtag'
import { englishPaths } from '~/utils/localizedPaths'
import { publicPath } from '~/utils/publicContent'

const allLanguages = i18n.locales

interface Props {
  isHeading?: boolean
  selectIcon?: ReactNode
}

export default function Header({ isHeading = true, selectIcon }: Props) {
  const { t, lang } = useTranslation()
  const router = useRouter()

  const languages = allLanguages.map(l => ({
    id: l,
    name: t(`common:language-${l}`),
  }))

  const onLanguageChange = async (nextLanguage: string) => {
    if (nextLanguage === lang) return

    const logChange = () =>
      log(
        'language_changed',
        getLanguageChangedEventParams({
          fromLanguage: lang,
          pathname: router.pathname,
          toLanguage: nextLanguage,
        }),
      )

    if (englishPaths[router.pathname]) {
      // Vercel answers client navigations to a rewritten address with the whole
      // page instead of its data, which leaves the screen empty. Load it instead,
      // keeping any query or fragment.
      logChange()
      window.location.replace(
        router.asPath.replace(
          /^[^?#]*/,
          publicPath(router.pathname, nextLanguage),
        ),
      )
      return
    }

    const didNavigate = await router.replace(
      { pathname: router.pathname, query: router.query },
      router.asPath,
      { locale: nextLanguage },
    )

    if (didNavigate) logChange()
  }

  const href = lang === i18n.defaultLocale ? '/' : `/${lang}`

  const brand = (
    <a href={href} className="cb-brand duration-150 ease-in-out transition">
      Coronabingo
    </a>
  )

  return (
    <header className="cb-header bg-white px-4 py-2 shadow">
      <Container size="large">
        <div className="flex flex-wrap items-center justify-between">
          {isHeading ? (
            <Heading type="h1">{brand}</Heading>
          ) : (
            <p className="text-xl md:text-2xl">{brand}</p>
          )}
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
