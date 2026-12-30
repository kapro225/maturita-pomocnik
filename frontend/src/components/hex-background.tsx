import { useEffect, useRef } from 'react'
import { useTheme } from '@/context/theme-provider'

type Particle = {
  x: number
  y: number
  radius: number
  speed: number
  drift: number
  phase: number
  rotation: number
  rotSpeed: number
  color: string
  filled: boolean
}

const PALETTES = {
  dark: [
    'rgba(255, 255, 255, 0.10)',
    'rgba(255, 255, 255, 0.07)',
    'rgba(197, 176, 244, 0.16)',
    'rgba(220, 238, 177, 0.15)',
  ],
  light: [
    'rgba(118, 82, 48, 0.24)',
    'rgba(118, 82, 48, 0.16)',
    'rgba(146, 104, 64, 0.24)',
    'rgba(92, 62, 36, 0.20)',
  ],
}

function hexPath(ctx: CanvasRenderingContext2D, radius: number, rotation: number) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const angle = rotation + (Math.PI / 3) * i
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function draw(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save()
  ctx.translate(p.x, p.y)
  hexPath(ctx, p.radius, p.rotation)
  if (p.filled) {
    ctx.fillStyle = p.color
    ctx.fill()
  } else {
    ctx.strokeStyle = p.color
    ctx.lineWidth = 1.25
    ctx.stroke()
  }
  ctx.restore()
}

export function HexBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const cv = canvas
    const c = ctx

    const dark = resolvedTheme === 'dark'
    const palette = dark ? PALETTES.dark : PALETTES.light
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let particles: Particle[] = []
    let frame = 0
    let last = 0

    function createParticle(randomY = true): Particle {
      const radius = 4 + Math.random() * 9
      const colorIndex = Math.random() < 0.72 ? Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2)
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -radius * 2 - Math.random() * height * 0.3,
        radius,
        speed: 7 + Math.random() * 16,
        drift: 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.25,
        color: palette[colorIndex],
        filled: Math.random() < 0.25,
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      cv.width = Math.floor(width * dpr)
      cv.height = Math.floor(height * dpr)
      cv.style.width = `${width}px`
      cv.style.height = `${height}px`
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(24, Math.min(90, Math.round((width * height) / 22000)))
      particles = Array.from({ length: count }, () => createParticle())
    }

    function render(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      c.clearRect(0, 0, width, height)
      const time = now / 1000
      for (const p of particles) {
        if (!reduceMotion) {
          p.y += p.speed * dt
          p.x += Math.sin(time * 0.35 + p.phase) * p.drift * dt
          p.rotation += p.rotSpeed * dt
        }
        if (p.y - p.radius > height + 20) {
          Object.assign(p, createParticle(false))
        }
        draw(c, p)
      }
      if (!reduceMotion) frame = requestAnimationFrame(render)
    }

    resize()
    if (reduceMotion) {
      render(performance.now())
    } else {
      last = performance.now()
      frame = requestAnimationFrame(render)
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        if (reduceMotion) render(performance.now())
      }, 120)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
    }
  }, [resolvedTheme])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 z-0 h-full w-full'
    />
  )
}
