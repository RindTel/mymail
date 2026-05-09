const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const SCOPES = 'https://www.googleapis.com/auth/gmail.modify'

let tokenClient = null
let accessToken = null

export function initGoogleAuth(onToken) {
  return new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: (resp) => {
          if (resp.access_token) {
            accessToken = resp.access_token
            onToken(resp.access_token)
          }
        },
      })
      resolve()
    }
    document.head.appendChild(script)
  })
}

export function requestToken() {
  tokenClient?.requestAccessToken()
}

export function signOut() {
  if (accessToken) {
    window.google.accounts.oauth2.revoke(accessToken)
    accessToken = null
  }
}

async function gmailFetch(path) {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  return res.json()
}

function decodeBody(payload) {
  const findText = (parts) => {
    for (const p of parts || []) {
      if (p.mimeType === 'text/plain' && p.body?.data) return p.body.data
      if (p.parts) { const r = findText(p.parts); if (r) return r }
    }
    return null
  }
  let data = payload.body?.data || findText(payload.parts)
  if (!data) return ''
  return atob(data.replace(/-/g, '+').replace(/_/g, '/'))
}

function getHeader(headers, name) {
  return headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || ''
}

function parseFrom(from) {
  const m = from.match(/^(.+?)\s*<(.+)>$/)
  if (m) return { name: m[1].replace(/"/g, ''), email: m[2] }
  return { name: from, email: from }
}

function timeLabel(dateStr) {
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now - d
  if (diff < 86400000 && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  }
  if (diff < 172800000) return 'Yesterday'
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export async function fetchEmails(folder = 'INBOX') {
  const labelMap = { INBOX: 'INBOX', SENT: 'SENT', TRASH: 'TRASH' }
  const label = labelMap[folder] || 'INBOX'
  const list = await gmailFetch(`messages?labelIds=${label}&maxResults=20`)
  if (!list.messages) return []

  const emails = await Promise.all(
    list.messages.map(async ({ id }) => {
      const msg = await gmailFetch(`messages/${id}?format=full`)
      const h = msg.payload.headers
      const from = parseFrom(getHeader(h, 'From'))
      const isUnread = msg.labelIds?.includes('UNREAD')
      return {
        id,
        name: from.name,
        email: from.email,
        subject: getHeader(h, 'Subject') || '(no subject)',
        time: timeLabel(getHeader(h, 'Date')),
        body: decodeBody(msg.payload),
        unread: isUnread,
        initials: from.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
      }
    })
  )
  return emails
}

export async function sendReply(toEmail, subject, body) {
  const profile = await gmailFetch('profile')
  const from = profile.emailAddress
  const raw = btoa(
    `From: ${from}\r\nTo: ${toEmail}\r\nSubject: Re: ${subject}\r\n\r\n${body}`
  ).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

  await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  })
}

export async function deleteEmail(id) {
  await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/trash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  })
}

export async function sendCompose(toEmail, subject, body) {
  const profile = await gmailFetch('profile')
  const from = profile.emailAddress
  const raw = btoa(
    `From: ${from}\r\nTo: ${toEmail}\r\nSubject: ${subject}\r\n\r\n${body}`
  ).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

  await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  })
}
