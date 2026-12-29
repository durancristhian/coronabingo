import assert from 'assert'
import { hash } from 'crypto'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  validateOwnTicketCatalog,
  validateTicketCatalog,
} from './ticket-catalog'

const read = (name: string) =>
  readFileSync(join(__dirname, '../public', name), 'utf8')

const metadata = JSON.parse(read('tickets-metadata.json'))
validateTicketCatalog(JSON.parse(read('tickets.json')), metadata)

const ownTickets = read('tickets-v2.json')
validateOwnTicketCatalog(JSON.parse(ownTickets), metadata)
// Cards already printed or dealt must keep their numbers.
assert.strictEqual(
  hash('sha256', ownTickets),
  'f78a1e360972f60c752d7384d7c3b3e260325ff76b94bf9d8149e5ec096267f4',
  'Our own cards must never change',
)
console.log(
  'Both ticket catalogs have valid counts, capacity and shared-number limits.',
)
