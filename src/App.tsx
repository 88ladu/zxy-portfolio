import { Component, lazy, Suspense, useEffect, useMemo, type ReactNode } from 'react'
import { useApp } from '@/store'
import { Topbar } from '@/components/Topbar'
import { EnvironmentControls, Hero, Guide } from '@/components/Hud'
import { HotspotPanel, OverviewModal } from '@/components/Panels'
import { CabinetDrawer } from '@/components/CabinetDrawer'
import { BookList } from '@/components/BookList'
import { PhotoWall } from '@/components/PhotoWall'
import { CorkModal } from '@/components/CorkModal'
import { SitePages } from '@/components/SitePages'
import { Atmosphere, MusicPlayer, StudioExperiences } from '@/components/StudioPlay'
import { openStudioPlayer } from '@/music'
import { navigateHome, pageFromHash } from '@/navigation'
import { HOTSPOTS } from '@/three/hotspotConfig'

const Scene = lazy(async () => ({ default: (await import('@/three/Scene')).Scene }))

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) {
    console.error('Studio scene failed:', error)
    useApp.getState().setFallback(true)
  }
  render() { return this.state.failed ? null : this.props.children }
}

function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function useStudioIntro(ready: boolean) {
  useEffect(() => {
    const intro = document.getElementById('studio-intro')
    if (!intro) return

    const skipOnNavigation = () => {
      if (window.location.hash && window.location.hash !== '#/') intro.remove()
    }
    skipOnNavigation()
    if (!intro.isConnected) return
    window.addEventListener('hashchange', skipOnNavigation)

    let canceled = false
    let fadeTimer: number | undefined
    let removalTimer: number | undefined
    if (ready) {
      const letters = [...intro.querySelectorAll('.studio-intro-letter')]
      const animations = letters.flatMap(letter => letter.getAnimations?.() ?? [])
      const fade = () => {
        if (canceled || !intro.isConnected || intro.classList.contains('is-fading')) return
        window.clearTimeout(fadeTimer)
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          intro.remove()
          return
        }
        intro.classList.add('is-fading')
        intro.setAttribute('aria-hidden', 'true')
        intro.inert = true
        removalTimer = window.setTimeout(() => intro.remove(), 520)
      }
      fadeTimer = window.setTimeout(fade, 1300)
      void Promise.allSettled(animations.map(animation => animation.finished)).then(fade)
    }

    return () => {
      canceled = true
      window.clearTimeout(fadeTimer)
      window.clearTimeout(removalTimer)
      window.removeEventListener('hashchange', skipOnNavigation)
    }
  }, [ready])
}

export default function App() {
  const webgl = useMemo(detectWebGL, [])
  const setWebgl = useApp((s) => s.setWebgl)
  useEffect(() => {
    setWebgl(webgl)
  }, [webgl, setWebgl])

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches
    if (mobile) useApp.getState().setLowSpec(true)
  }, [])

  const fallback = useApp((s) => s.fallback)
  const ready = useApp((s) => s.ready)
  useStudioIntro(ready || fallback || !webgl)

  useEffect(() => {
    if (ready || fallback || !webgl) return
    const t = window.setTimeout(() => {
      useApp.getState().setFallback(true)
    }, 8500)
    return () => window.clearTimeout(t)
  }, [fallback, ready, webgl])

  // 键盘：Esc 返回/关闭；1-3 进入页面；R 复位；←/→ 在聚焦间切换
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useApp.getState()
      if (e.key === 'Escape') {
        if (pageFromHash()) navigateHome()
        else if (st.overlay) st.setOverlay(null)
        else if (st.mode === 'focus') st.closeFocus()
        return
      }
      if (st.fallback || !st.webgl || st.overlay) return
      const n = Number(e.key)
      if (n >= 1 && n <= HOTSPOTS.length) {
        const id = HOTSPOTS[n - 1].id
        st.focus(id)
        return
      }
      if (e.key === 'r' || e.key === 'R') st.resetView()
      if (st.mode === 'focus' && st.activeId) {
        const i = HOTSPOTS.findIndex((h) => h.id === st.activeId)
        if (e.key === 'ArrowRight') st.focus(HOTSPOTS[(i + 1) % HOTSPOTS.length].id)
        if (e.key === 'ArrowLeft') st.focus(HOTSPOTS[(i + HOTSPOTS.length - 1) % HOTSPOTS.length].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!webgl || fallback) {
    return <><div className="fallback-gallery-note"><p>当前使用图文模式，仍可浏览完整作品与体验。</p>{webgl && <button onClick={() => useApp.getState().setFallback(false)}>返回工作岛</button>}<EnvironmentControls /><div className="fallback-play-actions"><button onClick={() => useApp.getState().setOverlay('project-files')}>打开项目文件</button><button onClick={() => useApp.getState().setOverlay('draw')}>画架涂鸦</button><button onClick={openStudioPlayer}>唱片音乐</button></div></div><SitePages /><StudioExperiences /><MusicPlayer /></>
  }

  return (
    <div className="site-shell">
      <section id="home" className="stage" aria-label="3D 个人工作室首页">
        <Atmosphere />
        <SceneBoundary>
          <Suspense fallback={null}>
            <Scene onReady={() => useApp.getState().setReady(true)} />
          </Suspense>
        </SceneBoundary>
        <Topbar />
        <EnvironmentControls />
        <Hero />
        <Guide />
        <HotspotPanel />
        <OverviewModal />
        <CabinetDrawer />
        <BookList />
        <PhotoWall />
        <CorkModal />
        <div className="studio-quick-actions" aria-label="工作岛探索入口">
          <button onClick={() => {useApp.getState().enter();useApp.getState().focus('desk');useApp.getState().setOverlay('project-files')}}>打开项目文件</button>
          <button onClick={() => {useApp.getState().enter();useApp.getState().focus('gallery');useApp.getState().setOverlay('case-preview')}}>方案与现场</button>
          <button onClick={() => {useApp.getState().enter();useApp.getState().focus('easel');useApp.getState().setOverlay('draw')}}>画架涂鸦</button>
          <button onClick={openStudioPlayer}>唱片音乐</button>
        </div>
      </section>
      <SitePages />
      <StudioExperiences />
      <MusicPlayer />
    </div>
  )
}
