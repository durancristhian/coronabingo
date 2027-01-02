import useTranslation from 'next-translate/useTranslation'
import Box from './Box'
import Heading from './Heading'
import Layout from './Layout'
import {
  publicContact,
  publicLinks,
  publicSocialUrl,
  trustContent,
  TrustPage as TrustPageName,
} from '~/utils/publicContent'

export default function TrustPage({ page }: { page: TrustPageName }) {
  const { lang } = useTranslation()
  const content = trustContent(lang)[page]
  const email = `mailto:${publicContact.email}`
  // The footer has the other links.
  const ownLinks =
    page === 'contact'
      ? [
          publicSocialUrl,
          publicContact.profileUrl,
          email,
          publicContact.feedbackUrl,
        ]
      : [email]
  return (
    <Layout hasOwnTitle>
      <Box>
        <article className="cb-public-prose">
          <Heading type="h1">{content.title}</Heading>
          {content.paragraphs.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <nav
            aria-label={lang === 'en' ? 'More information' : 'Más información'}
          >
            <ul>
              {publicLinks(lang)
                .filter(({ url }) => ownLinks.includes(url))
                .map(link => (
                  <li key={link.url}>
                    <a
                      className="cb-text-link cb-prose-link font-medium underline"
                      href={link.url}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
            </ul>
          </nav>
        </article>
      </Box>
    </Layout>
  )
}
