package com.reactnativekeyboardcontroller.scroll

/**
 * A scroll view with inputs. All values are in `dp`.
 */
interface AwareScrollHost {
  val scrollOffset: Double
  val layoutHeight: Double
  val contentHeight: Double

  /** Height of the window that the keyboard is attached to the bottom of. */
  val windowHeight: Double

  /** Id of the scroll view, the same as `parentScrollViewTarget` of the focused input has. */
  val target: Int

  /** Changes size of the scrollable area without changing the layout. */
  fun setInset(value: Double)

  fun scrollTo(
    y: Double,
    animated: Boolean,
  )
}
