import { useEffect, useRef, useState } from 'react'
import { Landing } from './components/Landing'
import { Studio, type StudioRequest } from './components/Studio'

type View = 'home' | 'studio'

function readView(): View {
  return window.location.hash.startsWith('#/studio') || window.location.hash === '#studio'
    ? 'studio'
    : 'home'
}

export default function App() {
  const [view, setView] = useState<View>(readView)
  const [studioMounted, setStudioMounted] = useState(readView() === 'studio')
  const [request, setRequest] = useState<StudioRequest | null>(null)
  const homeScroll = useRef(0)

  useEffect(() => {
    const handleHash = () => {
      const next = readView()
      setView(next)
      if (next === 'studio') setStudioMounted(true)
    }
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  useEffect(() => {
    document.title =
      view === 'studio'
        ? '制作台 · 豆格 BeadGrid'
        : '豆格 BeadGrid · AI 拼豆图纸生成器'
  }, [view])

  const openStudio = (nextRequest?: Omit<StudioRequest, 'nonce'>) => {
    if (view === 'home') homeScroll.current = window.scrollY
    if (nextRequest) setRequest({ ...nextRequest, nonce: Date.now() })
    setStudioMounted(true)
    setView('studio')
    if (window.location.hash !== '#/studio') window.location.hash = '#/studio'
    window.scrollTo(0, 0)
  }

  const goHome = () => {
    setView('home')
    if (window.location.hash !== '#/') window.location.hash = '#/'
    window.requestAnimationFrame(() => window.scrollTo(0, homeScroll.current))
  }

  return (
    <>
      <div className={view === 'home' ? 'app-view' : 'app-view is-hidden'} aria-hidden={view !== 'home'}>
        <Landing
          onStart={(mode = 'upload') => openStudio({ type: 'mode', mode })}
          onOpenSample={(id) => openStudio({ type: 'sample', id })}
        />
      </div>
      {studioMounted && (
        <div className={view === 'studio' ? 'app-view app-view--studio' : 'app-view app-view--studio is-hidden'}>
          <Studio
            active={view === 'studio'}
            request={request}
            onHome={goHome}
          />
        </div>
      )}
    </>
  )
}
