// ============================================================
// ZoomCap – Keyframe Editor Panel
// Editieren einzelner Keyframes + Add Button
// ============================================================

import type { ZoomKeyframe } from '@shared/types'
import { ZOOM, EDITOR } from '@shared/constants'

export interface KeyframeEditorCallbacks {
  onKeyframeUpdate: (keyframe: ZoomKeyframe) => void
  onKeyframeAdd: (keyframe: ZoomKeyframe) => void
  onKeyframeDelete: (keyframeId: string) => void
}

export class KeyframeEditor {
  private container: HTMLElement
  private callbacks: KeyframeEditorCallbacks
  private selectedKeyframe: ZoomKeyframe | null = null
  private currentTimeMs = 0

  constructor(container: HTMLElement, callbacks: KeyframeEditorCallbacks) {
    this.container = container
    this.callbacks = callbacks
    this.renderEmpty()
  }

  setCurrentTime(timeMs: number): void {
    this.currentTimeMs = timeMs
  }

  selectKeyframe(keyframe: ZoomKeyframe | null): void {
    this.selectedKeyframe = keyframe
    if (keyframe !== null) {
      this.renderKeyframeForm(keyframe)
    } else {
      this.renderEmpty()
    }
  }

  private renderEmpty(): void {
    this.container.innerHTML = ''

    const empty = document.createElement('div')
    empty.className = 'kf-empty'

    const hint = document.createElement('p')
    hint.className = 'kf-hint'
    hint.textContent = 'Select a keyframe on the timeline or add a new one.'

    const addBtn = document.createElement('button')
    addBtn.className = 'btn btn-add-keyframe'
    addBtn.textContent = 'Add Keyframe at Current Time'
    addBtn.addEventListener('click', () => this.addKeyframe())

    empty.appendChild(hint)
    empty.appendChild(addBtn)
    this.container.appendChild(empty)
  }

  private renderKeyframeForm(kf: ZoomKeyframe): void {
    this.container.innerHTML = ''

    const form = document.createElement('div')
    form.className = 'kf-form'

    // Header
    const header = document.createElement('div')
    header.className = 'kf-header'
    const title = document.createElement('h3')
    title.textContent = 'Zoom Keyframe'
    const actions = document.createElement('div')
    actions.style.display = 'flex'
    actions.style.gap = '6px'

    const isDisabled = kf.enabled === false
    const toggleBtn = document.createElement('button')
    toggleBtn.className = `btn btn-toggle-kf${isDisabled ? ' is-disabled' : ''}`
    toggleBtn.textContent = isDisabled ? 'Enable' : 'Disable'
    toggleBtn.addEventListener('click', () => {
      const nowDisabled = this.selectedKeyframe?.enabled !== false
      this.updateKeyframe({ enabled: !nowDisabled })
      toggleBtn.textContent = nowDisabled ? 'Enable' : 'Disable'
      toggleBtn.classList.toggle('is-disabled', nowDisabled)
    })

    const deleteBtn = document.createElement('button')
    deleteBtn.className = 'btn btn-delete-kf'
    deleteBtn.textContent = 'Delete'
    deleteBtn.addEventListener('click', () => {
      this.callbacks.onKeyframeDelete(kf.id)
      this.selectKeyframe(null)
    })
    actions.appendChild(toggleBtn)
    actions.appendChild(deleteBtn)
    header.appendChild(title)
    header.appendChild(actions)
    form.appendChild(header)

    // Time (read-only display)
    form.appendChild(this.createReadonlyField('Time', this.formatTime(kf.timeMs)))

    // Factor
    form.appendChild(this.createSliderField(
      'Zoom Factor',
      kf.factor,
      ZOOM.MIN_FACTOR,
      ZOOM.MAX_FACTOR,
      0.1,
      (val) => {
        this.updateKeyframe({ factor: val })
      },
      (val) => `${val.toFixed(1)}x`,
    ))

    // Duration
    form.appendChild(this.createSliderField(
      'Duration',
      kf.durationMs,
      EDITOR.MIN_ZOOM_DURATION_MS,
      3000,
      50,
      (val) => {
        this.updateKeyframe({ durationMs: val })
      },
      (val) => `${Math.round(val)}ms`,
    ))

    // X position
    form.appendChild(this.createSliderField(
      'Center X',
      kf.x,
      0,
      1,
      0.01,
      (val) => {
        this.updateKeyframe({ x: val })
      },
      (val) => `${(val * 100).toFixed(0)}%`,
    ))

    // Y position
    form.appendChild(this.createSliderField(
      'Center Y',
      kf.y,
      0,
      1,
      0.01,
      (val) => {
        this.updateKeyframe({ y: val })
      },
      (val) => `${(val * 100).toFixed(0)}%`,
    ))

    // Easing
    form.appendChild(this.createSelectField(
      'Easing',
      kf.easing,
      [
        { value: 'spring', label: 'Spring' },
        { value: 'ease-in-out', label: 'Ease In/Out' },
        { value: 'linear', label: 'Linear' },
      ],
      (val) => {
        this.updateKeyframe({ easing: val as ZoomKeyframe['easing'] })
      },
    ))

    // Add keyframe button at bottom
    const addBtn = document.createElement('button')
    addBtn.className = 'btn btn-add-keyframe'
    addBtn.textContent = 'Add Keyframe at Current Time'
    addBtn.addEventListener('click', () => this.addKeyframe())
    form.appendChild(addBtn)

    this.container.appendChild(form)
  }

  private createReadonlyField(label: string, value: string): HTMLElement {
    const row = document.createElement('div')
    row.className = 'kf-field'
    const lbl = document.createElement('label')
    lbl.textContent = label
    const val = document.createElement('span')
    val.className = 'kf-readonly-value'
    val.textContent = value
    row.appendChild(lbl)
    row.appendChild(val)
    return row
  }

  private createSliderField(
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (val: number) => void,
    format: (val: number) => string,
  ): HTMLElement {
    const row = document.createElement('div')
    row.className = 'kf-field'

    const lbl = document.createElement('label')
    lbl.textContent = label

    const sliderGroup = document.createElement('div')
    sliderGroup.className = 'kf-slider-group'

    const input = document.createElement('input')
    input.type = 'range'
    input.min = String(min)
    input.max = String(max)
    input.step = String(step)
    input.value = String(value)

    const display = document.createElement('span')
    display.className = 'kf-slider-value'
    display.textContent = format(value)

    input.addEventListener('input', () => {
      const val = parseFloat(input.value)
      display.textContent = format(val)
      onChange(val)
    })

    sliderGroup.appendChild(input)
    sliderGroup.appendChild(display)
    row.appendChild(lbl)
    row.appendChild(sliderGroup)
    return row
  }

  private createSelectField(
    label: string,
    value: string,
    options: Array<{ value: string; label: string }>,
    onChange: (val: string) => void,
  ): HTMLElement {
    const row = document.createElement('div')
    row.className = 'kf-field'

    const lbl = document.createElement('label')
    lbl.textContent = label

    const select = document.createElement('select')
    for (const opt of options) {
      const option = document.createElement('option')
      option.value = opt.value
      option.textContent = opt.label
      if (opt.value === value) option.selected = true
      select.appendChild(option)
    }

    select.addEventListener('change', () => {
      onChange(select.value)
    })

    row.appendChild(lbl)
    row.appendChild(select)
    return row
  }

  private updateKeyframe(changes: Partial<ZoomKeyframe>): void {
    if (this.selectedKeyframe === null) return
    const updated: ZoomKeyframe = { ...this.selectedKeyframe, ...changes }
    this.selectedKeyframe = updated
    this.callbacks.onKeyframeUpdate(updated)
  }

  private addKeyframe(): void {
    const newKeyframe: ZoomKeyframe = {
      id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timeMs: this.currentTimeMs,
      x: 0.5,
      y: 0.5,
      factor: ZOOM.DEFAULT_FACTOR,
      durationMs: ZOOM.DEFAULT_DURATION_MS,
      easing: 'spring',
    }
    this.callbacks.onKeyframeAdd(newKeyframe)
    this.selectKeyframe(newKeyframe)
  }

  private formatTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    const millis = Math.floor(ms % 1000)
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
  }

  destroy(): void {
    this.container.innerHTML = ''
  }
}
