import { Translate } from 'next-translate'
import Error from '~/components/Error'
import HomeLink from '~/components/HomeLink'
import Layout from '~/components/Layout'
import Loading from '~/components/Loading'
import Message from '~/components/Message'
import { Room } from '~/interfaces/models/Room'
import { isRoomOld } from '~/utils/isRoomOld'

/**
 * What a room page shows instead of a usable room. Call it, never render it as
 * a component: Layout would remount and lose the focus of the feedback field.
 */
export const renderUnavailableRoom = (
  t: Translate,
  loading: boolean,
  error: boolean,
  room: Room | null,
) => {
  if (loading) {
    return (
      <Layout loading>
        <Loading />
      </Layout>
    )
  }

  if (error) {
    return (
      <Layout>
        <Error />
      </Layout>
    )
  }

  if (!room) {
    return (
      <Layout>
        <Message actions={<HomeLink />} type="error">
          {t('common:unexisting-room')}
        </Message>
      </Layout>
    )
  }

  if (isRoomOld(room)) {
    return (
      <Layout>
        <Message actions={<HomeLink />} type="error">
          {t('common:outdated-room')}
        </Message>
      </Layout>
    )
  }

  return null
}
