// -- Components --
export { PopAWindow } from './PopAWindow'
export { PopAWindowLayer, usePopAWindowBounds } from './PopAWindowLayer'

// -- Coordinator --
export { PopAWindowProvider, usePopAWindow, usePopAWindowActivation } from './manager'
export { createPopAWindowStore } from './store'

// -- Engine --
export { useDraggableWindow, clampWindowPosition, clampWindowSize } from './useDraggableWindow'

// -- Placement --
export { computeAnchoredPosition } from './placement'

// -- Corners --
export { cornersOf } from './corners'

// -- Types --
export type { PopAWindowProps, PopAWindowClassNames } from './PopAWindow'
export type { PopAWindowRootProps } from './rootProps'
export type { PopAWindowLayerProps } from './PopAWindowLayer'
export type { PopAWindowProviderProps, UsePopAWindow } from './manager'
export type { PopAWindowStore, PopAWindowStoreOptions, PopAWindowStoreState } from './store'
export type { WindowPosition, WindowSize, WindowGeometry, WindowCorners, WindowCorner, Bounds } from './types'
