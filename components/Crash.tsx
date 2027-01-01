import Head from 'next/head'
import { useRouter } from 'next/router'
import Button from '~/components/Button'
import ButtonLink from '~/components/ButtonLink'
import Container from '~/components/Container'
import { ArrowsCycleIcon, HouseIcon } from '~/components/icons'
import Message from '~/components/Message'
import { appTranslations } from '~/utils/appTranslations'
import { publicPath } from '~/utils/publicContent'

/**
 * Replaces the whole app when it breaks. What broke may be any of our contexts
 * or the translations, so it uses none of them: only pieces without state, and
 * texts that are already loaded.
 */
export default function Crash() {
  const { locale, pathname } = useRouter()
  const lang = locale === 'en' ? 'en' : 'es'
  const texts = appTranslations[lang].common
  const home = publicPath('/', lang)

  return (
    <div className="cb-layout flex flex-col min-h-screen">
      <Head>
        <title>{`${texts.crash.title} | Coronabingo`}</title>
      </Head>
      <header className="cb-header px-4 py-3">
        <Container size="large">
          <h1 className="text-xl md:text-2xl">
            <a className="cb-brand" href={home}>
              Coronabingo
            </a>
          </h1>
        </Container>
      </header>
      <main className="cb-layout-main flex-auto">
        <div className="cb-page-content" role="alert">
          <Container size="medium">
            <Message
              actions={
                <>
                  <Button
                    iconLeft={<ArrowsCycleIcon />}
                    id="reload"
                    onClick={() => window.location.reload()}
                  >
                    {texts.reload}
                  </Button>
                  <ButtonLink
                    color="green"
                    href={home}
                    iconLeft={<HouseIcon />}
                  >
                    {texts['not-found'].home}
                  </ButtonLink>
                </>
              }
              type="error"
            >
              {pathname.startsWith('/room/')
                ? texts.crash.room
                : texts.crash.page}
            </Message>
          </Container>
        </div>
      </main>
    </div>
  )
}
