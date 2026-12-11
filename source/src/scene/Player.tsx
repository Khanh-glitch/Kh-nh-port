import {voice} from '../voice'
import {InteractionPicker} from './interactionPicking'
import {SEATS} from './cinema/seats'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { orbKeyAction, useOrbVisit } from './orbVisit'
import * as THREE from 'three'
import { useStore } from '../store'
import { passesInteractiveFilter, player, input, getTargets, getInteractive, canvasRef, resolveCollisions, type Interactive } from '../world'
import { DISC_R, EYE, EXHIBIT_LIST, EXHIBITS } from '../layout'
import { audio } from '../audio'
import type { PanelId } from '../content'
import { useSeat, seatWorld, seatBlend, seatStand, seatSit } from './Cinema'
import { panelKeyAction } from '../ui/panelKeys'

let lockRecoveryUntil=0

export function requestLock() {
  const el = canvasRef.el
  const s = useStore.getState()
  if (!el || s.touch) return
  // A clicked Resume/lock button must not keep keyboard focus while the
  // world owns input, or WASD is still classified as a UI-button keystroke.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  try {
    const p = el.requestPointerLock() as unknown as Promise<void> | undefined
    p?.catch?.(() => {})
  } catch {
    /* ignore */
  }
}

function checkLockLater() {
  window.setTimeout(() => {
    const st = useStore.getState()
    if (st.phase !== 'playing' || st.panel || st.liveApp != null) return
    if (useSeat.getState().seated) return
    // Phones have no pointer lock, and the free-cursor fallback is gone from
    // the desktop entirely: a cursor that can walk but cannot aim is the state
    // this used to fall into. If the lock did not arrive, say so on the pause
    // screen, where one click on the whole page brings it back.
    if (st.touch || st.freeMouse) return
    if (!st.locked) st.setPaused(true)
  }, 700)
}

export function startGame() {
  const s = useStore.getState()
  void audio.start()
  voice.start()
  s.setPhase('playing')
  s.setPaused(false)
  requestLock()
  checkLockLater()
}

export function resumeGame() {
  const s = useStore.getState()
  if (s.touch || s.freeMouse) {
    s.setPaused(false)
    return
  }
  requestLock()
  checkLockLater()
}

/** Release the selected preview without changing world input ownership. */
export function closeLiveApp() {
  const s=useStore.getState()
  s.setLiveApp(null);s.setPaused(false)
  // No input-mode transition. The world has owned focus throughout selection.
}

export function enableFreeLook() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  const s = useStore.getState()
  s.setFree(true)
  s.setPaused(false)
  if (document.pointerLockElement) {
    try { document.exitPointerLock() } catch { /* ignore */ }
  }
}

export function enableLockedLook() {
  const s = useStore.getState()
  s.setFree(false)
  s.setPaused(false)
  requestLock()
  checkLockLater()
}

export let panelSurface: THREE.Object3D | null = null
export function attachPanelSurface(surface:THREE.Object3D|null){panelSurface=surface}

export function openPanel(p: PanelId) {
  if (useSeat.getState().seated) return
  const s = useStore.getState()
  panelSurface=null
  s.openPanel(p)
  audio.uiOpen()
  // Scene-native dossiers use the existing crosshair. Never eject the cursor.
}

export function closePanel(viaClick = true) {
  lockRecoveryUntil=performance.now()+800
  const s = useStore.getState()
  s.openPanel(null)
  audio.uiClick()
  s.setPaused(false)
  if (s.touch || s.freeMouse || document.pointerLockElement===canvasRef.el) return
  if (viaClick) {
    requestLock()
    checkLockLater()
  } else {
    // Escape may release browser lock. The next canvas click recaptures it.
    lockRecoveryUntil=performance.now()+800
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function Player() {
  const { camera, gl, scene } = useThree()
  const interactionPicker=useMemo(()=>new InteractionPicker(),[])
  const voiceZones = useRef({cinema:false,foh:false}).current
  const keys = useRef<Record<string, boolean>>({}).current
  const ray = useMemo(() => new THREE.Raycaster(), [])
  const pointer = useRef(new THREE.Vector2(0, 0)).current
  const hovered = useRef<{ it: Interactive; hit: THREE.Intersection } | null>(null)
  const hoverKey = useRef('')
  const vel = useRef(new THREE.Vector3()).current
  const bob = useRef(0)
  const seatWas = useRef(false)
  const seatIdWas = useRef(-1)
  const lastStep = useRef(0)
  const trans = useRef({ active: false, t: 0, fromP: new THREE.Vector3(), fromQ: new THREE.Quaternion(), lastPhase: 'intro' }).current
  const tmpQ = useMemo(() => new THREE.Quaternion(), [])
  const tmpE = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), [])
  const tmpV = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(0, 8, 0), [])
  const center = useMemo(() => new THREE.Vector2(0, 0), [])
  const landing = useRef({active:true}).current
  useEffect(()=>{
    ;(window as unknown as {__orbitaLanding?:typeof landing}).__orbitaLanding=landing
    return ()=>{delete (window as unknown as {__orbitaLanding?:typeof landing}).__orbitaLanding}
  },[landing])

  const pick = (usePointer: boolean,exact=false) => {
    camera.updateWorldMatrix(true,false)
    ray.setFromCamera(usePointer?pointer:center,camera)
    ray.far=70
    return interactionPicker.pick(ray,scene,getTargets(),getInteractive,object=>{
      if(!passesInteractiveFilter(object))return false
      const it=getInteractive(object)
      return !useStore.getState().panel||!!it?.id.startsWith('panel-')
    },exact)
  }

  const activate = (via: 'click' | 'key', found: { it: Interactive; hit: THREE.Intersection } | null) => {
    if (!found) return
    const { it, hit } = found
    // A scene action (sheet, song, portal, console) belongs to the canvas.
    // Clear a previously focused UI button without changing lock/pause mode.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (via === 'click') {
      if (it.onClick) it.onClick(hit)
      else if (it.panel) openPanel(it.panel)
    } else {
      if (it.onClick) it.onClick(hit)
      else if (it.panel) openPanel(it.panel)
    }
  }

  useEffect(() => {
    const el = gl.domElement
    canvasRef.el = el
    el.tabIndex = -1
    const st = useStore
    // Debug / chia sẻ góc nhìn: #at=x,z,yawDeg,pitchDeg  #autostart  #skip
    const hash = window.location.hash
    const m = hash.match(/at=(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)/)
    if (m) {
      player.pos.x = parseFloat(m[1])
      player.pos.z = parseFloat(m[2])
      player.yaw = (parseFloat(m[3]) * Math.PI) / 180
      player.pitch = (parseFloat(m[4]) * Math.PI) / 180
    }
    if (hash.includes('skip')) trans.lastPhase = 'playing'
    if (hash.includes('autostart')) window.setTimeout(() => startGame(), 400)
    let dragging = false
    let moved = 0
    let lx = 0
    let ly = 0

    const look = (dx: number, dy: number, grab = false) => {
      const k = 0.0022 * (grab ? -1.15 : 1)
      player.yaw -= dx * k
      player.pitch = THREE.MathUtils.clamp(player.pitch - dy * k, -1.5, 1.5)
    }

    const resetInput = () => { dragging=false; moved=0; for(const k of Object.keys(keys)) keys[k]=false }
    const canLook = () => { const s=st.getState(); return s.phase==='playing'&&!s.paused&&useOrbVisit.getState().mode==='out' }
    const onLockChange = () => {
      resetInput()
      const locked = document.pointerLockElement === el
      const s = st.getState()
      s.setLocked(locked)
      if (locked) {
        s.setPaused(false)
      } else if (s.phase === 'playing' && !s.panel && s.liveApp == null && !s.freeMouse && !s.touch &&
                 !useSeat.getState().seated && performance.now()>lockRecoveryUntil) s.setPaused(true)
    }
    const onLockError = () => {
      const s = st.getState()
      // A seated visitor aims at the film list, so a refused lock must not turn
      // into a pause screen over the film either: the crosshair keeps working.
      if (useSeat.getState().seated) {
        s.setPaused(false)
        return
      }
      if (s.touch || s.freeMouse || s.panel || s.liveApp != null || performance.now()<lockRecoveryUntil) {
        s.setPaused(false)
        return
      }
      s.setPaused(true)
    }
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === el && canLook()) look(e.movementX, e.movementY)
    }
    const onPointerMove = (e: PointerEvent) => {
      // App selection retains the same world aim and drag-look path.
      const r = el.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      if (dragging && document.pointerLockElement !== el) {
        const dx = e.clientX - lx
        const dy = e.clientY - ly
        lx = e.clientX
        ly = e.clientY
        moved += Math.abs(dx) + Math.abs(dy)
        if(canLook())look(dx, dy, true)
      }
    }
    const onDown = (e: PointerEvent) => {
      const s = st.getState()
      if (s.phase !== 'playing' || s.paused) return
      el.focus({preventScroll:true})
      if (document.pointerLockElement === el) {
        activate('click', pick(false,true))
        return
      }
      if(!s.freeMouse&&!s.touch&&!s.panel){requestLock();return}
      dragging = true
      moved = 0
      lx = e.clientX
      ly = e.clientY
      const r = el.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      try {
        el.setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
    }
    const onUp = (e: PointerEvent) => {
      const wasDragging=dragging; dragging=false
      const s=st.getState()
      if(e.type==='pointercancel'||s.phase!=='playing'||s.paused)return
      if (wasDragging && moved < 8) activate('click', pick(true,true))
    }
    const onKey = (e: KeyboardEvent, down: boolean) => {
      // Key release must clear held input even if focus changed after keydown.
      if (!down) { keys[e.code] = false; return }
      const t = e.target instanceof HTMLElement ? e.target : null
      const editing = !!t && (t.isContentEditable || !!t.closest('input,textarea,select,[role="textbox"]'))
      const uiControl = !!t?.closest('button,a[href],[role="button"]')
      const worldLocked = document.pointerLockElement === el
      if (e.code !== 'Escape' && (editing || (uiControl && !worldLocked))) return
      if (e.isComposing || e.metaKey || e.altKey || (e.ctrlKey && !['ControlLeft','ControlRight'].includes(e.code))) return
      keys[e.code] = true
      const s = st.getState()
      if (down && s.phase === 'playing') {
        // Exit a focused embedded phone app cleanly with Escape.
        if (e.code === 'Escape' && s.liveApp != null) {
          e.preventDefault()
          closeLiveApp()
          return
        }
        // Flip pages inside an open anchored EditorialDossier without freezing walk/look.
        if (!e.repeat && s.panel && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
          e.preventDefault()
          window.dispatchEvent(new CustomEvent('orbita-dossier-page', { detail: e.code === 'BracketRight' ? 1 : -1 }))
          return
        }
        // Esc or E leaves the seat before doing anything else: neither may drop
        // pointer lock or open a stray dossier while seated in the cinema.
        if (e.code === 'Escape' && useSeat.getState().seated) {
          seatStand()
          return
        }
        if(!e.repeat&&useSeat.getState().seated&&['BracketLeft','BracketRight'].includes(e.code)){
          e.preventDefault();const seat=useSeat.getState().seat;seatSit((seat+(e.code==='BracketRight'?1:-1)+SEATS.length)%SEATS.length);return
        }
        if (e.code === 'KeyE' && useSeat.getState().seated) {
          e.preventDefault()
          if (s.panel) closePanel(true)
          else seatStand()
          return
        }
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
        // Sitting in the cinema: 1-6 put a film on the screen without aiming.
        if (useSeat.getState().seated) {
          const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
          if (n) window.dispatchEvent(new CustomEvent('orbita-seat-pick', { detail: Number(n[1]) - 1 }))
        }
        // Quả cầu là cửa: đứng gần rồi bấm E là vào hành lang, E lần nữa là ra.
        const visit = useOrbVisit.getState()
        const typing = e.target instanceof HTMLElement ? e.target : null
        const inField = !!typing && (typing.isContentEditable || !!typing.closest?.('input,textarea,select'))
        const orbAction = orbKeyAction(e.code, {
          near: Math.hypot(EXHIBITS.orb.x - player.pos.x, EXHIBITS.orb.z - player.pos.z) < 15,
          mode: visit.mode,
          panel: s.panel,
          typed: inField,
        })
        if (orbAction === 'enter') {
          e.preventDefault()
          visit.enter()
          return
        }
        if (orbAction === 'leave') {
          e.preventDefault()
          visit.leave()
          return
        }
        if (e.code === 'KeyI' && !s.panel) openPanel('about')
        if (e.code === 'KeyU' && !e.repeat) {
          s.setMuted(!s.muted)
          audio.setMuted(!s.muted)
        }
        // E opens a dossier and E closes it: the key that opened the drawer is
        // the key that shuts it. Esc closes anything that is open. The rule
        // itself lives in `ui/panelKeys.ts` so it can be walked without a
        // browser; this handler only carries it out.
        if (e.code === 'KeyE' || e.code === 'Escape') {
          const target = e.target instanceof HTMLElement ? e.target : null
          const typed = !!target && (target.isContentEditable ||
            !!target.closest?.('input,textarea,select'))
          const action = panelKeyAction(e.code, {
            panel: s.panel, paused: s.paused,
            seated: useSeat.getState().seated, typed,
          })
          if (action === 'close') {
            e.preventDefault()
            closePanel(false)
            return
          }
          if (action === 'open') {
            const aimed=pick(false,true)
            if (aimed) activate('key', aimed)
            else {
              let best: string | null = null
              let bd = 16
              for (const ex of EXHIBIT_LIST) {
                const d = Math.hypot(ex.x - player.pos.x, ex.z - player.pos.z)
                if (d < bd) {
                  bd = d
                  best = ex.id
                }
              }
              if (best) openPanel((best === 'station' ? 'about' : best) as PanelId)
            }
          }
        }
      }
    }
    const kd = (e: KeyboardEvent) => onKey(e, true)
    const ku = (e: KeyboardEvent) => onKey(e, false)
    const blur = resetInput
    const onFocusIn = (e: FocusEvent) => {
      const target=e.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select,iframe,[role="textbox"]'))) resetInput()
    }
    const onVisChange = () => { if (document.hidden) resetInput() }
    // Keep held movement keys continuous when opening/closing an anchored scene dossier.
    const unsubscribe=st.subscribe((s,previous)=>{if(s.liveApp!==previous.liveApp||s.paused!==previous.paused||s.freeMouse!==previous.freeMouse)resetInput()})
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('visibilitychange', onVisChange)
    document.addEventListener('pointerlockchange', onLockChange)
    document.addEventListener('pointerlockerror', onLockError)
    document.addEventListener('mousemove', onMouseMove)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('visibilitychange', onVisChange)
      document.removeEventListener('pointerlockchange', onLockChange)
      document.removeEventListener('pointerlockerror', onLockError)
      document.removeEventListener('mousemove', onMouseMove)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('blur', blur)
      unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const s = useStore.getState()
    const t = state.clock.elapsedTime
    const audible=s.phase==='playing'&&!s.paused&&!s.muted
    voice.suspend(!audible)
    const cinema=EXHIBITS.cinema,stage=EXHIBITS.stage
    // Match the real FOH console, at local [0,0,12], rather than the stage.
    // Separate entry/exit radii prevent boundary jitter from retriggering dwell.
    const fohX=stage.x+Math.sin(stage.rotY)*12,fohZ=stage.z+Math.cos(stage.rotY)*12
    voiceZones.cinema=audible&&Math.hypot(player.pos.x-cinema.x,player.pos.z-cinema.z)<(voiceZones.cinema?12:10)
    voiceZones.foh=audible&&Math.hypot(player.pos.x-fohX,player.pos.z-fohZ)<(voiceZones.foh?9:7)
    voice.proximity('cinema-seats',voiceZones.cinema)
    voice.proximity('show-control',voiceZones.foh)

    // Đang ở trong hành lang thì camera thuộc về hành lang: người đi bộ trên đảo
    // đứng yên, không chen vào chuyển động vào/ra.
    if (useOrbVisit.getState().mode !== 'out') {
      audio.update(camera)
      return
    }

    if (s.phase === 'intro') {
      landing.active = true
      const a = 0.6 + t * 0.045
      camera.position.set(Math.sin(a) * 88, 17 + Math.sin(t * 0.17) * 4, Math.cos(a) * 88)
      lookTarget.set(0, 6, 0)
      camera.lookAt(lookTarget)
      audio.update(camera)
      return
    }

    if (trans.lastPhase !== s.phase) {
      trans.lastPhase = s.phase
      trans.active = true
      trans.t = 0
      trans.fromP.copy(camera.position)
      trans.fromQ.copy(camera.quaternion)
    }

    // ---- input & chuyển động ----
    // Preserve free walking & looking while an anchored world dossier is open.
    // Only pausing, landing flight, or sitting restrict walking.
    const seated = useSeat.getState().seated
    const canMove = !s.paused && !trans.active && !seated
    let fx = 0
    let fz = 0
    if (canMove) {
      fz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + input.moveY
      fx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + input.moveX
      if (keys.ArrowLeft) player.yaw += dt * 1.8
      if (keys.ArrowRight) player.yaw -= dt * 1.8
    } else if (seated && !s.paused && !s.panel && s.liveApp==null) {
      // Sitting still turns the head: the visitor can look around the room
      // without leaving the seat, and the film stays where he put it.
      if (keys.ArrowLeft) player.yaw += dt * 1.6
      if (keys.ArrowRight) player.yaw -= dt * 1.6
      if (keys.ArrowUp) player.pitch = THREE.MathUtils.clamp(player.pitch + dt * 1.0, -1.2, 1.2)
      if (keys.ArrowDown) player.pitch = THREE.MathUtils.clamp(player.pitch - dt * 1.0, -1.2, 1.2)
    }
    const len = Math.hypot(fx, fz)
    if (len > 1) {
      fx /= len
      fz /= len
    }
    const run = keys.ShiftLeft || keys.ShiftRight ? 1.9 : 1
    const speed = 7.2 * run
    const sin = Math.sin(player.yaw)
    const cos = Math.cos(player.yaw)
    // forward = (-sin, -cos), right = (cos, -sin)
    // Free flight follows the look vector; strafing stays horizontal. Space
    // and Ctrl provide precise ascent/descent independently of camera pitch.
    const horizontal = Math.cos(player.pitch)
    const wx = (-sin * horizontal * fz + cos * fx) * speed
    const wz = (-cos * horizontal * fz - sin * fx) * speed
    const vertical = canMove ? ((keys.Space ? 1 : 0) - (keys.ControlLeft || keys.ControlRight ? 1 : 0)) : 0
    const wy = (Math.sin(player.pitch) * fz + vertical) * speed
    const k = 1 - Math.exp(-9 * dt)
    vel.x += (wx - vel.x) * k
    vel.z += (wz - vel.z) * k
    vel.y += (wy - vel.y) * k
    player.pos.x += vel.x * dt
    player.pos.z += vel.z * dt
    player.pos.y = THREE.MathUtils.clamp(player.pos.y + vel.y * dt, EYE, 150)
    if (player.pos.y < EYE + 3) resolveCollisions(player.pos)
    const rr = Math.hypot(player.pos.x, player.pos.z)
    const maxR = DISC_R - 1.6
    if (rr > maxR) {
      player.pos.x *= maxR / rr
      player.pos.z *= maxR / rr
    }
    player.speed = Math.hypot(vel.x, vel.z)

    // No gravity: release movement to hover at the current altitude.
    player.grounded = player.pos.y <= EYE + 0.02

    // bob + bước chân
    if (player.grounded && player.speed > 0.6) {
      bob.current += dt * player.speed * 1.35
      const ph = Math.floor(bob.current / Math.PI)
      if (ph !== lastStep.current) {
        lastStep.current = ph
        audio.step()
      }
    }
    const bobY = player.grounded ? Math.sin(bob.current * 1) * 0.045 * Math.min(1, player.speed / 6) : 0

    // The first seated frame is the eye that gets left behind: the camera then
    // travels from there to the seat over a beat, so sitting down is visible.
    if (seated !== seatWas.current || seated && seatIdWas.current !== useSeat.getState().seat) {
      seatIdWas.current=useSeat.getState().seat
      seatBlend.fromP.copy(camera.position)
      seatBlend.fromQ.copy(camera.quaternion)
      seatBlend.t = 0
      seatWas.current = seated
    }

    // Sitting pins the eye to the seat, after collisions have had their say.
    if (seated) {
      const seatPos = seatWorld()
      player.pos.set(seatPos.x, seatPos.y, seatPos.z)
      vel.set(0, 0, 0)
      player.speed = 0
    }

    // ---- camera ----
    tmpE.set(player.pitch, player.yaw, 0, 'YXZ')
    tmpQ.setFromEuler(tmpE)
    const targetP = tmpV.set(player.pos.x, player.pos.y + bobY, player.pos.z)
    if (seatBlend.t < 1) {
      seatBlend.t = Math.min(1, seatBlend.t + dt / 0.9)
      const e = ease(seatBlend.t)
      camera.position.lerpVectors(seatBlend.fromP, targetP, e)
      camera.quaternion.slerpQuaternions(seatBlend.fromQ, tmpQ, e)
    } else if (trans.active) {
      trans.t += dt / 3.2
      const e = ease(Math.min(1, trans.t))
      camera.position.lerpVectors(trans.fromP, targetP, e)
      camera.quaternion.slerpQuaternions(trans.fromQ, tmpQ, e)
      if (trans.t >= 1) trans.active = false
    } else {
      camera.position.copy(targetP)
      camera.quaternion.copy(tmpQ)
    }
    landing.active = trans.active

    // ---- hover ----
    if (!s.paused && !trans.active) {
      const found = pick(!s.locked && !s.touch ? true : false)
      hovered.current = found
      const key = found ? found.it.id + found.it.label + (found.it.hint ?? '') : ''
      if (key !== hoverKey.current) {
        hoverKey.current = key
        s.setHover(found ? { label: found.it.label, hint: found.it.hint, hasPanel: !!found.it.panel, point: found.hit.point.toArray() as [number, number, number] } : null)
      }
    } else if (hoverKey.current) {
      hoverKey.current = ''
      hovered.current = null
      s.setHover(null)
    }

    audio.update(camera)
  })

  return null
}
