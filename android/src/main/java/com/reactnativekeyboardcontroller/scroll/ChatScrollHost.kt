package com.reactnativekeyboardcontroller.scroll

/**
 * A scroll view of a chat. All values are in `dp`.
 */
interface ChatScrollHost {
  val layoutHeight: Double
  val contentHeight: Double

  /**
   * Scroll offset that grows towards the latest message and doesn't depend on the inset:
   * `scrollY` for a regular list and `inset - scrollY` for an inverted one.
   */
  val position: Double

  /** Rounds a distance to the closest one that can be represented in whole pixels. */
  fun snap(value: Double): Double

  /** Applies the inset next to the latest message and, unless [position] is `null`, scrolls to it. */
  fun update(
    inset: Double,
    position: Double? = null,
  )
}
