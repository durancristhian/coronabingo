import enAdmin from '~/locales/en/admin.json'
import enCommon from '~/locales/en/common.json'
import enPlayer from '~/locales/en/playerId.json'
import enRoom from '~/locales/en/roomId.json'
import esAdmin from '~/locales/es/admin.json'
import esCommon from '~/locales/es/common.json'
import esPlayer from '~/locales/es/playerId.json'
import esRoom from '~/locales/es/roomId.json'

// Room addresses are unknown when building. Shipping their texts with the code
// lets one file per screen and language serve every room, with no function.
// They live in `_app` because it is already loaded when moving between screens:
// Next.js reloads the page if the code of the next one takes over 3.8 seconds.
export const appTranslations = {
  en: { admin: enAdmin, common: enCommon, playerId: enPlayer, roomId: enRoom },
  es: { admin: esAdmin, common: esCommon, playerId: esPlayer, roomId: esRoom },
}
