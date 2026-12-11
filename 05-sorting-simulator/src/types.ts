export type BarStatus = 'default' | 'comparing' | 'swapping' | 'sorted'

export interface Bar {
  value: number
  status: BarStatus
  id: number
}
