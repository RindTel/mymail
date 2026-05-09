import React, { useState, useEffect, useRef } from 'react'
import { initGoogleAuth, requestToken, signOut, fetchEmails, sendReply, deleteEmail, sendCompose } from './gmail.js'
import styles from './App.module.css'

const COLORS = ['#0d1e30', '#0f2010', '#1e1530', '#221a08', '#1a1010', '#101a1a']
const TEXT_COLORS = ['#4a8fd4', '#4ab84a', '#8a6fd4', '#c49030', '#d46060', '#40b0b0']

function avatarStyle(name) {
  const i = (name?.charCodeAt(0) || 0) % COLORS.length
  return { background: COLORS[i], color: TEXT_COLORS[i] }
}

function LoginScreen({ onLogin }) {
  return (
    <div className={styles.login}>
      <div className={styles.loginCard}>
        <div className={styles.loginLogo}>mail</div>
        <p className={styles.loginSub}>your email, your way</p>
        <button className={styles.loginBtn} onClick={onLogin}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
            <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
            <path d="M3.964 10.706A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.038l3.007-2.332z" fill="#FBBC05"/>
            <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.962L3.964 6.294C4.672 4.167 6.656 3.58 9 3.58z" fill="#EA4335"/>
          </svg>
          Sign in with Google
        </button>
      </div>
    </div>
  )
}

function ComposeModal({ onClose, onSend }) {
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSend = async () => {
    if (!to.trim() || !body.trim()) return
    setSending(true)
    await onSend(to, subject, body)
    setSending(false)
    setSent(true)
    setTimeout(() => onClose(), 1200)
  }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>New message</span>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <input className={styles.modalInput} placeholder="To" value={to} onChange={e => setTo(e.target.value)} />
        <input className={styles.modalInput} placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} />
        <textarea className={styles.modalBody} placeholder="Write something..." value={body} onChange={e => setBody(e.target.value)} />
        <div className={styles.modalFooter}>
          <button className={styles.sendBtn} onClick={handleSend} disabled={sending || sent}>
            {sent ? '✓ Sent' : sending ? '...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

function EmailRow({ email, active, onClick, onDelete }) {
  return (
    <div className={`${styles.row} ${active ? styles.rowActive : ''}`} onClick={onClick}>
      <div className={`${styles.dot} ${email.unread ? styles.dotUnread : ''}`} />
      <div className={styles.av} style={avatarStyle(email.name)}>{email.initials}</div>
      <div className={styles.rowInfo}>
        <div className={styles.rowTop}>
          <span className={`${styles.rowName} ${email.unread ? styles.bold : ''}`}>{email.name}</span>
          <span className={styles.rowTime}>{email.time}</span>
        </div>
        <div className={`${styles.rowSub} ${email.unread ? styles.bold : ''}`}>{email.subject}</div>
      </div>
      <button className={styles.deleteBtn} onClick={e => { e.stopPropagation(); onDelete(email.id) }} title="Delete">🗑</button>
    </div>
  )
}

function Detail({ email, onClose, onReply, onDelete }) {
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSend = async () => {
    if (!reply.trim()) return
    setSending(true)
    await onReply(email.email, email.subject, reply)
    setReply('')
    setSending(false)
    setSent(true)
    setTimeout(() => setSent(false), 2000)
  }

  return (
    <div className={styles.detail}>
      <div className={styles.dHead}>
        <div className={styles.dTopRow}>
          <div className={styles.dSubject}>{email.subject}</div>
          <div className={styles.dActions}>
            <button className={styles.trashBtn} onClick={async () => { await onDelete(email.id); onClose() }} title="Trash">🗑</button>
            <button className={styles.closeBtn} onClick={onClose}>✕</button>
          </div>
        </div>
        <div className={styles.dFrom}>
          <div className={styles.dAv} style={avatarStyle(email.name)}>{email.initials}</div>
          <div>
            <div className={styles.dName}>{email.name}</div>
            <div className={styles.dEmail}>{email.email}</div>
          </div>
          <div className={styles.dTime}>{email.time}</div>
        </div>
      </div>
      <div className={styles.dBody}>
        <pre className={styles.bodyText}>{email.body || '(empty)'}</pre>
      </div>
      <div className={styles.replyBar}>
        <textarea className={styles.replyInput} placeholder={`Reply to ${email.name}...`} value={reply} onChange={e => setReply(e.target.value)} rows={2} />
        <button className={styles.sendBtn} onClick={handleSend} disabled={sending}>
          {sent ? '✓' : sending ? '...' : 'Send'}
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [token, setToken] = useState(null)
  const [folder, setFolder] = useState('INBOX')
  const [emails, setEmails] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [composing, setComposing] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    initGoogleAuth((tok) => setToken(tok))
  }, [])

  const loadEmails = async (showLoader = true) => {
    if (showLoader) setLoading(true)
    else setRefreshing(true)
    setSelected(null)
    try {
      const data = await fetchEmails(folder)
      setEmails(data)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (!token) return
    loadEmails(true)
  }, [token, folder])

  const handleDelete = async (id) => {
    await deleteEmail(id)
    setEmails(prev => prev.filter(e => e.id !== id))
  }

  if (!token) return <LoginScreen onLogin={requestToken} />

  const nav = [
    { id: 'INBOX', label: 'Inbox' },
    { id: 'SENT', label: 'Sent' },
    { id: 'TRASH', label: 'Trash' },
  ]

  return (
    <div className={styles.app}>
      <div className={`${styles.sidebar} ${sidebarOpen ? '' : styles.sidebarCollapsed}`}>
        <div className={styles.logo}>
          mail
          <button className={styles.collapseBtn} onClick={() => setSidebarOpen(false)}>←</button>
        </div>
        <button className={styles.composeBtn} onClick={() => setComposing(true)}>+ Compose</button>
        <nav className={styles.nav}>
          {nav.map(n => (
            <div key={n.id} className={`${styles.navItem} ${folder === n.id ? styles.navActive : ''}`} onClick={() => setFolder(n.id)}>
              {n.label}
            </div>
          ))}
        </nav>
        <div className={styles.signOut} onClick={() => { signOut(); setToken(null) }}>Sign out</div>
      </div>

      <div className={styles.main}>
        <div className={styles.topbar}>
          {!sidebarOpen && <button className={styles.expandBtn} onClick={() => setSidebarOpen(true)}>☰</button>}
          <div className={styles.folderLabel}>{nav.find(n => n.id === folder)?.label}</div>
          <button className={`${styles.refreshBtn} ${refreshing ? styles.spinning : ''}`} onClick={() => loadEmails(false)} title="Refresh" disabled={refreshing}>↻</button>
        </div>

        <div className={styles.listWrap}>
          {loading ? (
            <div className={styles.loading}>Loading...</div>
          ) : emails.length === 0 ? (
            <div className={styles.empty}>Nothing here</div>
          ) : (
            emails.map(e => (
              <EmailRow key={e.id} email={e} active={selected?.id === e.id} onClick={() => setSelected(e)} onDelete={handleDelete} />
            ))
          )}
        </div>
      </div>

      {selected && <Detail email={selected} onClose={() => setSelected(null)} onReply={sendReply} onDelete={handleDelete} />}
      {composing && <ComposeModal onClose={() => setComposing(false)} onSend={sendCompose} />}
    </div>
  )
}
