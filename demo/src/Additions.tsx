// -- Local Imports --
import { ActivationDemo } from './ActivationDemo'
import { EscapeDemo } from './EscapeDemo'
import { FixedWindowDemo } from './FixedWindowDemo'
import { OriginClampDemo } from './OriginClampDemo'
import { RootPropsDemo } from './RootPropsDemo'
import { StoreDemo } from './StoreDemo'

/** The scenarios for the window, coordinator, and store options added in 1.1, one card each. */
export function AdditionsDemo() {
   return (
      <div className="demo-additions">
         <FixedWindowDemo />
         <ActivationDemo />
         <EscapeDemo />
         <RootPropsDemo />
         <StoreDemo />
         <OriginClampDemo />
      </div>
   )
}
