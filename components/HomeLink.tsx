import useTranslation from 'next-translate/useTranslation'
import ButtonLink from '~/components/ButtonLink'
import { HouseIcon } from '~/components/icons'
import { publicPath } from '~/utils/publicContent'

/** The way out of a page or a room that cannot be used. */
export default function HomeLink() {
  const { lang, t } = useTranslation()

  return (
    <ButtonLink
      color="green"
      href={publicPath('/', lang)}
      iconLeft={<HouseIcon />}
    >
      {t('common:not-found.home')}
    </ButtonLink>
  )
}
