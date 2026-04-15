// ============================================================
// ZoomCap – Export Pipeline
// WebCodecs + mp4-muxer: Frame-für-Frame Zoom-Transform → MP4
// Audio-Passthrough: AudioDecoder → AudioEncoder (AAC) → mp4-muxer
// Fallback: WebM-Download wenn WebCodecs nicht verfügbar
// ============================================================

import { Muxer, ArrayBufferTarget } from 'mp4-muxer'
import { SpringZoomEngine } from '@shared/zoom/SpringZoom'
import type { ZoomKeyframe, ZoomConfig, ZoomState, ExportProgress, BackgroundConfig, TrimConfig, CropConfig } from '@shared/types'
import { EXPORT, ZOOM, CURSOR } from '@shared/constants'
import {
  renderClickHighlight,
  getActiveHighlights,
  interpolateCursorPosition,
  type ClickHighlight,
} from '@shared/cursor/CursorRenderer'
import { renderWithBackground } from '@shared/rendering/BackgroundRenderer'

export interface ExportCallbacks {
  onProgress: (progress: ExportProgress) => void
  onComplete: (downloadUrl: string, filename: string) => void
  onError: (message: string) => void
}

export class ExportPipeline {
  private callbacks: ExportCallbacks
  private aborted = false

  constructor(callbacks: ExportCallbacks) {
    this.callbacks = callbacks
  }

  static isWebCodecsSupported(): boolean {
    return typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined'
  }

  abort(): void {
    this.aborted = true
  }

  async exportAsMP4(
    blob: Blob,
    keyframes: ZoomKeyframe[],
    fps: number,
    mouseEvents?: Array<{ x: number; y: number; timeMs: number; type: string }>,
    backgroundConfig?: BackgroundConfig,
    trim?: TrimConfig,
    crop?: CropConfig,
  ): Promise<void> {
    this.aborted = false

    if (blob.size === 0) {
      this.callbacks.onError('Recording is empty. Please record again.')
      return
    }

    if (!ExportPipeline.isWebCodecsSupported()) {
      this.fallbackWebmDownload(blob)
      this.callbacks.onError('WebCodecs not supported. Downloaded as WebM.')
      return
    }

    try {
      // 1. Video laden
      this.callbacks.onProgress({ phase: 'preparing', framesProcessed: 0, totalFrames: 0, percent: 2 })
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true

      const objectUrl = URL.createObjectURL(blob)
      video.src = objectUrl

      await new Promise<void>((resolve, reject) => {
        video.addEventListener('canplay', () => resolve(), { once: true })
        video.addEventListener('error', () => reject(new Error('Video konnte nicht geladen werden')), { once: true })
        video.load()
      })

      const width = video.videoWidth
      const height = video.videoHeight

      // MediaRecorder WebM hat duration=Infinity → echte Duration erkennen
      let duration = video.duration
      if (!Number.isFinite(duration) || duration <= 0) {
        this.callbacks.onProgress({ phase: 'preparing', framesProcessed: 0, totalFrames: 0, percent: 3 })
        duration = await this.detectVideoDuration(video)
      }

      // Trim-Grenzen bestimmen
      const trimStartSec = (trim !== undefined && trim.startMs > 0) ? trim.startMs / 1000 : 0
      const trimEndSec = (trim !== undefined && trim.endMs > 0 && trim.endMs / 1000 < duration)
        ? trim.endMs / 1000
        : duration
      const trimDuration = trimEndSec - trimStartSec

      const totalFrames = Math.ceil(trimDuration * fps)

      if (width === 0 || height === 0 || totalFrames === 0 || !Number.isFinite(totalFrames)) {
        throw new Error('Video hat keine gültigen Dimensionen')
      }

      this.callbacks.onProgress({ phase: 'preparing', framesProcessed: 0, totalFrames, percent: 5 })

      // 2. H.264-Codec auswählen – mehrere Profile durchprobieren
      const codecConfig = await this.findSupportedCodec(width, height, fps)
      if (codecConfig === null) {
        throw new Error(`H.264 Encoding nicht unterstützt (${width}x${height}@${fps}fps)`)
      }
      console.info(`[ZoomCap Export] Using codec: ${codecConfig.codec} (${width}x${height}@${fps}fps, ${(codecConfig.bitrate ?? 0) / 1_000_000}Mbps)`)

      // 3. Audio extrahieren (wenn vorhanden)
      const audioData = await this.extractAudioAsBuffer(blob)

      // 4. mp4-muxer Setup (mit Audio wenn vorhanden)
      const muxerOptions: ConstructorParameters<typeof Muxer<ArrayBufferTarget>>[0] = {
        target: new ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width,
          height,
        },
        fastStart: 'in-memory',
      }

      if (audioData !== null) {
        muxerOptions.audio = {
          codec: 'aac',
          numberOfChannels: audioData.numberOfChannels,
          sampleRate: audioData.sampleRate,
        }
      }

      const muxer = new Muxer(muxerOptions)

      // 5. VideoEncoder Setup
      let encoderError: Error | null = null
      const encoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta ?? undefined)
        },
        error: (e) => {
          encoderError = e
        },
      })
      encoder.configure(codecConfig)

      // 6. AudioEncoder Setup (wenn Audio vorhanden)
      let audioEncoder: AudioEncoder | null = null
      if (audioData !== null) {
        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            muxer.addAudioChunk(chunk, meta ?? undefined)
          },
          error: (e) => {
            encoderError = e
          },
        })
        audioEncoder.configure({
          codec: 'mp4a.40.2', // AAC-LC
          numberOfChannels: audioData.numberOfChannels,
          sampleRate: audioData.sampleRate,
          bitrate: 128_000,
        })
      }

      // 7. Canvas für Zoom-Transform
      const canvas = new OffscreenCanvas(width, height)
      const ctx = canvas.getContext('2d')
      if (ctx === null) throw new Error('OffscreenCanvas context nicht verfügbar')

      // 8. Zoom-States pre-computen (mit Cursor-Follow, ab trimStartSec)
      const zoomStates = this.precomputeZoomStates(totalFrames, fps, keyframes, mouseEvents, trimStartSec * 1000)

      // 8b. Click-Highlights für Cursor-Rendering vorbereiten
      // Nur Doppelklicks als sichtbarer Highlight
      const clickHighlights: ClickHighlight[] = (mouseEvents ?? [])
        .filter((e) => e.type === 'dblclick')
        .map((e) => ({
          x: e.x,
          y: e.y,
          startTimeMs: e.timeMs,
          durationMs: CURSOR.DEFAULT_HIGHLIGHT_DURATION_MS,
        }))

      // 9. Audio encodieren (parallel, nicht-blockierend)
      if (audioEncoder !== null && audioData !== null) {
        try {
          const samplesPerFrame = 1024
          const { sampleRate, numberOfChannels, channelData } = audioData
          const totalSamples = channelData[0].length
          // Trim audio to match video trim
          const audioStartSample = Math.floor(trimStartSec * sampleRate)
          const audioEndSample = Math.min(totalSamples, Math.ceil(trimEndSec * sampleRate))

          for (let offset = audioStartSample; offset < audioEndSample; offset += samplesPerFrame) {
            if (this.aborted) break
            if (encoderError !== null) throw encoderError
            const frameSize = Math.min(samplesPerFrame, audioEndSample - offset)

            const audioFrame = new AudioData({
              format: 'f32-planar',
              sampleRate,
              numberOfFrames: frameSize,
              numberOfChannels,
              // Timestamp relativ zum Trim-Start (erster Frame = 0)
              timestamp: Math.round(((offset - audioStartSample) / sampleRate) * 1_000_000),
              data: this.createPlanarBuffer(channelData, offset, frameSize, numberOfChannels).buffer as ArrayBuffer,
            })

            audioEncoder.encode(audioFrame)
            audioFrame.close()

            // Backpressure
            while (audioEncoder.encodeQueueSize > 10) {
              await new Promise<void>((r) => { setTimeout(r, 1) })
            }
          }

          await audioEncoder.flush()
          audioEncoder.close()
        } catch (audioErr) {
          // Audio-Fehler loggen, aber Export nicht abbrechen – Video geht weiter
          try { audioEncoder.close() } catch { /* already closed */ }
          // Audio wird im Export fehlen, aber Video wird trotzdem geschrieben
        }
      }

      // 10. Frame-für-Frame Video Processing
      // Strategie: requestVideoFrameCallback (schnell) mit Seeking-Fallback
      const frameDurationUs = Math.round((1 / fps) * 1_000_000)

      const bgConfig = backgroundConfig ?? { type: 'none' as const }

      const processFrame = (frameIndex: number, timeMs: number): void => {
        const zs = zoomStates[Math.min(frameIndex, zoomStates.length - 1)]
        ctx.clearRect(0, 0, width, height)

        const scale = zs.currentFactor

        if (scale > 1.001) {
          // Mit Zoom: Hintergrund + Video im Zoom-Transform
          const { videoX, videoY, videoW, videoH } =
            renderWithBackground(ctx, video, width, height, video.videoWidth, video.videoHeight, bgConfig, crop)

          const cx = videoX + zs.currentX * videoW
          const cy = videoY + zs.currentY * videoH

          // Zoom-Transform über den gesamten gerenderten Frame
          ctx.clearRect(0, 0, width, height)
          ctx.save()
          ctx.translate(cx, cy)
          ctx.scale(scale, scale)
          ctx.translate(-cx, -cy)

          renderWithBackground(ctx, video, width, height, video.videoWidth, video.videoHeight, bgConfig, crop)

          // Cursor innerhalb des Zoom-Transforms
          // Nur Doppelklick-Highlights rendern (kein Cursor-Ring)
          if (clickHighlights.length > 0) {
            const highlights = getActiveHighlights(clickHighlights, timeMs)
            for (const hl of highlights) {
              const hlX = videoX + hl.x * videoW
              const hlY = videoY + hl.y * videoH
              renderClickHighlight(ctx, hlX / width, hlY / height, width, height, hl.progress)
            }
          }

          ctx.restore()
        } else {
          // Ohne Zoom: Background + Video + Doppelklick-Highlights
          const { videoX, videoY, videoW, videoH } =
            renderWithBackground(ctx, video, width, height, video.videoWidth, video.videoHeight, bgConfig, crop)

          if (clickHighlights.length > 0) {
            const highlights = getActiveHighlights(clickHighlights, timeMs)
            for (const hl of highlights) {
              const hlX = videoX + hl.x * videoW
              const hlY = videoY + hl.y * videoH
              renderClickHighlight(ctx, hlX / width, hlY / height, width, height, hl.progress)
            }
          }
        }
      }

      // requestVideoFrameCallback: Video abspielen und Frames capturen
      const hasRvfc = typeof video.requestVideoFrameCallback === 'function'
      if (hasRvfc) {
        await this.exportWithVideoFrameCallback(
          video, encoder, canvas, totalFrames, fps, frameDurationUs,
          trimStartSec,
          processFrame, (processed) => {
            if (encoderError !== null) throw encoderError
            this.callbacks.onProgress({
              phase: 'encoding',
              framesProcessed: processed,
              totalFrames,
              percent: 5 + (processed / totalFrames) * 90,
            })
          }
        )
      } else {
        // Fallback: Frame-für-Frame Seeking (langsamer aber universell)
        for (let i = 0; i < totalFrames; i++) {
          if (this.aborted) { encoder.close(); URL.revokeObjectURL(objectUrl); return }
          if (encoderError !== null) throw encoderError

          video.currentTime = trimStartSec + i / fps
          await this.waitForSeeked(video)

          // Absolute Zeit (trimOffset + frame-Zeit) für Cursor-Lookup
          processFrame(i, (trimStartSec + i / fps) * 1000)

          const frame = new VideoFrame(canvas, {
            timestamp: i * frameDurationUs,
            duration: frameDurationUs,
          })
          encoder.encode(frame, { keyFrame: i % EXPORT.WEBCODECS_KEYFRAME_INTERVAL === 0 })
          frame.close()

          while (encoder.encodeQueueSize > 8) {
            await new Promise<void>((r) => { setTimeout(r, 1) })
          }

          this.callbacks.onProgress({
            phase: 'encoding',
            framesProcessed: i + 1,
            totalFrames,
            percent: 5 + ((i + 1) / totalFrames) * 90,
          })
        }
      }

      // 11. Finalisieren
      await encoder.flush()
      encoder.close()
      muxer.finalize()
      URL.revokeObjectURL(objectUrl)

      const buffer = muxer.target.buffer
      const mp4Blob = new Blob([buffer], { type: 'video/mp4' })
      const downloadUrl = URL.createObjectURL(mp4Blob)
      const filename = `zoomcap_${this.getTimestamp()}.mp4`

      this.callbacks.onProgress({ phase: 'complete', framesProcessed: totalFrames, totalFrames, percent: 100 })
      this.callbacks.onComplete(downloadUrl, filename)

    } catch (err) {
      if (this.aborted) return
      const message = err instanceof Error ? err.message : 'Export failed'
      this.fallbackWebmDownload(blob)
      this.callbacks.onError(`MP4 export failed (${message}). Downloaded as WebM instead.`)
    }
  }

  async exportAsWebM(blob: Blob): Promise<void> {
    this.fallbackWebmDownload(blob)
  }

  /**
   * Audio aus WebM-Blob extrahieren via AudioContext.decodeAudioData.
   * Gibt null zurück wenn kein Audio vorhanden.
   */
  private async extractAudioAsBuffer(blob: Blob): Promise<{
    sampleRate: number
    numberOfChannels: number
    channelData: Float32Array[]
    duration: number
  } | null> {
    let audioCtx: AudioContext | null = null
    try {
      const arrayBuffer = await blob.arrayBuffer()
      audioCtx = new AudioContext()
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer)

      // Daten kopieren bevor AudioContext geschlossen wird
      const channelData: Float32Array[] = []
      for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
        channelData.push(new Float32Array(audioBuffer.getChannelData(ch)))
      }

      return {
        sampleRate: audioBuffer.sampleRate,
        numberOfChannels: audioBuffer.numberOfChannels,
        channelData,
        duration: audioBuffer.duration,
      }
    } catch {
      // Kein Audio im WebM oder Decode-Fehler – kein Problem
      return null
    } finally {
      if (audioCtx !== null) {
        await audioCtx.close().catch(() => {})
      }
    }
  }

  /**
   * Erstellt einen planar audio buffer für AudioData.
   * f32-planar: jeder Channel ist ein zusammenhängender Float32-Block.
   */
  private createPlanarBuffer(
    channelData: Float32Array[],
    offset: number,
    frameSize: number,
    numberOfChannels: number,
  ): Float32Array {
    const buffer = new Float32Array(frameSize * numberOfChannels)
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const channelOffset = ch * frameSize
      const source = channelData[ch]
      for (let s = 0; s < frameSize; s++) {
        const idx = offset + s
        buffer[channelOffset + s] = idx < source.length ? source[idx] : 0
      }
    }
    return buffer
  }

  /**
   * Schneller Export via requestVideoFrameCallback.
   * Spielt das Video ab und captured jeden Frame-Callback.
   */
  private async exportWithVideoFrameCallback(
    video: HTMLVideoElement,
    encoder: VideoEncoder,
    canvas: OffscreenCanvas,
    totalFrames: number,
    fps: number,
    frameDurationUs: number,
    trimStartSec: number,
    processFrame: (frameIndex: number, timeMs: number) => void,
    onFrameProcessed: (processed: number) => void,
  ): Promise<void> {
    let framesProcessed = 0
    const frameDurationMs = 1000 / fps
    // lastFrameTimeMs tracks absolute media time, offset by trimStart
    let lastAbsoluteTimeMs = trimStartSec * 1000 - frameDurationMs

    return new Promise<void>((resolve, reject) => {
      const onFrame = (_now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata): void => {
        if (this.aborted) { resolve(); return }

        const absoluteTimeMs = metadata.mediaTime * 1000
        // Nur Frames capturen die mindestens frameDurationMs auseinander liegen
        if (absoluteTimeMs - lastAbsoluteTimeMs < frameDurationMs * 0.8) {
          video.requestVideoFrameCallback(onFrame)
          return
        }

        lastAbsoluteTimeMs = absoluteTimeMs
        // timeMs relativ zum Trim-Start (für Keyframe-Lookup)
        const relativeTimeMs = absoluteTimeMs - trimStartSec * 1000
        const frameIndex = Math.round(relativeTimeMs / frameDurationMs)

        try {
          processFrame(frameIndex, absoluteTimeMs)

          const frame = new VideoFrame(canvas, {
            timestamp: framesProcessed * frameDurationUs,
            duration: frameDurationUs,
          })

          const isKeyframe = framesProcessed % EXPORT.WEBCODECS_KEYFRAME_INTERVAL === 0
          encoder.encode(frame, { keyFrame: isKeyframe })
          frame.close()

          framesProcessed++
          onFrameProcessed(framesProcessed)

          if (framesProcessed >= totalFrames) {
            video.pause()
            resolve()
            return
          }

          video.requestVideoFrameCallback(onFrame)
        } catch (err) {
          video.pause()
          reject(err)
        }
      }

      video.requestVideoFrameCallback(onFrame)
      video.currentTime = trimStartSec
      video.play().catch(reject)
    })
  }

  /**
   * Erkennt die echte Dauer eines MediaRecorder WebM (duration=Infinity).
   * Nutzt dieselbe Dual-Strategy wie der PreviewPlayer.
   */
  private detectVideoDuration(video: HTMLVideoElement): Promise<number> {
    return new Promise<number>((resolve, reject) => {
      let resolved = false
      const tryResolve = (source: 'durationchange' | 'seeked'): void => {
        if (resolved) return
        const d = video.duration
        const best = Number.isFinite(d) && d > 0 ? d : (source === 'seeked' ? video.currentTime : 0)
        if (best > 0) {
          resolved = true
          video.removeEventListener('durationchange', onDurationChange)
          video.removeEventListener('seeked', onSeekEnd)
          video.currentTime = 0
          resolve(best)
        }
      }
      const onDurationChange = (): void => tryResolve('durationchange')
      const onSeekEnd = (): void => tryResolve('seeked')
      video.addEventListener('durationchange', onDurationChange)
      video.addEventListener('seeked', onSeekEnd)
      video.currentTime = 1e100
      // Timeout als Fallback
      setTimeout(() => {
        if (!resolved) {
          resolved = true
          video.removeEventListener('durationchange', onDurationChange)
          video.removeEventListener('seeked', onSeekEnd)
          reject(new Error('Timeout bei Duration-Erkennung'))
        }
      }, 8000)
    })
  }

  /**
   * Probiert mehrere H.264-Profile durch bis eines unterstützt wird.
   * High → Main → Baseline, mit absteigenden Levels.
   */
  private async findSupportedCodec(
    width: number,
    height: number,
    fps: number,
  ): Promise<VideoEncoderConfig | null> {
    const codecs = [
      EXPORT.WEBCODECS_CODEC,         // avc1.640033 – High Profile L5.1
      'avc1.64002A',                   // High Profile L4.2
      'avc1.640028',                   // High Profile L4.0
      'avc1.4d002A',                   // Main Profile L4.2
      'avc1.4d0028',                   // Main Profile L4.0
      'avc1.42002A',                   // Baseline Profile L4.2
      'avc1.420028',                   // Baseline Profile L4.0
    ]
    for (const codec of codecs) {
      const config: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: EXPORT.WEBCODECS_BITRATE,
        framerate: fps,
      }
      try {
        const support = await VideoEncoder.isConfigSupported(config)
        if (support.supported) return config
      } catch {
        // Weiter mit nächstem Profil
      }
    }
    return null
  }

  private precomputeZoomStates(
    totalFrames: number,
    fps: number,
    keyframes: ZoomKeyframe[],
    mouseEvents?: Array<{ x: number; y: number; timeMs: number; type: string }>,
    trimOffsetMs = 0,
  ): ZoomState[] {
    const sorted = [...keyframes]
      .filter((kf) => kf.enabled !== false)  // deaktivierte Keyframes überspringen
      .sort((a, b) => a.timeMs - b.timeMs)
    const zoomConfig: ZoomConfig = {
      factor: ZOOM.DEFAULT_FACTOR,
      durationMs: ZOOM.DEFAULT_DURATION_MS,
      damping: ZOOM.DEFAULT_DAMPING,
      stiffness: ZOOM.DEFAULT_STIFFNESS,
      triggerMode: 'manual',
      followCursor: false,
    }
    const engine = new SpringZoomEngine(zoomConfig, () => {})
    const states: ZoomState[] = []
    const frameDurationMs = 1000 / fps
    let lastAppliedId: string | null = null

    for (let i = 0; i < totalFrames; i++) {
      // Absolute Zeit im Original-Video (für Keyframe-Lookup)
      const timeMs = trimOffsetMs + i * frameDurationMs

      let activeKf: ZoomKeyframe | null = null
      for (const kf of sorted) {
        if (timeMs >= kf.timeMs && timeMs <= kf.timeMs + kf.durationMs) {
          activeKf = kf
          break
        }
      }

      if (activeKf !== null) {
        if (lastAppliedId !== activeKf.id) {
          // Neuer Keyframe: auf Klick-Position einzoomen
          engine.applyKeyframe(activeKf)
          lastAppliedId = activeKf.id
        } else if (mouseEvents !== undefined && mouseEvents.length > 0) {
          // Gleicher Keyframe: Zoom-Zentrum dem Cursor folgen (Screen Studio Style)
          const cursorPos = interpolateCursorPosition(mouseEvents, timeMs)
          if (cursorPos !== null && cursorPos.visible) {
            engine.zoomTo(cursorPos.x, cursorPos.y, activeKf.factor)
          }
        }
      } else if (lastAppliedId !== null) {
        engine.zoomOut()
        lastAppliedId = null
      }

      engine.stepPhysics(frameDurationMs)
      states.push({ ...engine.getState() })
    }

    engine.destroy()
    return states
  }

  private waitForSeeked(video: HTMLVideoElement): Promise<void> {
    return new Promise((resolve) => {
      if (video.seeking) {
        video.addEventListener('seeked', () => resolve(), { once: true })
      } else {
        resolve()
      }
    })
  }

  private fallbackWebmDownload(blob: Blob): void {
    const downloadUrl = URL.createObjectURL(blob)
    const filename = `zoomcap_${this.getTimestamp()}.webm`
    this.callbacks.onProgress({ phase: 'complete', framesProcessed: 0, totalFrames: 0, percent: 100 })
    this.callbacks.onComplete(downloadUrl, filename)
  }

  private getTimestamp(): string {
    const now = new Date()
    const pad = (n: number): string => String(n).padStart(2, '0')
    return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  }

  static triggerDownload(url: string, filename: string): void {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }
}
