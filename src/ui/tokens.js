import { t } from '../i18n/index.js'
import { fmt } from '../game/format.js'

// "1 token", "5 tokens"
export const tokensText = n => t(n === 1 ? 'tower.token' : 'tower.tokens', { n: fmt(n) })
