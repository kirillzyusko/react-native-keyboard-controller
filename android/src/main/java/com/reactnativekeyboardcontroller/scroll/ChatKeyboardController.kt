package com.reactnativekeyboardcontroller.scroll

import kotlin.math.max
import kotlin.math.min

enum class KeyboardLiftBehavior(
  val value: String,
) {
  Always("always"),
  WhenAtEnd("whenAtEnd"),
  Persistent("persistent"),
  Never("never"),
  ;

  companion object {
    fun from(value: String?): KeyboardLiftBehavior = entries.find { it.value == value } ?: Always
  }
}

/**
 * Keeps an inset of a chat list equal to the space taken by a keyboard (and by elements around it) and
 * decides how far the content has to be scrolled when that space changes.
 *
 * Inset and position are always written together, so a list is never visible with only one of them applied.
 */
@Suppress("detekt:TooManyFunctions")
class ChatKeyboardController(
  private val host: ChatScrollHost,
) {
  var inverted = false
  var behavior = KeyboardLiftBehavior.Always

  /** Inset that a list has when the current transition is over. */
  val settledInset: Double
    get() = inset(transition?.let { max(it.from, it.to) } ?: keyboard)

  /** Whether the latest message is visible, `null` if it is not known yet. */
  val isEndVisible: Boolean?
    get() =
      if (host.layoutHeight == 0.0 || host.contentHeight == 0.0) {
        null
      } else {
        pastEnd(host.position) >= -AT_END_THRESHOLD
      }

  // keyboard, as reported by the last event
  private var keyboardHeight = 0.0
  private var openedKeyboardHeight = 0.0

  /** Where the finger has dragged the keyboard to. */
  private var draggedKeyboard: Double? = null

  /** Space taken by the keyboard that the list has reacted to. */
  private var keyboard = 0.0

  /** How far the content is currently lifted by the keyboard. */
  private var lift = 0.0

  /** Part of the keyboard that is covered by [blankSpace] and hence doesn't lift the content. */
  private var absorbed = 0.0
  private var blankSpaceOnOpen = 0.0
  private var transition: Transition? = null

  var freeze = false
    set(value) {
      if (field == value) {
        return
      }
      field = value
      transition = null
      draggedKeyboard = null

      if (!value) {
        // catch up with the keyboard without moving the content
        keyboard = effective(keyboardHeight)
        if (keyboard == 0.0) {
          lift = 0.0
        }
        host.update(inset(keyboard), clamp(host.position, keyboard))
      }
    }

  var offset = 0.0
    set(value) {
      if (field == value) {
        return
      }
      field = value

      if (!freeze && transition == null && keyboardHeight > 0) {
        settle(effective(keyboardHeight))
      }
    }

  var extraContentPadding = 0.0
    set(value) {
      val isAtEnd = isEndVisible ?: false
      val before = inset(keyboard)
      field = value
      val delta = inset(keyboard) - before

      val shouldShift =
        when (behavior) {
          KeyboardLiftBehavior.Always -> true
          KeyboardLiftBehavior.Persistent -> delta > 0 || isAtEnd
          KeyboardLiftBehavior.WhenAtEnd -> isAtEnd
          KeyboardLiftBehavior.Never -> false
        }

      if (delta != 0.0 && !freeze && shouldShift) {
        host.update(inset(range), clamp(host.position + delta, keyboard))
      } else {
        refresh()
      }
    }

  var blankSpace = 0.0
    set(value) {
      field = value
      refresh()
    }

  /** Inset has to be applied again when size of the list or its content is changed. */
  fun refresh() {
    host.update(inset(range))
  }

  /** Called instead of keyboard events when the keyboard was shown before the list. */
  fun sync(height: Double) {
    keyboardHeight = height
    openedKeyboardHeight = height

    if (freeze) {
      return
    }
    if (isEndVisible == true) {
      settle(effective(height))
    } else {
      keyboard = effective(height)
      refresh()
    }
  }

  fun onStart(height: Double) {
    if (height > 0) {
      openedKeyboardHeight = height
    }
    if (!freeze) {
      begin(effective(height))
    }
  }

  fun onMove(height: Double) {
    keyboardHeight = height
    if (!freeze) {
      ensureTransition(effective(height))
      moveTo(effective(height))
    }
  }

  fun onInteractive(height: Double) {
    if (isMovedByInset) {
      onMove(height)
      return
    }

    // the finger that drags the keyboard scrolls the list as well, so only remember where it was released
    keyboardHeight = height
    if (!freeze) {
      ensureTransition(effective(openedKeyboardHeight))
      draggedKeyboard = effective(height)
    }
  }

  fun onEnd(height: Double) {
    keyboardHeight = height
    if (!freeze) {
      ensureTransition(effective(height))
      settle(effective(height))
    }
  }

  private fun ensureTransition(to: Double) {
    val current = transition ?: begin(to)
    val released = draggedKeyboard ?: return

    draggedKeyboard = null
    transition = release(current, released)
  }

  private fun begin(to: Double): Transition {
    val from = keyboard
    val origin = host.position
    val pastEnd = pastEnd(origin)
    // position is rounded to pixels
    val isBlankSpaceVisible = blankSpace > 0 && pastEnd >= blankSpace - 1

    if (from == 0.0) {
      lift = 0.0
      absorbed = if (isBlankSpaceVisible) max(blankSpace - extraContentPadding, 0.0) else 0.0
      blankSpaceOnOpen = blankSpace
    }

    val lifts = isLifted(pastEnd)
    val lowers = behavior == KeyboardLiftBehavior.Always || behavior == KeyboardLiftBehavior.WhenAtEnd
    var drop = if (lowers) lift else 0.0
    if (isBlankSpaceVisible && blankSpace != blankSpaceOnOpen) {
      // blank space has changed under the opened keyboard (new message was pinned to the top),
      // so hiding the keyboard must not move the content further than the blank space ends
      drop = min(drop, max(pastEnd - blankSpace, 0.0))
    }

    return Transition(from, to, origin, lifts, drop) { value ->
      when {
        value >= from -> if (lifts) lifted(value) - lifted(from) else 0.0
        lifted(from) > 0 -> -drop * (1 - lifted(value) / lifted(from))
        else -> -drop * (1 - value / from)
      }
    }.also { transition = it }
  }

  private fun isLifted(pastEnd: Double): Boolean =
    when (behavior) {
      KeyboardLiftBehavior.Always, KeyboardLiftBehavior.Persistent -> true
      KeyboardLiftBehavior.WhenAtEnd -> pastEnd >= -AT_END_THRESHOLD
      KeyboardLiftBehavior.Never -> false
    }

  /**
   * The keyboard was released by the finger and now it either opens or closes on its own. The list was not
   * following the keyboard, so all the remaining distance has to be covered by the rest of the movement.
   */
  private fun release(
    current: Transition,
    from: Double,
  ): Transition {
    val origin = host.position
    val to = effective(openedKeyboardHeight)
    val rise = if (current.lifts) max(lifted(to) - lifted(current.from), 0.0) else 0.0
    val whenOpened = clamp(origin + rise, to) - origin
    val whenClosed = clamp(origin - min(current.drop, lift), 0.0) - origin

    return Transition(current.from, to, origin, current.lifts, current.drop, isClamped = false) { value ->
      when {
        value < from -> whenClosed * (1 - value / from)
        to > from -> whenOpened * min((value - from) / (to - from), 1.0)
        else -> whenOpened
      }
    }
  }

  private fun moveTo(value: Double) {
    val current = transition ?: return
    val before = host.position

    // the list was scrolled by someone else (by the finger, by `scrollToEnd` etc.)
    current.origin += before - current.lastPosition

    val position = current.origin + current.displacement(value)

    keyboard = value
    host.update(inset(range), if (current.isClamped) clamp(position, value) else position)
    current.lastPosition = host.position
    lift = max(lift + current.lastPosition - before, 0.0)
  }

  private fun settle(value: Double) {
    if (transition == null) {
      begin(value)
    }
    moveTo(value)
    transition = null

    if (value == 0.0) {
      lift = 0.0
    }
    host.update(inset(value), clamp(host.position, value))
  }

  /**
   * Short content of an inverted list can not be scrolled, but the inset moves it. So the inset has to grow
   * together with the keyboard. In other cases it only makes the content scrollable and can be set at once.
   */
  private val isMovedByInset: Boolean
    get() = inverted && host.contentHeight < host.layoutHeight

  /** Part of the keyboard that has to be included in the inset at the moment. */
  private val range: Double
    get() {
      val current = transition

      return if (current == null || isMovedByInset) keyboard else maxOf(current.from, current.to, keyboard)
    }

  private fun inset(keyboard: Double): Double =
    host.snap(min(host.layoutHeight, max(blankSpace, keyboard + extraContentPadding)))

  /** How far the viewport goes beyond the latest message. */
  private fun pastEnd(position: Double): Double =
    if (inverted) position else position - (host.contentHeight - host.layoutHeight)

  private fun clamp(
    position: Double,
    keyboard: Double,
  ): Double {
    val inset = inset(keyboard)
    val overflow = host.contentHeight - host.layoutHeight

    return if (inverted) {
      position.coerceIn(min(inset, -overflow), inset)
    } else {
      position.coerceIn(0.0, max(overflow + inset, 0.0))
    }
  }

  /** Elements between the list and the bottom of the screen are covered by the keyboard first. */
  private fun effective(height: Double): Double =
    if (offset == 0.0 || openedKeyboardHeight == 0.0) {
      height
    } else {
      height / openedKeyboardHeight * max(openedKeyboardHeight - offset, 0.0)
    }

  private fun lifted(keyboard: Double): Double = max(keyboard - absorbed, 0.0)

  @Suppress("detekt:LongParameterList")
  private class Transition(
    val from: Double,
    val to: Double,
    var origin: Double,
    val lifts: Boolean,
    /** Distance to scroll back when the keyboard gets hidden. */
    val drop: Double,
    val isClamped: Boolean = true,
    val displacement: (keyboard: Double) -> Double,
  ) {
    var lastPosition = origin
  }

  private companion object {
    const val AT_END_THRESHOLD = 20.0
  }
}
