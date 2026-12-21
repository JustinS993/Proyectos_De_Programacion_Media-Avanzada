import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import Contador from './Contador'

describe('Contador', () => {
  let container: HTMLDivElement | null = null

  afterEach(() => {
    container?.remove()
    container = null
  })

  it('suma, resta y resetea el valor', () => {
    container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)

    act(() => {
      root.render(<Contador />)
    })

    const valor = () => container?.querySelector('.value-pill')?.textContent
    const botones = container?.querySelectorAll('button')

    expect(valor()).toBe('Valor actual: 0')

    act(() => {
      botones?.[0].click()
    })
    expect(valor()).toBe('Valor actual: 1')

    act(() => {
      botones?.[1].click()
    })
    expect(valor()).toBe('Valor actual: 0')

    act(() => {
      botones?.[0].click()
      botones?.[0].click()
      botones?.[2].click()
    })
    expect(valor()).toBe('Valor actual: 0')
  })
})
