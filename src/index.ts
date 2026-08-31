// -- Components --
export { PopAWindow } from './PopAWindow'
export { PopAWindowLayer } from './PopAWindowLayer'

// -- Coordinator --
export { PopAWindowProvider, usePopAWindow } from './manager'

// -- Engine --
export { useDraggableWindow, clampWindowPosition, clampWindowSize } from './useDraggableWindow'

// -- Placement --
export { computeAnchoredPosition } from './placement'

// -- Types --
export type { PopAWindowProps } from './PopAWindow'
export type { PopAWindowLayerProps } from './PopAWindowLayer'
export type { PopAWindowProviderProps, UsePopAWindow } from './manager'
export type { WindowPosition, WindowSize, WindowGeometry, Bounds } from './types'
