//
//  KeyboardControllerView.mm
//  KeyboardController
//
//  Created by Kiryl Ziusko on 2.08.22.
//  Copyright © 2022 Facebook. All rights reserved.
//

// This guard prevent the code from being compiled in the old architecture
#ifdef RCT_NEW_ARCH_ENABLED
#import "KeyboardControllerView.h"
#import "FocusedInputLayoutChangedEvent.h"
#import "FocusedInputSelectionChangedEvent.h"
#import "FocusedInputTextChangedEvent.h"
#import "KeyboardMoveEvent.h"

#import "KeyboardControllerSwiftInterop.h"

#import <react/renderer/components/RNKC/EventEmitters.h>
#import <react/renderer/components/RNKC/Props.h>
#import <react/renderer/components/RNKC/RCTComponentViewHelpers.h>
#import <react/renderer/components/RNKC/RNKCKeyboardControllerViewComponentDescriptor.h>

#import <React/RCTComponentViewRegistry.h>
#import <React/RCTFabricComponentsPlugins.h>
#import <React/RCTMountingManager.h>
#import <React/RCTMountingTransactionObserving.h>
#import <React/RCTSurfacePresenter.h>
#import "KeyboardControllerModule-Header.h"

using namespace facebook::react;

@interface KeyboardControllerView () <
    RCTKeyboardControllerViewViewProtocol,
    RCTMountingTransactionObserving>

@end

@implementation KeyboardControllerView {
  KeyboardMovementObserver *keyboardObserver;
  KeyframesAnimator *keyframesAnimator;
  FocusedInputObserver *inputObserver;

  CGSize _lastScreenSize;
}

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args
{
  // sent from the UI runtime with `dispatchCommand` of `react-native-reanimated`, so it is not part
  // of the spec
  if ([commandName isEqualToString:@"keyframes"] && args.count == 3) {
    [self animateViewWithTag:args[0] throughStyles:args[1] fromStyle:args[2]];
    return;
  }

  RCTKeyboardControllerViewHandleCommand(self, commandName, args);
}

- (void)animateViewWithTag:(NSNumber *)tag
             throughStyles:(NSArray<NSDictionary<NSString *, id> *> *)styles
                 fromStyle:(NSDictionary<NSString *, id> *)committedStyle
{
  RCTSurfacePresenter *surfacePresenter =
      (RCTSurfacePresenter *)KeyboardController.shared.surfacePresenter;
  UIView<RCTComponentViewProtocol> *view = [surfacePresenter.mountingManager.componentViewRegistry
      findComponentViewWithTag:tag.integerValue];

  if (view == nil) {
    return;
  }

  // A synchronous update marks its props as managed by `Animated`, and the view ignores them in
  // regular updates from then on: it would stay in place while the keyboard is dragged.
  // `react-native-reanimated` restores the keys in the same way (`REANodesManager`).
  NSSet<NSString *> *propKeysManagedByAnimated =
      [view propKeysManagedByAnimated_DO_NOT_USE_THIS_IS_BROKEN];
  [keyframesAnimator animate:view
                     through:styles
                        from:committedStyle
                    applying:^(NSDictionary<NSString *, id> *style) {
                      // the way `Animated` with native driver updates a view
                      [surfacePresenter synchronouslyUpdateViewOnUIThread:tag props:style];
                    }];
  [view setPropKeysManagedByAnimated_DO_NOT_USE_THIS_IS_BROKEN:propKeysManagedByAnimated];
}

#pragma mark - RCTMountingTransactionObserving

- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry
{
  // a layout that `react-native-reanimated` could not commit right away is mounted by a later
  // transaction
  [keyframesAnimator layoutDidChange];
}

- (void)synchronizeFocusedInputLayout
{
  [inputObserver syncUpLayout];
  [KeyboardController.shared sendEvent:@"KeyboardController::layoutDidSynchronize" body:nil];
}

+ (ComponentDescriptorProvider)componentDescriptorProvider
{
  return concreteComponentDescriptorProvider<KeyboardControllerViewComponentDescriptor>();
}

// Needed because of this: https://github.com/facebook/react-native/pull/37274
+ (void)load
{
  [super load];
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const KeyboardControllerViewProps>();
    _props = defaultProps;

    inputObserver = [[FocusedInputObserver alloc]
        initOnLayoutChangedHandler:^(NSDictionary *event) {
          if (self->_eventEmitter) {
            int target = [event[@"target"] integerValue];
            int parentScrollViewTarget = [event[@"parentScrollViewTarget"] integerValue];
            double absoluteY = [event[@"layout"][@"absoluteY"] doubleValue];
            double absoluteX = [event[@"layout"][@"absoluteX"] doubleValue];
            double contentY = [event[@"layout"][@"contentY"] doubleValue];
            double contentX = [event[@"layout"][@"contentX"] doubleValue];
            double y = [event[@"layout"][@"y"] doubleValue];
            double x = [event[@"layout"][@"x"] doubleValue];
            double width = [event[@"layout"][@"width"] doubleValue];
            double height = [event[@"layout"][@"height"] doubleValue];

            std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                self->_eventEmitter)
                ->onFocusedInputLayoutChanged(
                    facebook::react::KeyboardControllerViewEventEmitter::
                        OnFocusedInputLayoutChanged{
                            .target = target,
                            .parentScrollViewTarget = parentScrollViewTarget,
                            .layout = facebook::react::KeyboardControllerViewEventEmitter::
                                OnFocusedInputLayoutChangedLayout{
                                    .x = x,
                                    .y = y,
                                    .width = width,
                                    .height = height,
                                    .absoluteX = absoluteX,
                                    .absoluteY = absoluteY,
                                    .contentX = contentX,
                                    .contentY = contentY}});

            FocusedInputLayoutChangedEvent *inputChangedEvent =
                [[FocusedInputLayoutChangedEvent alloc] initWithReactTag:@(self.tag) event:event];
            [self postNotificationForEventDispatcherObserversWithEvent:inputChangedEvent];
          }
        }
        onTextChangedHandler:^(NSString *text) {
          if (self->_eventEmitter) {
            std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                self->_eventEmitter)
                ->onFocusedInputTextChanged(
                    facebook::react::KeyboardControllerViewEventEmitter::OnFocusedInputTextChanged{
                        .text = std::string([text UTF8String] ?: "")});

            FocusedInputTextChangedEvent *textChangedEvent =
                [[FocusedInputTextChangedEvent alloc] initWithReactTag:@(self.tag) text:text];
            [self postNotificationForEventDispatcherObserversWithEvent:textChangedEvent];
          }
        }
        onSelectionChangedHandler:^(NSDictionary *event) {
          if (self->_eventEmitter) {
            int target = [event[@"target"] integerValue];
            double startX = [event[@"selection"][@"start"][@"x"] doubleValue];
            double startY = [event[@"selection"][@"start"][@"y"] doubleValue];
            double endX = [event[@"selection"][@"end"][@"x"] doubleValue];
            double endY = [event[@"selection"][@"end"][@"y"] doubleValue];
            int start = [event[@"selection"][@"start"][@"position"] integerValue];
            int end = [event[@"selection"][@"end"][@"position"] integerValue];

            std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                self->_eventEmitter)
                ->onFocusedInputSelectionChanged(
                    facebook::react::KeyboardControllerViewEventEmitter::
                        OnFocusedInputSelectionChanged{
                            .target = target,
                            .selection = facebook::react::KeyboardControllerViewEventEmitter::
                                OnFocusedInputSelectionChangedSelection{
                                    .start =
                                        facebook::react::KeyboardControllerViewEventEmitter::
                                            OnFocusedInputSelectionChangedSelectionStart{
                                                .x = startX, .y = startY, .position = start},
                                    .end = facebook::react::KeyboardControllerViewEventEmitter::
                                        OnFocusedInputSelectionChangedSelectionEnd{
                                            .x = endX, .y = endY, .position = end}}});

            FocusedInputSelectionChangedEvent *selectionChangedEvent =
                [[FocusedInputSelectionChangedEvent alloc] initWithReactTag:@(self.tag)
                                                                      event:event];
            [self postNotificationForEventDispatcherObserversWithEvent:selectionChangedEvent];
          }
        }
        onFocusDidSet:^(NSDictionary *data) {
          [KeyboardController.shared sendEvent:@"KeyboardController::focusDidSet" body:data];
        }];
    keyboardObserver = [[KeyboardMovementObserver alloc]
        initWithHandler:^(
            NSString *event,
            NSNumber *height,
            NSNumber *progress,
            NSNumber *duration,
            NSNumber *target) {
          if (self->_eventEmitter) {
            // TODO: use reflection to reduce code duplication?
            if ([event isEqualToString:@"onKeyboardMoveInteractive"]) {
              [self->keyframesAnimator stop];
            }
            if ([event isEqualToString:@"onKeyboardMoveFrames"]) {
              std::vector<double> frames;
              for (NSNumber *frame in self->keyboardObserver.frames) {
                frames.push_back([frame doubleValue]);
              }

              [self->keyframesAnimator beginTransition];
              // handled on the UI thread before this call returns: the views get their new
              // animations
              std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                  self->_eventEmitter)
                  ->onKeyboardMoveFrames(
                      facebook::react::KeyboardControllerViewEventEmitter::OnKeyboardMoveFrames{
                          .height = [height doubleValue],
                          .progress = [progress doubleValue],
                          .duration = [duration intValue],
                          .target = [target intValue],
                          .frames = frames});
              [self->keyframesAnimator endTransition];
              return;
            }
            if ([event isEqualToString:@"onKeyboardMoveStart"]) {
              std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                  self->_eventEmitter)
                  ->onKeyboardMoveStart(
                      facebook::react::KeyboardControllerViewEventEmitter::OnKeyboardMoveStart{
                          .height = [height doubleValue],
                          .progress = [progress doubleValue],
                          .duration = [duration intValue],
                          .target = [target intValue]});
            }
            if ([event isEqualToString:@"onKeyboardMove"]) {
              std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                  self->_eventEmitter)
                  ->onKeyboardMove(
                      facebook::react::KeyboardControllerViewEventEmitter::OnKeyboardMove{
                          .height = [height doubleValue],
                          .progress = [progress doubleValue],
                          .duration = [duration intValue],
                          .target = [target intValue]});
            }
            if ([event isEqualToString:@"onKeyboardMoveEnd"]) {
              std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                  self->_eventEmitter)
                  ->onKeyboardMoveEnd(
                      facebook::react::KeyboardControllerViewEventEmitter::OnKeyboardMoveEnd{
                          .height = [height doubleValue],
                          .progress = [progress doubleValue],
                          .duration = [duration intValue],
                          .target = [target intValue]});
              [KeyboardController.shared keepShadowNodesInSync:@(self.tag)];
            }
            if ([event isEqualToString:@"onKeyboardMoveInteractive"]) {
              std::dynamic_pointer_cast<const facebook::react::KeyboardControllerViewEventEmitter>(
                  self->_eventEmitter)
                  ->onKeyboardMoveInteractive(facebook::react::KeyboardControllerViewEventEmitter::
                                                  OnKeyboardMoveInteractive{
                                                      .height = [height doubleValue],
                                                      .progress = [progress doubleValue],
                                                      .duration = [duration intValue],
                                                      .target = [target intValue]});
            }
          }

          KeyboardMoveEvent *keyboardMoveEvent =
              [[KeyboardMoveEvent alloc] initWithReactTag:@(self.tag)
                                                    event:event
                                                   height:height
                                                 progress:progress
                                                 duration:duration
                                                   target:target];
          [self postNotificationForEventDispatcherObserversWithEvent:keyboardMoveEvent];
        }
        onNotify:^(NSString *event, NSDictionary *data) {
          [KeyboardController.shared sendEvent:event body:data];
        }];
    keyframesAnimator = [[KeyframesAnimator alloc] initWithObserver:keyboardObserver];
  }

  return self;
}

- (void)layoutSubviews
{
  [super layoutSubviews];

  UIWindow *window = self.window;
  if (!window) {
    return;
  }

  CGSize screenSize = window.bounds.size;
  if (CGSizeEqualToSize(screenSize, _lastScreenSize)) {
    return;
  }

  _lastScreenSize = screenSize;

  NSDictionary *data = @{@"width" : @(screenSize.width), @"height" : @(screenSize.height)};

  [KeyboardController.shared sendEvent:@"KeyboardController::windowDidResize" body:data];
  [keyboardObserver windowDidResize];
}

- (void)updateProps:(Props::Shared const &)props oldProps:(Props::Shared const &)oldProps
{
  const auto &oldViewProps = *std::static_pointer_cast<const KeyboardControllerViewProps>(_props);
  const auto &newViewProps = *std::static_pointer_cast<const KeyboardControllerViewProps>(props);

  if (newViewProps.enabled != oldViewProps.enabled) {
    if (newViewProps.enabled) {
      [self mount];
    } else {
      [self unmount];
    }
  }

  [super updateProps:props oldProps:oldProps];
}

- (void)willMoveToSuperview:(UIView *)newSuperview
{
  if (newSuperview == nil) {
    [self unmount];
  } else {
    [self mount];
  }
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window) {
    [keyboardObserver.keyboardTrackingView attachToTopmostViewToWindow:self.window];
    [keyboardObserver attachPathViewTo:self.window];
  }
}

- (void)mount
{
  [inputObserver mount];
  [keyboardObserver mount];
}

- (void)unmount
{
  [inputObserver unmount];
  [keyboardObserver unmount];
}

// TODO: once Fabric implements proper NativeAnimationDriver, this should be removed.
- (void)postNotificationForEventDispatcherObserversWithEvent:(NSObject<RCTEvent> *)event
{
  NSDictionary *userInfo = [NSDictionary dictionaryWithObjectsAndKeys:event, @"event", nil];
  [[NSNotificationCenter defaultCenter]
      postNotificationName:@"RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED"
                    object:nil
                  userInfo:userInfo];
}

Class<RCTComponentViewProtocol> KeyboardControllerViewCls(void)
{
  return KeyboardControllerView.class;
}

@end
#endif
