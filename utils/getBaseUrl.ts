import Router from 'next/router'

export function getBaseUrl() {
  return `${window.location.origin}/${Router.locale}`
}
