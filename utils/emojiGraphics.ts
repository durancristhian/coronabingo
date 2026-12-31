// Static imports let webpack publish each graphic under a content hash.
import { Emojis } from '~/interfaces/custom/Emojis'
import emoji_airplane from '~/assets/emojis/airplane.svg'
import emoji_banana from '~/assets/emojis/banana.svg'
import emoji_basketball from '~/assets/emojis/basketball.svg'
import emoji_deciduous_tree from '~/assets/emojis/deciduous_tree.svg'
import emoji_earth_americas from '~/assets/emojis/earth_americas.svg'
import emoji_flag_ar from '~/assets/emojis/flag-ar.svg'
import emoji_game_die from '~/assets/emojis/game_die.svg'
import emoji_rainbow from '~/assets/emojis/rainbow.svg'
import emoji_snail from '~/assets/emojis/snail.svg'
import emoji_tornado from '~/assets/emojis/tornado.svg'
import emoji_us from '~/assets/emojis/us.svg'
import emoji_volcano from '~/assets/emojis/volcano.svg'

const emojiGraphics: Record<keyof Emojis, string> = {
  airplane: emoji_airplane,
  banana: emoji_banana,
  basketball: emoji_basketball,
  deciduous_tree: emoji_deciduous_tree,
  earth_americas: emoji_earth_americas,
  'flag-ar': emoji_flag_ar,
  game_die: emoji_game_die,
  rainbow: emoji_rainbow,
  snail: emoji_snail,
  tornado: emoji_tornado,
  us: emoji_us,
  volcano: emoji_volcano,
}

export default emojiGraphics
