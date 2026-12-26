// -- Local Imports --
import { ActivationDemo } from './ActivationDemo'
import { ClassNamesDemo } from './ClassNamesDemo'
import { DeactivateDemo } from './DeactivateDemo'
import { EscapeDemo } from './EscapeDemo'
import { FixedWindowDemo } from './FixedWindowDemo'
import { KeyboardResizeDemo } from './KeyboardResizeDemo'
import { OriginClampDemo } from './OriginClampDemo'
import { PropagationDemo } from './PropagationDemo'
import { ReleaseControlDemo } from './ReleaseControlDemo'
import { RootPropsDemo } from './RootPropsDemo'
import { ShrinkDemo } from './ShrinkDemo'
import { StoreDemo } from './StoreDemo'

/** The scenarios for the window, coordinator, and store options added in 1.1 and 1.2, one card each. */
export function AdditionsDemo() {
   return (
      <div className="demo-additions">
         <FixedWindowDemo />
         <ActivationDemo />
         <EscapeDemo />
         <RootPropsDemo />
         <StoreDemo />
         <OriginClampDemo />
         <DeactivateDemo />
         <ShrinkDemo />
         <ReleaseControlDemo />
         <ClassNamesDemo />
         <PropagationDemo />
         <KeyboardResizeDemo />
      </div>
   )
}
