import { writeFileSync } from 'fs'
import { join } from 'path'
import { generateTickets } from './ticket-generator'

writeFileSync(
  join(__dirname, '../public/tickets-v2.json'),
  JSON.stringify(generateTickets()),
)
console.log('Tickets generated. Run npm run validate-tickets to check them.')
