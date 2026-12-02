import { useEffect, useMemo, useRef, useState } from 'react'
import { ALGORITHMS, type Algorithm } from './hash/HashWorker'
import type { HashInput } from './hash/protocol'
import { useHasher } from './useHasher'
import './App.css'

const LABELS: Record<Algorithm, string> = {
  md5: 'MD5',
  ripemd160: 'RIPEMD-160',
  sha256: 'SHA-256',
  sha512: 'SHA-512',
  'sha3-256': 'SHA3-256',
  keccak256: 'Keccak-256',
  shake128: 'SHAKE128',
  shake256: 'SHAKE256',
}

type Theme = 'light' | 'dark'

const THEME_KEY = 'theme'
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

function useTheme() {
  // null = no explicit choice: follow the browser preference
  const [override, setOverride] = useState<Theme | null>(() => {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  })
  const [system, setSystem] = useState<Theme>(() => (darkQuery().matches ? 'dark' : 'light'))

  useEffect(() => {
    const mq = darkQuery()
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const theme = override ?? system
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem(THEME_KEY, next)
    setOverride(next)
  }
  return { theme, toggle }
}

type Mode = 'text' | 'file'

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${value.toFixed(1)} ${units[i]}`
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button type="button" className="copy" onClick={copy}>
      {copied ? 'Copied!' : 'Copy'}
    </button>
  )
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme()
  const [mode, setMode] = useState<Mode>('text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [selected, setSelected] = useState<Set<Algorithm>>(new Set(ALGORITHMS))
  const [uppercase, setUppercase] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const algorithms = useMemo(() => ALGORITHMS.filter((a) => selected.has(a)), [selected])
  const input = useMemo<HashInput | null>(() => {
    if (mode === 'text') return text ? { type: 'text', text } : null
    return file ? { type: 'file', file } : null
  }, [mode, text, file])

  const { result, progress, busy, error } = useHasher(input, algorithms)

  const toggle = (a: Algorithm) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(a)) next.add(a)
      return next
    })

  const format = (hex: string) => (uppercase ? hex.toUpperCase() : hex)

  return (
    <main>
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
      <div className="title-block">
        <h1>Iside Hash</h1>
        <span className="byline">
          by{' '}
          <a href="https://littlelitegames.com/" target="_blank" rel="noopener noreferrer">
            LittleLite Games
          </a>
        </span>
      </div>
      <p className="subtitle">Hash codes computer. Hashes are computed in your browser. Nothing is uploaded.</p>

      <div className="tabs" role="tablist">
        {(['text', 'file'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? 'active' : ''}
            onClick={() => setMode(m)}
          >
            {m === 'text' ? 'Text' : 'File…'}
          </button>
        ))}
      </div>

      {mode === 'text' ? (
        <textarea
          aria-label="Text to hash"
          placeholder="Type or paste text here…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
        />
      ) : (
        <div
          className={`dropzone${dragging ? ' dragging' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInput.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const dropped = e.dataTransfer.files[0]
            if (dropped) setFile(dropped)
          }}
        >
          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0]
              if (picked) setFile(picked)
              e.target.value = ''
            }}
          />
          {file ? (
            <>
              <strong>{file.name}</strong>
              <span>{formatSize(file.size)} — click or drop to replace</span>
            </>
          ) : (
            <span>Drop a file here, or click to choose one</span>
          )}
        </div>
      )}

      <fieldset className="algorithms">
        <legend>Algorithms</legend>
        {ALGORITHMS.map((a) => (
          <label key={a}>
            <input type="checkbox" checked={selected.has(a)} onChange={() => toggle(a)} />
            {LABELS[a]}
          </label>
        ))}
      </fieldset>

      {busy && mode === 'file' && <progress value={progress} max={1} aria-label="Hashing progress" />}
      {error && <p className="error">{error}</p>}
      {algorithms.length === 0 && <p className="hint">Select at least one algorithm.</p>}

      {input && result && (
        <div className="case-toggle form-switch">
          <input
            id="uppercase-switch"
            type="checkbox"
            role="switch"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
          />
          <label htmlFor="uppercase-switch">Uppercase</label>
        </div>
      )}

      {input && result && (
        <ul className="results">
          {algorithms.map((a) => {
            const hex = result[a]
            if (hex === undefined) return null
            const shown = format(hex)
            return (
              <li key={a}>
                <div className="result-head">
                  <span className="name">{LABELS[a]}</span>
                  <CopyButton value={shown} />
                </div>
                <code>{shown}</code>
              </li>
            )
          })}
        </ul>
      )}

      <footer className="footer">
        Iside v.{__APP_VERSION__} - Brought to you with{' '}
        <svg className="heart" viewBox="0 0 24 24" role="img" aria-label="love" width="1em" height="1em">
          <path
            fill="currentColor"
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          />
        </svg>{' '}
        by{' '}
        <a href="https://littlelitegames.com/" target="_blank" rel="noopener noreferrer">
          LittleLite Games
        </a>{' '}
        Software
      </footer>
    </main>
  )
}
